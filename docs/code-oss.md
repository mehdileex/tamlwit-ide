# Code OSS project strip experiment

The experiment adds a project rail and a separate active-project toolbar above the main Code OSS workspace. The small patch targets [Code OSS 1.107.1](https://github.com/microsoft/vscode/tree/994fd12f8d3a5aa16f17d42c041e5809167e845a). Tamlwit continues to store project metadata in its extension registry. The title bar receives project IDs, labels, group names and the active ID through the command service. It refreshes on explicit extension events. It has no webview, polling, directory scanner or timers.

New preview profiles default to separate native workspace windows. The first visit opens a workspace. The next visit focuses the window already associated with the canonical folder path, keeping the workbench, extension host, editor groups and terminals alive. Code OSS handles that lookup before opening a new window. Existing profiles keep their settings. Set `tamlwit.openInNewWindow` to `true` to enable warm windows, or set it to `false` for one window with workspace reloads. The registry still persists across restarts. The preview restores one window at startup to avoid eagerly opening all registered projects.

Each opened project consumes a renderer and extension host and may keep its watchers and language servers active. Close windows you no longer need to release their resources. The custom title bar is required. The preview uses the original Tamlwit Dark theme for new profiles.

The strip reuses native workspace opening, Explorer, source control and terminals. Dock opens the native terminal as a full workspace and exposes saved task actions in the toolbar. Agents still uses the optional T3 client. Browser is wired to the Chromium-backed workbench command where available. The pinned preview reports the missing host capability instead of opening Simple Browser. Code OSS introduced its native integrated browser in [1.109](https://code.visualstudio.com/updates/v1_109/), after the pinned 1.107.1 build. A newer host is needed before switching this branch to the real browser. Bundling T3 requires resolving its backend and frontend against the updated host and testing against an authorized Codex account. A single workbench with suspended project views is still unimplemented, and Linux artifacts from the existing packaging command still require the official host.

## Run a developer build

Use Node 22.20.0 or a newer Node 22 patch and the platform prerequisites from the [upstream build guide](https://github.com/microsoft/vscode/wiki/How-to-Contribute). Start from a clean clone. The upstream launcher can fetch dependencies, compile Code OSS, and download Electron and its bundled extensions. That initial build requires internet access and may take several minutes.

```bash
git clone --depth 1 --branch 1.107.1 https://github.com/microsoft/vscode.git code-oss-1.107.1
bash scripts/run-code-oss.sh ./code-oss-1.107.1 /path/to/sample-workspace
```

Use **+** in the strip to register two folders, then click the other project. The window should open the selected folder and mark it as current. **Dock** should show the selected checkout’s terminals. Its **Run saved task** button resolves tasks only in the active trusted checkout. Open **Agents** after pairing the optional client with an approved backend. Enable `window.titleBarStyle: "custom"` and restart if your system is using a native title bar.

The preview launcher uses a dedicated user-data and extension directory. Set `TAMLWIT_OSS_HOME` to choose a disposable location. Official VS Code and the release launcher can continue running separately.
