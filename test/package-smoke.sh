#!/usr/bin/env bash
set -euo pipefail
archive=$(cd "$(dirname -- "${1:?supply the release archive}")" && pwd)/$(basename -- "$1")
sandbox=$(mktemp -d)
trap 'rm -rf -- "$sandbox"' EXIT
export HOME="$sandbox/home"
export XDG_DATA_HOME="$HOME/share"
export TAMLWIT_HOME="$HOME/Isolated Profile"
export TAMLWIT_BIN_DIR="$HOME/bin"
unset TAMLWIT_CODE TAMLWIT_RENDERER
mkdir -p "$HOME" "$sandbox/bundle"
tar -xzf "$archive" -C "$sandbox/bundle"
cd "$sandbox/bundle/"tamlwit-ide-*
cat > "$sandbox/fake-code" <<'FAKE'
#!/usr/bin/env bash
[[ ! ${VSCODE_IPC_HOOK_CLI+x} ]] || exit 55
printf '%s\n' "$@" > "$HOME/launcher-args"
FAKE
chmod +x "$sandbox/fake-code"
bash install.sh --code "$sandbox/fake-code"
cli="$HOME/bin/tamlwit-ide"
VSCODE_IPC_HOOK_CLI=unrelated "$cli" --version
test -f "$TAMLWIT_HOME/extensions/tamlwit.tamlwit/main.js"
test -f "$TAMLWIT_HOME/extensions/tamlwit.tamlwit/themes/tamlwit-dark.json"
test -f "$TAMLWIT_HOME/user-data/User/keybindings.json"
if [[ $(uname -s) == Darwin ]]; then
  test -x "$HOME/Applications/Tamlwit IDE.app/Contents/MacOS/tamlwit-ide"
else
  test -f "$XDG_DATA_HOME/applications/tamlwit-ide.desktop"
fi
printf '%s\n' --user-data-dir "$TAMLWIT_HOME/user-data" --extensions-dir "$TAMLWIT_HOME/extensions" --version > "$sandbox/expected-args"
test "$(cat "$sandbox/expected-args")" = "$(cat "$HOME/launcher-args")"
TAMLWIT_RENDERER=gpu-disabled "$cli" --version
grep -qx -- --disable-gpu "$HOME/launcher-args"
if "$cli" --user-data-dir /tmp; then exit 1; fi
printf '{}\n' > "$TAMLWIT_HOME/user-data/User/settings.json"
bash install.sh
"$cli" --version
test "$(cat "$TAMLWIT_HOME/user-data/User/settings.json")" = "{}"
"$cli" --uninstall
test ! -e "$cli"
test -e "$TAMLWIT_HOME/user-data/User/settings.json"
printf '%s\n' 'Installer, launch arguments, update and uninstall passed.'
