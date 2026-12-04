#!/usr/bin/env python3
"""Prepare, activate, or roll back a static release on the VPS.

Everything lives under BASE, which the deploy user owns, so no sudo is needed:

  BASE/releases/<id>/  one directory per build
  BASE/current         symlink to releases/<id>; Nginx serves BASE/current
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


def fail(message: str) -> NoReturn:
    raise ValueError(message)


def release_dir(releases: Path, name: str) -> Path:
    if not NAME.fullmatch(name):
        fail("invalid release identifier")
    path = releases / name
    if path.is_symlink() or not path.is_dir():
        fail(f"release {name} is not a directory")
    return path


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
            release = release_dir(releases, release_id)
            if not (release / "index.html").is_file():
                fail("release is incomplete")
            # A page opened before the switch may still request its old hashed chunks.
            preserve_assets(live_dir, release)
            switch(base, release_id)
            print(live)
        elif action == "rollback" and len(sys.argv) == 5:
            if live != release_id:
                fail("current release changed; refusing stale rollback")
            previous = sys.argv[4]
            preserve_assets(live_dir, release_dir(releases, previous))
            switch(base, previous)
        else:
            fail("invalid action or argument count")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError) as error:
        print(f"release: {error}", file=sys.stderr)
        sys.exit(1)
