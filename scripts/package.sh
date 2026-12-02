#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname -- "$0")/.."
target=${1:-}
if [[ -z $target ]]; then
  case "$(uname -s)-$(uname -m)" in
    Darwin-arm64) target=macos-arm64 ;;
    Linux-x86_64) target=linux-x86_64 ;;
    *) printf '%s\n' 'Unsupported package platform.' >&2; exit 1 ;;
  esac
fi
version=$(node -p "require('./package.json').version")
test "$version" = "$(node -p "require('./extension/package.json').version")"
name="tamlwit-ide-$version-$target"
build=$(mktemp -d)
trap 'rm -rf -- "$build"' EXIT
destination="$build/$name"
mkdir -p dist "$destination/extension"
cp extension/{main.js,projects.js,docker.js,package.json,sidebar.svg} "$destination/extension/"
cp -R extension/themes "$destination/extension/"
cp LICENSE "$destination/extension/"
cp packaging/{install.sh,settings.json,keybindings.json,icon.svg} README.md LICENSE "$destination/"
cp packaging/tamlwit-ide "$destination/launcher"
chmod 755 "$destination/install.sh" "$destination/launcher"
case "$target" in
  linux-x86_64) printf '%s\n' Linux-x86_64 > "$destination/target" ;;
  macos-arm64)
    printf '%s\n' Darwin-arm64 > "$destination/target"
    cp packaging/Info.plist "$destination/"
    /usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString $version" "$destination/Info.plist"
    python3 scripts/icon.py "$destination/Tamlwit.icns"
    ;;
  *) printf 'Unsupported target: %s\n' "$target" >&2; exit 1 ;;
esac
tar_options=()
if [[ $(uname -s) == Darwin ]]; then tar_options+=(--no-xattrs --no-mac-metadata); fi
COPYFILE_DISABLE=1 tar ${tar_options[@]+"${tar_options[@]}"} -C "$build" -czf "dist/$name.tar.gz" "$name"
(cd dist && shasum -a 256 "$name.tar.gz" > "$name.tar.gz.sha256")
