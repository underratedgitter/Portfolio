#!/usr/bin/env bash
set -euo pipefail

dir=$(mktemp -d)
dir=$(cd "$dir" && pwd -P)
trap 'rm -rf "$dir"' EXIT
root="$dir/portfolio"
releases="$dir/releases"
mkdir -p "$releases/old"
printf 'old\n' > "$releases/old/index.html"
mkdir "$releases/old/assets"
printf 'old asset\n' > "$releases/old/assets/old.js"
ln -s "$releases/old" "$root"
script="$(dirname "$0")/release.py"
# Emulate only the sudo boundary; exercise the actual helper against temporary paths.
export TEST_ROOT="$root" TEST_RELEASES="$releases"
export TEST_HELPER="$(cd "$(dirname "$0")" && pwd -P)/portfolio-switch.py"
mkdir "$dir/bin"
cat > "$dir/bin/sudo" <<'SUDO'
#!/usr/bin/env python3
import importlib.util
import os
import sys
if sys.argv[1:3] != ['-n', '/usr/local/sbin/portfolio-switch']:
    sys.exit(1)
spec = importlib.util.spec_from_file_location('portfolio_switch', os.environ['TEST_HELPER'])
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
module.ROOT = module.Path(os.environ['TEST_ROOT'])
module.RELEASES = module.Path(os.environ['TEST_RELEASES'])
try:
    module.switch(*sys.argv[3:])
except (OSError, ValueError) as error:
    print(error, file=sys.stderr)
    sys.exit(1)
SUDO
chmod +x "$dir/bin/sudo"
export PATH="$dir/bin:$PATH"

# A release is prepared away from the served root, then switched in one rename.
python3 "$script" prepare "$root" "$releases" new
test "$(cat "$root/index.html")" = old
printf 'new\n' > "$releases/new/index.html"
mkdir "$releases/new/assets"
printf 'new asset\n' > "$releases/new/assets/new.js"
previous=$(python3 "$script" activate "$root" "$releases" new)
test "$previous" = "$releases/old"
test "$(cat "$root/index.html")" = new
test "$(cat "$root/assets/old.js")" = 'old asset'

# Rollback restores the previous release, but must not overwrite a newer switch.
python3 "$script" rollback "$root" "$releases" new "$previous"
test "$(cat "$root/index.html")" = old
test "$(cat "$root/assets/new.js")" = 'new asset'
if python3 "$script" rollback "$root" "$releases" new "$previous" 2>/dev/null; then
  echo 'stale rollback unexpectedly succeeded' >&2; exit 1
fi
if python3 "$script" prepare "$root" "$releases" new 2>/dev/null; then
  echo 'duplicate release unexpectedly succeeded' >&2; exit 1
fi
mkdir "$dir/legacy"
if python3 "$script" prepare "$dir/legacy" "$releases" another 2>/dev/null; then
  echo 'legacy directory unexpectedly accepted' >&2; exit 1
fi
if python3 "$script" prepare "$root" "$releases" '../escape' 2>/dev/null; then
  echo 'invalid release identifier unexpectedly accepted' >&2; exit 1
fi
# The privileged helper must reject traversal, stale switches, and symlink targets.
if sudo -n /usr/local/sbin/portfolio-switch old ../escape 2>/dev/null; then
  echo 'helper accepted traversal' >&2; exit 1
fi
if sudo -n /usr/local/sbin/portfolio-switch new old 2>/dev/null; then
  echo 'helper accepted stale switch' >&2; exit 1
fi
ln -s "$releases/new" "$releases/alias"
if sudo -n /usr/local/sbin/portfolio-switch old alias 2>/dev/null; then
  echo 'helper accepted symlink destination' >&2; exit 1
fi
test "$(cat "$root/index.html")" = old
echo 'Release switch tests passed'
