#!/usr/bin/env bash
set -euo pipefail
repo=$(cd -- "$(dirname -- "$0")/.." && pwd)
checkout=${1:?Supply a compiled Code OSS 1.148.0 checkout}
temp=$(mktemp -d)
trap 'rm -rf -- "$temp"' EXIT
temp=$(cd -- "$temp" && pwd -P)
export TAMLWIT_OSS_HOME="$temp/profile"
export TAMLWIT_NATIVE_TEST_OUTPUT="$temp/result"
export VSCODE_SKIP_PRELAUNCH=1
registry="$TAMLWIT_OSS_HOME/user-data/User/globalStorage/tamlwit.tamlwit"
mkdir -p "$registry" "$temp/project"
printf '%s\n' 'export const value = 42;' > "$temp/project/example.ts"
node -e '
  const fs = require("node:fs");
  fs.writeFileSync(process.argv[1], JSON.stringify([{
    id: "browser-smoke", name: "Browser smoke test", root: fs.realpathSync(process.argv[2]),
    group: "", pinned: false, urls: [], tasks: []
  }]));
' "$registry/projects.json" "$temp/project"
bash "$repo/scripts/run-code-oss.sh" "$checkout" --disable-telemetry --skip-welcome --disable-workspace-trust \
  --extensionDevelopmentPath="$repo/test/host" --extensionTestsPath="$repo/test/host/native-browser.cjs" \
  --wait "$temp/project" "$temp/project/example.ts" > "$temp/desktop.log" 2>&1 || true
if [[ -f $TAMLWIT_NATIVE_TEST_OUTPUT.error ]]; then
  cat "$TAMLWIT_NATIVE_TEST_OUTPUT.error" >&2
  exit 1
fi
if [[ ! -s $TAMLWIT_NATIVE_TEST_OUTPUT ]]; then
  tail -25 "$temp/desktop.log" >&2
  exit 1
fi
cat "$TAMLWIT_NATIVE_TEST_OUTPUT"
