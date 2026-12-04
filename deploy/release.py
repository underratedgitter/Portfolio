#!/usr/bin/env python3
"""Prepare, activate, or roll back a static release on the VPS."""

import fcntl
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys


def fail(message: str) -> None:
    raise ValueError(message)


def preserve_assets(source: Path, destination: Path) -> None:
    assets = source / "assets"
    if assets.is_dir():
        def copy_missing(source_file: str, target: str) -> str:
            if not os.path.exists(target):
                shutil.copy2(source_file, target)
            return target

        shutil.copytree(assets, destination / "assets", dirs_exist_ok=True, copy_function=copy_missing)


def main() -> None:
    if len(sys.argv) not in (5, 6):
        fail("usage: release.py ACTION ROOT RELEASES ID [PREVIOUS]")
    action, root_arg, releases_arg, release_id = sys.argv[1:5]
    root, releases = Path(root_arg), Path(releases_arg)
    if not root.is_absolute() or not releases.is_absolute():
        fail("root and release directory must be absolute")
    if not re.fullmatch(r"[A-Za-z0-9_-]+", release_id):
        fail("invalid release identifier")
    if not releases.is_dir():
        fail("release directory is missing; complete the VPS migration first")

    release = releases / release_id
    with (releases / ".deploy.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if not root.is_symlink() or not root.is_dir():
            fail("document root must be a valid symlink; complete the VPS migration first")
        current = root.resolve(strict=True)
        if current.parent != releases.resolve(strict=True) or not re.fullmatch(r"[A-Za-z0-9_-]+", current.name):
            fail("document root must point to a named directory in the release directory")
        if action == "prepare" and len(sys.argv) == 5:
            release.mkdir()
            return
        if action == "activate" and len(sys.argv) == 5:
            if not release.is_dir() or not (release / "index.html").is_file():
                fail("release is incomplete")
            destination = release.resolve(strict=True)
            previous = current
            # A page opened before the switch may still request its old hashed chunks.
            # Keep those chunks alongside the new release's assets without replacing
            # files supplied by the new build.
            preserve_assets(previous, destination)
        elif action == "rollback" and len(sys.argv) == 6:
            if root.resolve(strict=True) != release.resolve(strict=True):
                fail("current release changed; refusing stale rollback")
            destination = Path(sys.argv[5]).resolve(strict=True)
            if destination.parent != releases.resolve(strict=True) or not destination.is_dir() or not re.fullmatch(r"[A-Za-z0-9_-]+", destination.name):
                fail("previous release is not a directory")
            preserve_assets(current, destination)
        else:
            fail("invalid action or argument count")

        subprocess.run(
            ["sudo", "-n", "/usr/local/sbin/portfolio-switch", current.name, destination.name],
            check=True,
        )
        if action == "activate":
            print(previous)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        print(f"release: {error}", file=sys.stderr)
        sys.exit(1)
