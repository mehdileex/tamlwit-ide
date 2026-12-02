#!/usr/bin/env bash
set -euo pipefail
umask 077

source_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
platform=$(uname -s)
profile=${TAMLWIT_HOME:-${XDG_DATA_HOME:-$HOME/.local/share}/tamlwit-ide}
applications="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
bin="${TAMLWIT_BIN_DIR:-$HOME/.local/bin}"
if [[ $platform == Darwin ]]; then
  profile=${TAMLWIT_HOME:-"$HOME/Library/Application Support/Tamlwit IDE"}
  applications="$HOME/Applications"
fi

if [[ ${1:-} == --uninstall ]]; then
  if [[ $# -ne 1 ]]; then printf '%s\n' 'Usage: tamlwit-ide --uninstall' >&2; exit 2; fi
  rm -f -- "$bin/tamlwit-ide" "$applications/tamlwit-ide.desktop"
  rm -rf -- "$applications/Tamlwit IDE.app" "$profile/app" "$profile/extensions/tamlwit.tamlwit"
  printf 'Tamlwit removed. Profile retained at %s\n' "$profile"
  exit
fi

code=''
vsix=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --code) code=${2:?expected path to VS Code CLI}; shift 2 ;;
    --vsix) vsix+=("${2:?expected VSIX file}"); shift 2 ;;
    *) printf 'Unexpected argument: %s\n' "$1" >&2; exit 2 ;;
  esac
done
if [[ -n $code && ( $code != /* || ! -x $code ) ]]; then
  printf '%s\n' '--code must point to an absolute executable path.' >&2
  exit 2
fi
if [[ ! -r $source_dir/target || $(cat "$source_dir/target") != "$platform-$(uname -m)" ]]; then
  printf 'This package does not match %s-%s.\n' "$platform" "$(uname -m)" >&2
  exit 1
fi

mkdir -p "$profile/app" "$profile/extensions/tamlwit.tamlwit" "$applications" "$bin"
install -m 755 "$source_dir/launcher" "$profile/app/tamlwit-ide"
install -m 755 "$source_dir/install.sh" "$profile/app/install.sh"
install -m 644 "$source_dir/settings.json" "$source_dir/keybindings.json" "$source_dir/icon.svg" "$profile/app/"
install -m 644 "$source_dir/extension/"{main.js,projects.js,docker.js,package.json,sidebar.svg,LICENSE} "$profile/extensions/tamlwit.tamlwit/"
mkdir -p "$profile/extensions/tamlwit.tamlwit/themes"
install -m 644 "$source_dir/extension/themes/tamlwit-dark.json" "$profile/extensions/tamlwit.tamlwit/themes/"
if [[ -n $code ]]; then printf '%s\n' "$code" > "$profile/host"; fi

# A symlink keeps the command usable from shells without a platform desktop.
ln -sfn -- "$profile/app/tamlwit-ide" "$bin/tamlwit-ide"
if [[ $platform == Darwin ]]; then
  app="$applications/Tamlwit IDE.app"
  mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
  install -m 644 "$source_dir/Info.plist" "$app/Contents/Info.plist"
  install -m 644 "$source_dir/Tamlwit.icns" "$app/Contents/Resources/"
  printf '#!/bin/bash\nexec %q "$@"\n' "$profile/app/tamlwit-ide" > "$app/Contents/MacOS/tamlwit-ide"
  chmod 755 "$app/Contents/MacOS/tamlwit-ide"
else
  # Escape strings for the desktop entry format, then escape Exec quoting.
  desktop_escape() { printf '%s' "$1" | sed 's/\\/\\\\/g'; }
  exec_path=$(printf '%s' "$profile/app/tamlwit-ide" | sed 's/[%]/%%/g; s/[\\"$`]/\\&/g')
  cat > "$applications/tamlwit-ide.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Tamlwit IDE
Comment=Development environment with isolated project settings
Exec="$(desktop_escape "$exec_path")" %F
Icon=$(desktop_escape "$profile/app/icon.svg")
Terminal=false
Categories=Development;IDE;
DESKTOP
fi
for file in ${vsix[@]+"${vsix[@]}"}; do
  TAMLWIT_HOME="$profile" "$bin/tamlwit-ide" --install-extension "$file"
done
printf 'Installed Tamlwit IDE. Start it with "%s".\n' "$bin/tamlwit-ide"
