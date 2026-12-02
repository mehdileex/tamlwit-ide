# Architecture

## Desktop process and state

The launcher starts official VS Code with independent user-data and extensions directories. It removes inherited CLI IPC routing, so launching from a standard VS Code terminal still starts the Tamlwit profile. It seeds settings and bindings once, preserving user edits on update. Host updates are handled separately from launcher updates. The Linux package uses bash, standard utilities and platform-independent JavaScript. Its glibc and graphical library dependencies come from the official VS Code host. Workspace trust and the Electron sandbox stay enabled for production launches.

The extension uses standard commands and a native Tree View, status entry and Quick Pick. Stable VS Code APIs do not expose a horizontal workbench project tab strip. Adding one would involve a Code OSS workbench patch and an ongoing maintenance burden. Single-window switching asks VS Code to open the target canonical directory. This keeps one active workspace and delegates editor restoration, workspace settings, Git and terminal handling to the host. It can reactivate the language server during a switch. The optional multiple-window mode retains more native state while additional roots can keep background watchers and language servers alive.

The project registry lives under the extension's global storage in the private profile. An atomic rename publishes each update and an exclusive lock prevents concurrent writes from losing entries. If the host dies mid-write, close all Tamlwit windows before removing a stale `projects.lock`. Registry reads occur on activation, focus and direct interaction. It has no watcher, recurring timer, Git subprocess, custom editor or custom renderer. The extension resolves symlinks when adding projects and reads workspace paths through Node's realpath. Registry records include user-local data and belong outside source control.

Bookmarks and task selections are per registry record. The browser view delegates to VS Code's Simple Browser, which can display pages that allow being embedded and loads only on request. Tasks resolve against the current trusted workspace before execution. Native shell commands and workspace task definitions remain in their usual VS Code locations.

## Conversation integration

On the standalone Code OSS host, the first visit to Agents starts one bundled T3 Code process for the application. The Electron main process owns it, binds it to an available IPv4 loopback port and stops it when Tamlwit quits. T3 stores its projects and conversations under the isolated Tamlwit user-data directory. Each trusted local folder is registered with T3 on first use. The embedded T3 web client uses a short-lived, one-time pairing link and opens in the dedicated Agents tab through the host's Chromium browser view. Codex uses the local Codex CLI and its own sign-in; Tamlwit does not copy credentials. The extension-only host retains its optional external client integration.

## Offline distribution

The archives contain the Tamlwit code and assets. Obtain the host through Microsoft's official channel and acquire optional third-party VSIX and native-server binaries through approved channels before moving them offline. The source tree excludes archives, caches, profiles and local credentials. The narrow build inputs are listed in the packaging script. Private GitHub release access follows the repository's permissions.
