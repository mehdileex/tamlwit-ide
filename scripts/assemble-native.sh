#!/usr/bin/env bash
set -euo pipefail

repo=$(cd -- "$(dirname -- "$0")/.." && pwd)
target=${1:?Usage: assemble-native.sh TARGET BUILT_CODE_OSS_APP [OFFLINE_T3_ARCHIVE]}
host=$(cd -- "${2:?Supply the upstream packaged Tamlwit app}" && pwd -P)
case "$target" in
  macos-arm64) resources="$host/Contents/Resources" ;;
  linux-x86_64) resources="$host/resources" ;;
  *) printf 'Unsupported target: %s\n' "$target" >&2; exit 2 ;;
esac
test -f "$resources/app/product.json"
builtin="$resources/app/extensions/tamlwit"
mkdir -p "$builtin/themes"
cp "$repo/extension/"{main.js,projects.js,docker.js,package.json,sidebar.svg} "$builtin/"
cp "$repo/extension/themes/tamlwit-dark.json" "$builtin/themes/"
cp "$repo/LICENSE" "$builtin/LICENSE"
node - "$repo" "$builtin/package.json" <<'NODE'
const fs = require('node:fs');
const [repo, manifest] = process.argv.slice(2);
const extension = require(manifest);
extension.contributes.configurationDefaults = {
  ...require(repo + '/packaging/settings.json'),
  'workbench.colorTheme': 'Tamlwit Dark',
  'window.titleBarStyle': 'custom',
  'workbench.browser.dataStorage': 'workspace',
  'tamlwit.openInNewWindow': true,
  'window.restoreWindows': 'one',
  'terminal.integrated.enablePersistentSessions': true
};
for (const { key, command, when } of require(repo + '/packaging/keybindings.json')) {
  extension.contributes.keybindings.push({ key, command, when });
}
fs.writeFileSync(manifest, JSON.stringify(extension, null, 2) + '\n');
NODE
bash "$repo/scripts/fetch-t3.sh" "$target" "$resources/t3" "${@:3}"
cp "$repo/packaging/T3-LICENSE.txt" "$resources/t3/LICENSE.txt"
if [[ "$target" == macos-arm64 ]]; then
  icon=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIconFile' "$host/Contents/Info.plist")
  python3 "$repo/scripts/icon.py" "$resources/${icon%.icns}.icns"
  codesign --force --deep --sign - "$host"
fi
