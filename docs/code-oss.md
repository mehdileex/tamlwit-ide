# Code OSS project strip experiment

The experiment adds a project rail and a separate active-project toolbar above the main Code OSS workspace. There are separate patches for [Code OSS 1.107.1](https://github.com/microsoft/vscode/tree/994fd12f8d3a5aa16f17d42c041e5809167e845a) and the browser-capable [Code OSS 1.148.0](https://github.com/microsoft/vscode/tree/661626d0e72f97806550790a98fb87116c9db825). Tamlwit continues to store project metadata in its extension registry. The title bar receives project IDs, labels, group names and the active ID through the command service. It refreshes on explicit extension events. It has no webview, polling, directory scanner or timers.

New preview profiles default to separate native workspace windows. The first visit opens a workspace. The next visit focuses the window already associated with the canonical folder path, keeping the workbench, extension host, editor groups and terminals alive. Code OSS handles that lookup before opening a new window. Existing profiles keep their settings. Set `tamlwit.openInNewWindow` to `true` to enable warm windows, or set it to `false` for one window with workspace reloads. The registry still persists across restarts. The preview restores one window at startup to avoid eagerly opening all registered projects.

Each opened project consumes a renderer and extension host and may keep its watchers and language servers active. Close windows you no longer need to release their resources. The custom title bar is required. The preview uses the original Tamlwit Dark theme for new profiles.

The strip reuses native workspace opening, Explorer, source control and terminals. Agents and Browser open in their own native editor groups. Tamlwit focuses and maximizes the selected group to keep the other tab strips out of view. Existing code splits remain open in the background. Dock opens the native terminal as a full workspace and exposes saved task actions in the toolbar. The standalone 1.148 host includes the T3 runtime and opens its web client in the Agents group. Browser is wired to the Chromium-backed workbench command where available. The 1.107 preview reports the missing capability. The browser-capable preview reopens the most recently used native browser tab in the same workspace and opens Google if there are no existing tabs. The preview defaults to workspace-scoped browser data. Code OSS uses temporary storage in untrusted folders. Code OSS introduced its native integrated browser in [1.109](https://code.visualstudio.com/updates/v1_109/), after the pinned 1.107.1 build. The 1.148 patch is the browser-capable path. The bundled runtime is pinned to T3 Code 0.1.13. The runtime starts when Agents first opens, registers the trusted local folder and pairs the embedded client automatically. A single workbench with suspended project views is still unimplemented, and Linux artifacts from the existing packaging command still require the official host.

## Run a developer build

Use the Node version and package manager from the chosen checkout. Code OSS 1.148.0 requires Node 24.22.1 and its pinned pnpm toolchain. Code OSS 1.107.1 uses Node 22.20.0 or a newer Node 22 patch. Follow the platform prerequisites from the [upstream build guide](https://github.com/microsoft/vscode/wiki/How-to-Contribute). Start from a clean clone. The upstream launcher can fetch dependencies, compile Code OSS, and download Electron and its bundled extensions. That initial build requires internet access and may take several minutes.

```bash
git clone --depth 1 --branch 1.148.0 https://github.com/microsoft/vscode.git code-oss-1.148.0
bash scripts/run-code-oss.sh ./code-oss-1.148.0 /path/to/sample-workspace
```

Use **+** in the strip to register two folders, then click the other project. The window should open the selected folder and mark it as current. **Dock** should show the selected checkout’s terminals. Its **Run saved task** button resolves tasks only in the active trusted checkout. To try bundled Agents in a developer build, extract the runtime with `bash scripts/fetch-t3.sh macos-arm64 /path/to/t3-runtime` and launch with `TAMLWIT_T3_BINARY=/path/to/t3-runtime/t3`. Open a trusted local folder and select **Agents**. Install and sign in to Codex CLI separately for real Codex conversations. Enable `window.titleBarStyle: "custom"` and restart if your system is using a native title bar.

To check Browser against a compiled 1.148.0 checkout, run `bash test/native-browser-smoke.sh ./code-oss-1.148.0`. The test hosts a fixture on loopback, confirms Chromium requests it, reopens the same tab, and returns to the previously open code editor. It creates a separate test profile.

The preview launcher uses a dedicated user-data and extension directory. Set `TAMLWIT_OSS_HOME` to choose a disposable location. Official VS Code and the release launcher can continue running separately.


## Assemble the standalone Mac app

Build the pinned, patched checkout with the upstream `vscode-darwin-arm64` task. Then add the built-in Tamlwit extension, settings, shortcuts and verified T3 runtime to its application bundle.

```bash
cd /path/to/code-oss-1.148.0
corepack pnpm run gulp vscode-darwin-arm64
cd /path/to/tamlwit-ide
bash scripts/assemble-native.sh macos-arm64 '/path/to/VSCode-darwin-arm64/Tamlwit IDE.app'
open '/path/to/VSCode-darwin-arm64/Tamlwit IDE.app'
```

Pass the pinned T3 archive as the third argument to assemble offline. The local Mac app is ad-hoc signed. Public download distribution needs Developer ID signing and notarization.

## Terminal and Docker

Open **Terminal** for the project's native terminal sessions or **Dock** for its terminal and saved task actions. **Terminal → Docker** lists running Compose containers whose `com.docker.compose.project.working_dir` resolves to the active trusted workspace. It uses the current Docker CLI context and starts a separate native terminal for each selection. It probes for Bash and falls back to `sh`. Docker discovery runs only when requested.

Warm project windows keep their live terminals. Code OSS owns terminal history and process revival after restart. A fully stopped Docker container or shell process has to be reopened.

## Linux native build

The manual **Build, test and release** workflow also builds a portable x86_64 Code OSS archive, assembles T3, and attempts a software-rendering startup smoke on a Rocky Linux 9 container. The container installs its desktop libraries during image creation. The app test itself runs without network access as an unprivileged user. It uses a container-only sandbox override. Desktop operation uses the host's default Chromium sandbox.
