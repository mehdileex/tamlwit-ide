#!/usr/bin/env bash
set -euo pipefail

target=${1:?Usage: fetch-t3.sh TARGET DESTINATION [OFFLINE_ARCHIVE]}
destination=${2:?Supply the destination directory}
case "$target" in
  macos-arm64)
    platform=darwin-arm64
    expected=d83b2e1ef9557e12f340a7299646203cdcdd5ee0af3272e6922c26410cfef396 ;;
  linux-x86_64)
    platform=linux-x64
    expected=64e0f8446d3f618b157d4e5a0a6808ab3c8bf1a1b3e44eab3100e554be05e5d7 ;;
  *) printf 'Unsupported target: %s\n' "$target" >&2; exit 2 ;;
esac
name=t3-0.1.13-$platform
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
archive=${3:-$work/$name.tar.gz}
if [[ $# -lt 3 ]]; then
  curl -fLsS --retry 3 "https://github.com/pingdotgg/t3code/releases/download/v0.1.13/$name.tar.gz" -o "$archive"
fi
if command -v sha256sum >/dev/null; then
  actual=$(sha256sum "$archive")
else
  actual=$(shasum -a 256 "$archive")
fi
if [[ ${actual%% *} != "$expected" ]]; then
  printf 'T3 Code archive failed SHA-256 verification.\n' >&2
  exit 1
fi
mkdir -p "$destination"
tar -xzf "$archive" -C "$destination" --strip-components=1
test -x "$destination/t3"
test -f "$destination/client/index.html"
