#!/usr/bin/env bash
set -euo pipefail

dir=$(mktemp -d)
dir=$(cd "$dir" && pwd -P)
trap 'rm -rf "$dir"' EXIT
base="$dir/portfolio"
releases="$base/releases"
script="$(cd "$(dirname "$0")" && pwd -P)/release.py"
mkdir -p "$releases/old/assets"
printf 'old\n' > "$releases/old/index.html"
printf 'old asset\n' > "$releases/old/assets/old.js"
ln -s releases/old "$base/current"

expect_fail() {
  local reason=$1
  shift
  if python3 "$script" "$@" 2>/dev/null; then
    echo "$reason unexpectedly succeeded" >&2
    exit 1
  fi
}

# A release is prepared away from the served root, then switched in one rename.
python3 "$script" prepare "$base" new
test "$(cat "$base/current/index.html")" = old
printf 'new\n' > "$releases/new/index.html"
mkdir "$releases/new/assets"
printf 'new asset\n' > "$releases/new/assets/new.js"
previous=$(python3 "$script" activate "$base" new)
test "$previous" = old
test "$(readlink "$base/current")" = releases/new
test "$(cat "$base/current/index.html")" = new
test "$(cat "$base/current/assets/old.js")" = 'old asset'

# Rollback restores the previous release, but must not overwrite a newer switch.
python3 "$script" rollback "$base" new "$previous"
test "$(readlink "$base/current")" = releases/old
test "$(cat "$base/current/assets/new.js")" = 'new asset'
expect_fail 'stale rollback' rollback "$base" new "$previous"
expect_fail 'duplicate release' prepare "$base" new
expect_fail 'invalid release identifier' prepare "$base" '../escape'
expect_fail 'rollback to traversal' rollback "$base" old '../escape'
ln -s new "$releases/alias"
expect_fail 'rollback to symlinked release' rollback "$base" old alias
mkdir "$releases/empty"
expect_fail 'incomplete release' activate "$base" empty
expect_fail 'relative base' prepare portfolio another

# Nothing is staged until the served root is a symlink into releases/.
mkdir -p "$dir/legacy/releases"
expect_fail 'legacy layout' prepare "$dir/legacy" another
ln -s /etc "$dir/legacy/current"
expect_fail 'current outside releases' prepare "$dir/legacy" another
test ! -e "$dir/legacy/releases/another"

test "$(readlink "$base/current")" = releases/old
test -z "$(find "$base" -maxdepth 1 -name '.current.*')"
echo 'Release switch tests passed'
