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
expect_fail 'rollback to incomplete release' rollback "$base" old empty
test "$(readlink "$base/current")" = releases/old
expect_fail 'relative base' prepare portfolio another

# Nothing is staged until the served root is a symlink into releases/.
mkdir -p "$dir/legacy/releases"
expect_fail 'legacy layout' prepare "$dir/legacy" another
ln -s /etc "$dir/legacy/current"
expect_fail 'current outside releases' prepare "$dir/legacy" another
test ! -e "$dir/legacy/releases/another"

test "$(readlink "$base/current")" = releases/old
test -z "$(find "$base" -maxdepth 1 -name '.current.*')"

# Activation prunes all but the newest KEEP_RELEASES releases (default 5); the live and previous
# releases are always kept, and symlinks or oddly named entries are left alone.
keep_base="$dir/keep"
mkdir -p "$keep_base/releases/r0"
printf 'r0\n' > "$keep_base/releases/r0/index.html"
ln -s releases/r0 "$keep_base/current"
ln -s r0 "$keep_base/releases/alias"
mkdir "$keep_base/releases/notes.d"
deploy() {
  python3 "$script" prepare "$keep_base" "$1"
  printf '%s\n' "$1" > "$keep_base/releases/$1/index.html"
  python3 "$script" activate "$keep_base" "$1" > /dev/null
}
for i in 1 2 3 4 5 6 7; do deploy "r$i"; done
for gone in r0 r1 r2; do test ! -e "$keep_base/releases/$gone"; done
for kept in r3 r4 r5 r6 r7; do test -d "$keep_base/releases/$kept"; done
test -L "$keep_base/releases/alias"
test -d "$keep_base/releases/notes.d"
test "$(readlink "$keep_base/current")" = releases/r7

# A smaller limit keeps the new release and the one it replaced, even though the previous one is older.
KEEP_RELEASES=1 deploy r8
for gone in r3 r4 r5 r6; do test ! -e "$keep_base/releases/$gone"; done
test -d "$keep_base/releases/r7"
test -d "$keep_base/releases/r8"
test "$(cat "$keep_base/current/index.html")" = r8

# The limit must be a positive integer, and a bad value must not switch or delete anything.
for bad in 0 -1 many; do
  python3 "$script" prepare "$keep_base" "bad$bad"
  printf 'x\n' > "$keep_base/releases/bad$bad/index.html"
  if KEEP_RELEASES=$bad python3 "$script" activate "$keep_base" "bad$bad" 2>/dev/null; then
    echo "KEEP_RELEASES=$bad unexpectedly succeeded" >&2
    exit 1
  fi
  test "$(readlink "$keep_base/current")" = releases/r8
  test -d "$keep_base/releases/r7"
done
# Two deploys racing are serialised by the lock: one replaces the other's release, never a half state.
race_base="$dir/race"
mkdir -p "$race_base/releases/r0"
printf 'r0\n' > "$race_base/releases/r0/index.html"
ln -s releases/r0 "$race_base/current"
for id in a b; do
  python3 "$script" prepare "$race_base" "$id"
  printf '%s\n' "$id" > "$race_base/releases/$id/index.html"
done
python3 "$script" activate "$race_base" a > "$dir/race-a" &
pid_a=$!
python3 "$script" activate "$race_base" b > "$dir/race-b" &
pid_b=$!
wait "$pid_a" "$pid_b"
winner=$(readlink "$race_base/current")
winner=${winner#releases/}
if test "$winner" = a; then loser=b; else loser=a; fi
# The loser ran first and saw r0; the winner then saw the loser's release as live.
test "$(cat "$dir/race-$loser")" = r0
test "$(cat "$dir/race-$winner")" = "$loser"
test -z "$(find "$race_base" -maxdepth 1 -name '.current.*')"
echo 'Release switch tests passed'

