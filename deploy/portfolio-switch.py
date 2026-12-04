#!/usr/bin/python3 -I
"""Switch only the portfolio document root between named release directories."""

import fcntl
import os
from pathlib import Path
import re
import stat
import sys
import uuid

ROOT = Path('/var/www/portfolio')
RELEASES = Path('/var/www/portfolio-releases')


def switch(expected: str, destination: str) -> None:
    if not all(re.fullmatch(r'[A-Za-z0-9_-]+', value) for value in (expected, destination)):
        raise ValueError('invalid release identifier')
    # The lock lives beside the root, where the deploy user cannot replace it.
    fd = os.open(ROOT.parent / '.portfolio-switch.lock', os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, 'w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if not ROOT.is_symlink() or os.readlink(ROOT) != str(RELEASES / expected):
            raise ValueError('current release changed; refusing switch')
        target = RELEASES / destination
        if not stat.S_ISDIR(target.lstat().st_mode):
            raise ValueError('destination must be a direct release directory')
        temporary = ROOT.parent / f'.portfolio.{uuid.uuid4().hex}.tmp'
        try:
            temporary.symlink_to(target, target_is_directory=True)
            os.replace(temporary, ROOT)
        finally:
            if temporary.is_symlink():
                temporary.unlink()


def main() -> None:
    if len(sys.argv) != 3:
        raise ValueError('usage: portfolio-switch EXPECTED_ID DESTINATION_ID')
    switch(*sys.argv[1:])


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError) as error:
        print(f'portfolio-switch: {error}', file=sys.stderr)
        sys.exit(1)
