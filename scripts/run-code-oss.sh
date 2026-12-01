#!/usr/bin/env bash
set -euo pipefail

repo=$(cd -- "$(dirname -- "$0")/.." && pwd)
checkout=$(cd -- "${1:?Usage: run-code-oss.sh CHECKOUT [WORKSPACE ...]}" && pwd)
shift
pinned=994fd12f8d3a5aa16f17d42c041e5809167e845a
if [[ $(git -C "$checkout" rev-parse HEAD) != "$pinned" ]]; then
  printf '%s\n' 'Expected the Code OSS 1.107.1 source checkout pinned in docs/code-oss.md.' >&2
  exit 1
fi

patch="$repo/code-oss/project-strip.patch"
if ! git -C "$checkout" apply --reverse --check "$patch" 2>/dev/null; then
  git -C "$checkout" apply --check "$patch"
  git -C "$checkout" apply "$patch"
  if [[ -d "$checkout/out" ]]; then
    printf '%s\n' 'Patch applied. Rebuild the existing Code OSS output before launching again.' >&2
    exit 1
  fi
fi

umask 077
profile=${TAMLWIT_OSS_HOME:-${XDG_DATA_HOME:-$HOME/.local/share}/tamlwit-oss}
if [[ $(uname -s) == Darwin && -z ${TAMLWIT_OSS_HOME:-} ]]; then
  profile="$HOME/Library/Application Support/Tamlwit OSS Preview"
fi
runtime="$profile/user-data"
extensions="$profile/extensions"
mkdir -p "$runtime/User" "$extensions/tamlwit.tamlwit"
for file in settings.json keybindings.json; do
  if [[ ! -e "$runtime/User/$file" ]]; then
    cp "$repo/packaging/$file" "$runtime/User/$file"
  fi
done
cp "$repo/extension/"{main.js,projects.js,package.json,sidebar.svg} "$extensions/tamlwit.tamlwit/"
for arg in "$@"; do
  case "$arg" in
    --user-data-dir|--user-data-dir=*|--extensions-dir|--extensions-dir=*|--profile|--profile=*)
      printf 'Tamlwit manages this option: %s\n' "$arg" >&2
      exit 2 ;;
  esac
done
unset VSCODE_IPC_HOOK_CLI VSCODE_CWD VSCODE_PORTABLE ELECTRON_RUN_AS_NODE
exec "$checkout/scripts/code.sh" --user-data-dir "$runtime" --extensions-dir "$extensions" "$@"
