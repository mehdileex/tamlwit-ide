# Tamlwit IDE

Tamlwit IDE is a standalone, project-first desktop IDE based on Code OSS. Its project strip brings together Code, Agents, Browser, Terminal and Dock. The macOS and Rocky Linux packages use the same workbench, theme and bundled T3 runtime.

[Project landing page](https://ide.tamlwit.workers.dev/) · [Download the standalone app](https://github.com/mehdileex/tamlwit-ide/releases/latest)

## Install or update

### Rocky Linux 9 x86_64

Download **`tamlwit-native-linux-x86_64.tar.gz`** and its checksum from [GitHub Releases](https://github.com/mehdileex/tamlwit-ide/releases/latest). Extract it into a directory you own and launch its bundled executable. The same files work for an offline installation.

```sh
sha256sum -c tamlwit-native-linux-x86_64.tar.gz.sha256
mkdir -p "$HOME/Applications"
tar -xzf tamlwit-native-linux-x86_64.tar.gz -C "$HOME/Applications"
"$HOME/Applications/tamlwit-ide/tamlwit-oss"
```

The standalone build includes the editor, project strip, original dark theme and local T3 service. It requires the graphical system libraries provided by the Rocky desktop and runs without sudo. If you installed `v0.1.0`, launch the new executable above. Your existing VS Code shortcuts and the old extension-based launcher still point to the previous host.

### macOS Apple Silicon

Download **`tamlwit-native-macos-arm64.zip`** and its checksum from [GitHub Releases](https://github.com/mehdileex/tamlwit-ide/releases/latest). Verify it with `shasum -a 256 -c tamlwit-native-macos-arm64.zip.sha256`, unzip it and open **Tamlwit IDE.app**. The build is ad-hoc signed.

## Daily workflow

- Add local folders with **Tamlwit: Add Project** or the **+** in the Projects Activity Bar view. Switch with Ctrl+Alt+P on Linux or Cmd+Option+P on macOS. The same modifiers with brackets move through the list. Project context menus manage names, groups, pins, order, configuration copies and removal.
- The Projects view groups checkouts under your named folders. The active project expands to show Code, Agents, Dock, Git and Browser. Code and Git open the native VS Code views. Agents starts bundled T3 Code and opens its conversation view.
- The Dock lists the active project's saved workspace tasks and opens its integrated terminal. Picking a task runs it only in a trusted workspace. The Browser lists the active project's saved HTTP(S) URLs and opens project pages in the integrated Chromium browser.
- The bundled navigation shortcuts include Find File, Find in Files, Find Usages and Rename. Add further bindings to the Tamlwit profile in **Preferences: Open Keyboard Shortcuts**.
- Use distinct paths for separate Git checkouts and worktrees. A configuration copy has its own registry metadata and bookmarks and shares the native folder state of the underlying checkout.
- VS Code handles editor, cursor, working tree, layout and terminal restoration. Reloading can reconnect or revive terminals depending on the host and shell. For projects that need to keep their processes live, `tamlwit.openInNewWindow` uses native windows at the cost of additional renderer and indexing work. On macOS you can also enable `window.nativeTabs` to use the native system tab strip. Warm-switch performance is still unverified.

## T3 Code and language tooling

Agents starts its bundled local T3 Code service when you open a trusted project. Install and sign in to an approved Codex CLI for live Codex conversations.

Use the [PHPantom extension](https://marketplace.visualstudio.com/items?itemName=phpantom.phpantom) if approved. Configure its locally provisioned server binary through `phpantom.serverPath` when downloads are restricted. Use one general PHP language server per workspace. VS Code includes JavaScript/TypeScript, Git and tasks. Install Vue, Angular, database, Docker, Jira or Symfony-specific tools in the isolated profile according to project needs. Start with the bundled baseline to evaluate each extension's incremental cost.

## Rendering and development

Start normally for default Chromium rendering. To run the alternate VDI test, quit all Tamlwit windows and start with `"$HOME/Applications/tamlwit-ide/tamlwit-oss" --disable-gpu`. Keep the same profile and workload across both runs. See the [measurement procedure and results](docs/performance.md).

```sh
npm test
npm run build  # legacy extension launcher
```

A matching host is required for smoke tests. Build requires Node 22+, Bash and standard archive tools. macOS packaging also uses Python 3. GitHub Actions builds both standalone packages, checks the Linux workbench on Rocky 9, and publishes verified release archives for matching version tags. See [architecture](docs/architecture.md), [upstream comparisons](docs/research.md) and the [MIT license](LICENSE).
