#!/usr/bin/env python3
"""Prepare, activate, or roll back a static release on the VPS.

Everything lives under BASE, which the deploy user owns, so no sudo is needed:

  BASE/releases/<id>/  one directory per build
  BASE/current         symlink to releases/<id>; Nginx serves BASE/current

Activating a release deletes all but the newest KEEP_RELEASES releases (default 5).
"""

import fcntl
import os
from pathlib import Path
import re
import shutil
import sys
from typing import NoReturn
import uuid

NAME = re.compile(r"[A-Za-z0-9_-]+")
DEFAULT_KEEP = 5


def fail(message: str) -> NoReturn:
    raise ValueError(message)


def release_dir(releases: Path, name: str) -> Path:
    if not NAME.fullmatch(name):
        fail("invalid release identifier")
    path = releases / name
    if path.is_symlink() or not path.is_dir():
        fail(f"release {name} is not a directory")
    return path


def require_complete(release: Path) -> None:
    if not (release / "index.html").is_file():
        fail("release is incomplete")


def live_release(current: Path) -> str:
    if not current.is_symlink():
        fail("current is not a symlink; complete the VPS migration first")
    match = re.fullmatch(r"releases/([A-Za-z0-9_-]+)", os.readlink(current))
    if not match:
        fail("current must point to a directory in releases/")
    return match.group(1)


def preserve_assets(source: Path, destination: Path) -> None:
    assets = source / "assets"
    if assets.is_dir():
        def copy_missing(source_file: str, target: str) -> str:
            if not os.path.exists(target):
                shutil.copy2(source_file, target)
            return target

        shutil.copytree(assets, destination / "assets", dirs_exist_ok=True, copy_function=copy_missing)


def switch(base: Path, name: str) -> None:
    # rename() over an existing symlink is atomic: requests see the old or the new release.
    temporary = base / f".current.{uuid.uuid4().hex}.tmp"
    try:
        temporary.symlink_to(f"releases/{name}", target_is_directory=True)
        os.replace(temporary, base / "current")
    finally:
        if temporary.is_symlink():
            temporary.unlink()


def keep_count() -> int:
    value = os.environ.get("KEEP_RELEASES", str(DEFAULT_KEEP))
    if not re.fullmatch(r"[1-9][0-9]*", value):
        fail("KEEP_RELEASES must be a positive integer")
    return int(value)


def prune(releases: Path, keep: int, *protected: str) -> None:
    """Delete releases beyond the newest `keep`, never the protected ones.

    Names embed commit hashes, so age comes from the modification time that activation refreshes.
    """
    candidates = [
        entry
        for entry in releases.iterdir()
        if NAME.fullmatch(entry.name) and not entry.is_symlink() and entry.is_dir()
    ]
    candidates.sort(key=lambda entry: entry.stat().st_mtime_ns, reverse=True)
    for entry in candidates[keep:]:
        if entry.name not in protected:
            try:
                shutil.rmtree(entry)
            except OSError as error:
                print(f"release: could not delete {entry.name}: {error}", file=sys.stderr)


def main() -> None:
    if len(sys.argv) not in (4, 5):
        fail("usage: release.py ACTION BASE ID [PREVIOUS_ID]")
    action, base_arg, release_id = sys.argv[1:4]
    base = Path(base_arg)
    if not base.is_absolute():
        fail("base must be absolute")
    if not NAME.fullmatch(release_id):
        fail("invalid release identifier")
    releases = base / "releases"
    if releases.is_symlink() or not releases.is_dir():
        fail("releases directory is missing; complete the VPS migration first")

    with (base / ".deploy.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        live = live_release(base / "current")
        live_dir = release_dir(releases, live)
        if action == "prepare" and len(sys.argv) == 4:
            (releases / release_id).mkdir(mode=0o755)
        elif action == "activate" and len(sys.argv) == 4:
            keep = keep_count()
            release = release_dir(releases, release_id)
            require_complete(release)
            # A page opened before the switch may still request its old hashed chunks.
            preserve_assets(live_dir, release)
            os.utime(release)
            switch(base, release_id)
            print(live, flush=True)
            prune(releases, keep, release_id, live)
        elif action == "rollback" and len(sys.argv) == 5:
            if live != release_id:
                fail("current release changed; refusing stale rollback")
            previous = sys.argv[4]
            target = release_dir(releases, previous)
            require_complete(target)
            preserve_assets(live_dir, target)
            switch(base, previous)
        else:
            fail("invalid action or argument count")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as error:
        print(f"release: {error}", file=sys.stderr)
        sys.exit(1)
