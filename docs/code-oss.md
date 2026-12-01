# Code OSS project strip experiment

The experiment adds a horizontal project strip and active-project tools to the main Code OSS custom title bar. The small patch targets [Code OSS 1.107.1](https://github.com/microsoft/vscode/tree/994fd12f8d3a5aa16f17d42c041e5809167e845a). Tamlwit continues to store project metadata in its extension registry. The title bar receives project IDs, labels, group names and the active ID through the command service. It refreshes on explicit extension events. It has no webview, polling, directory scanner or timers.

The strip reuses native workspace opening, Explorer, source control and terminals. Browser opens a saved URL on demand. Agents still opens the optional T3 client. This experiment adds direct project navigation in the workbench and continues to reload the native workspace in single-window mode. Reusing live editor surfaces within the same window, restoring browser tabs and agent threads, and Rocky VDI latency are separate work. The custom title bar is required.

## Run a developer build

Use Node 22.20.0 or a newer Node 22 patch and the platform prerequisites from the [upstream build guide](https://github.com/microsoft/vscode/wiki/How-to-Contribute). Start from a clean clone. The upstream launcher can fetch dependencies, compile Code OSS, and download Electron and its bundled extensions. That initial build requires internet access and may take several minutes.

```bash
git clone --depth 1 --branch 1.107.1 https://github.com/microsoft/vscode.git code-oss-1.107.1
bash scripts/run-code-oss.sh ./code-oss-1.107.1 /path/to/sample-workspace
```

Use **+** in the strip to register two folders, then click the other project. The window should open the selected folder and mark it as current. **Dock** and **Browser** should resolve only the selected record's saved items. Open **Agents** after pairing the optional client with an approved backend. Enable `window.titleBarStyle: "custom"` and restart if your system is using a native title bar.

The preview launcher uses a dedicated user-data and extension directory. Set `TAMLWIT_OSS_HOME` to choose a disposable location. Official VS Code and the release launcher can continue running separately.
