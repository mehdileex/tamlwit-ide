#!/usr/bin/env bash
set -euo pipefail
archive=$(cd "$(dirname -- "${1:?archive required}")" && pwd)/$(basename -- "$1")
code=${2:?absolute VS Code CLI required}
variant=${3:-tamlwit}
root=$(cd "$(dirname -- "$0")/.." && pwd)
temp=$(mktemp -d)
trap 'rm -rf -- "$temp"' EXIT
export TAMLWIT_HOME="$temp/profile"
export TAMLWIT_BIN_DIR="$temp/bin"
export XDG_DATA_HOME="$temp/share"
export HOME="$temp/home"
mkdir -p "$HOME" "$temp/project" "$temp/bundle"
printf '%s\n' 'export const value: number = 42;' > "$temp/project/example.ts"
tar -xzf "$archive" -C "$temp/bundle"
export TAMLWIT_SMOKE_RESULT="$temp/result.json"
unset VSCODE_IPC_HOOK_CLI VSCODE_CWD VSCODE_PORTABLE ELECTRON_RUN_AS_NODE
arguments=(
  --extensionDevelopmentPath="$root/test/host"
  --extensionTestsPath="$root/test/host/run.cjs"
  --skip-welcome --skip-release-notes --disable-telemetry --disable-workspace-trust
  --wait "$temp/project"
)
if [[ ${TAMLWIT_CI_NO_SANDBOX:-0} == 1 ]]; then arguments+=(--no-sandbox); fi

case "$variant" in
  tamlwit)
    export TAMLWIT_SMOKE_BASELINE=0
    bash "$temp/bundle/"tamlwit-ide-*/install.sh --code "$code"
    launch=("$TAMLWIT_BIN_DIR/tamlwit-ide")
    ;;
  vscode)
    export TAMLWIT_SMOKE_BASELINE=1
    launch=("$code" --user-data-dir "$TAMLWIT_HOME/user-data" --extensions-dir "$TAMLWIT_HOME/extensions")
    if [[ ${TAMLWIT_RENDERER:-default} == gpu-disabled ]]; then launch+=(--disable-gpu); fi
    ;;
  *) printf 'Unknown variant: %s\n' "$variant" >&2; exit 1 ;;
esac
export TAMLWIT_SMOKE_START
TAMLWIT_SMOKE_START=$(python3 -c 'import time; print(time.time_ns() // 1_000_000)')
"${launch[@]}" "${arguments[@]}"
if [[ -f $TAMLWIT_SMOKE_RESULT.error ]]; then
  cat "$TAMLWIT_SMOKE_RESULT.error" >&2
  exit 1
fi
cat "$TAMLWIT_SMOKE_RESULT"
