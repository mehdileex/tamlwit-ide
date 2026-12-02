#!/usr/bin/env bash
set -euo pipefail

repo=$(cd -- "$(dirname -- "$0")/.." && pwd)
checkout=$(cd -- "${1:?Usage: run-code-oss.sh CHECKOUT [WORKSPACE ...]}" && pwd)
shift
case "$(git -C "$checkout" rev-parse HEAD)" in
  994fd12f8d3a5aa16f17d42c041e5809167e845a) patch="$repo/code-oss/project-strip.patch" ;;
  661626d0e72f97806550790a98fb87116c9db825) patch="$repo/code-oss/project-strip-1.148.patch" ;;
  *) printf '%s\n' 'Expected a Code OSS checkout pinned in docs/code-oss.md.' >&2; exit 1 ;;
esac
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
    if [[ $file == settings.json ]]; then
      node -e '
        const fs = require("node:fs");
        const settings = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
        settings["tamlwit.openInNewWindow"] = true;
        settings["workbench.colorTheme"] = "Tamlwit Dark";
        settings["workbench.browser.dataStorage"] = "workspace";
        settings["t3-vscode.ours.layout.openThreadsIn"] = "editor";
        settings["window.restoreWindows"] = "one";
        fs.writeFileSync(process.argv[2], JSON.stringify(settings, null, 2) + "\n", { flag: "wx" });
      ' "$repo/packaging/$file" "$runtime/User/$file"
    else
      cp "$repo/packaging/$file" "$runtime/User/$file"
    fi
  fi
done
cp "$repo/extension/"{main.js,projects.js,docker.js,package.json,sidebar.svg} "$extensions/tamlwit.tamlwit/"
mkdir -p "$extensions/tamlwit.tamlwit/themes"
cp "$repo/extension/themes/tamlwit-dark.json" "$extensions/tamlwit.tamlwit/themes/"
arguments=()
for arg in "$@"; do
  case "$arg" in
    --user-data-dir|--user-data-dir=*|--extensions-dir|--extensions-dir=*|--profile|--profile=*)
      printf 'Tamlwit manages this option: %s\n' "$arg" >&2
      exit 2 ;;
    -*|*://*) ;;
    *)
      if [[ -e $arg ]]; then
        arg=$(node -e 'process.stdout.write(require("node:fs").realpathSync(process.argv[1]))' -- "$arg")
      fi
      ;;
  esac
  arguments+=("$arg")
done
unset VSCODE_IPC_HOOK_CLI VSCODE_CWD VSCODE_PORTABLE ELECTRON_RUN_AS_NODE
exec "$checkout/scripts/code.sh" --user-data-dir "$runtime" --extensions-dir "$extensions" ${arguments[@]+"${arguments[@]}"}
