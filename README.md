# Tamlwit IDE

Tamlwit IDE is a project-first desktop launcher for the official Visual Studio Code editor. It gives you a separate development profile, a project switcher, PhpStorm-style navigation shortcuts, and access to native editors, source control, tasks, terminals and project browser bookmarks. The default profile is tuned for a single window on GPU-less VDI.

For the standalone macOS build with bundled Agents, see [Code OSS assembly](docs/code-oss.md#assemble-the-standalone-mac-app). The installer below covers the extension-based edition.

The [Tamlwit IDE landing page](https://tamlwit-ide.tamlwit.workers.dev/) links to the private GitHub repository for builds and setup instructions. Landing page source is in [site/](site/). To deploy the static assets with an authenticated Cloudflare CLI, run `npx wrangler@4.170.0 deploy`.

## Install or update

Requirements are an Apple Silicon Mac or an x86_64 Rocky Linux 9 workstation with the graphical libraries required by VS Code, plus the official VS Code CLI (1.100 or newer). The application package contains the project extension, settings, shortcuts and launcher. Microsoft distributes its host archive separately. [VS Code system requirements](https://code.visualstudio.com/docs/supporting/requirements) · [Official downloads](https://code.visualstudio.com/download)

Download the matching tarball and its SHA-256 file from [Releases](../../releases). A pre-authorized machine can fetch an artifact from the private repository with `gh release download --repo OWNER/tamlwit-ide --pattern '*linux-x86_64.tar.gz*'` or the analogous `macos-arm64` pattern. Transfer the tarball, checksum and official VS Code archive to the VDI using your approved transfer mechanism.

```sh
archive=tamlwit-ide-0.1.0-linux-x86_64.tar.gz   # macOS: replace linux-x86_64 with macos-arm64
shasum -a 256 -c "$archive.sha256"             # Linux may also use sha256sum -c
tar -xzf "$archive"
bash "${archive%.tar.gz}/install.sh" --code "/absolute/path/to/code"
```

The official Linux tarball can be unpacked in your home directory. Pass its `bin/code` to the installer. On macOS the CLI lives at `Visual Studio Code.app/Contents/Resources/app/bin/code`. Installation also accepts an existing CLI on PATH or the standard macOS app location if you omit `--code`. Installing requires no network, sudo, npm, or system-library upgrades when the host and desktop libraries are present.

Launch **Tamlwit IDE** from the desktop menu on Linux, from `~/Applications` on macOS, or run `~/.local/bin/tamlwit-ide`. Tamlwit creates profile files on the first run. The live window and Dock identity come from the VS Code host. The launcher bundle has a Tamlwit identity and icon. macOS credential prompts are handled by the signed VS Code host and macOS Keychain. For daily use, launch with the official copy installed in Applications. [VS Code credential store troubleshooting](https://code.visualstudio.com/docs/configure/settings-sync#_troubleshoot-credentialstore-issues)

Close Tamlwit before installing a new version. Re-run the installer for that version to retain profile settings, registry and user-installed extensions. Update the host separately when needed. Run `~/.local/bin/tamlwit-ide --uninstall` to remove the launcher and its bundled extension. It retains the isolated profile and any separately installed VS Code host. Linux uses `${XDG_DATA_HOME:-$HOME/.local/share}/tamlwit-ide`. macOS uses `~/Library/Application Support/Tamlwit IDE`.

## Daily workflow

- Add local folders with **Tamlwit: Add Project** or the **+** in the Projects Activity Bar view. Switch with Ctrl+Alt+P on Linux or Cmd+Option+P on macOS. The same modifiers with brackets move through the list. Project context menus manage names, groups, pins, order, configuration copies and removal.
- The Projects view groups checkouts under your named folders. The active project expands to show Code, Agents, Dock, Git and Browser. Code and Git open the native VS Code views. Agents opens the optional T3 client, where you select the conversation.
- The Dock lists the active project's saved workspace tasks and opens its integrated terminal. Picking a task runs it only in a trusted workspace. The Browser lists the active project's saved HTTP(S) URLs and opens the selected bookmark in VS Code's Simple Browser.
- The bundled navigation shortcuts include Find File, Find in Files, Find Usages and Rename. Add further bindings to the Tamlwit profile in **Preferences: Open Keyboard Shortcuts**.
- Use distinct paths for separate Git checkouts and worktrees. A configuration copy has its own registry metadata and bookmarks and shares the native folder state of the underlying checkout.
- VS Code handles editor, cursor, working tree, layout and terminal restoration. Reloading can reconnect or revive terminals depending on the host and shell. For projects that need to keep their processes live, `tamlwit.openInNewWindow` uses native windows at the cost of additional renderer and indexing work. On macOS you can also enable `window.nativeTabs` to use the native system tab strip. Warm-switch performance is still unverified.

## T3 Code and language tooling

Install an organization-approved build of the [T3 VSCode client](https://github.com/Fundryi/t3-native-vscode). You can pass its local VSIX with `--vsix /path/to/client.vsix` during installation or later invoke `tamlwit-ide --install-extension /path/to/client.vsix`. Pair with **T3 VSCode: Pair with T3 Server**, then run **Tamlwit: Show T3 Conversations**. Use a permitted T3 backend with Codex already authenticated. Session storage, streaming, chat editor tabs and diffs belong to the client/server. A VSIX can be installed offline. Live Codex requests still require an accessible backend and provider connection.

Use the [PHPantom extension](https://marketplace.visualstudio.com/items?itemName=phpantom.phpantom) if approved. Configure its locally provisioned server binary through `phpantom.serverPath` when downloads are restricted. Use one general PHP language server per workspace. VS Code includes JavaScript/TypeScript, Git and tasks. Install Vue, Angular, database, Docker, Jira or Symfony-specific tools in the isolated profile according to project needs. Start with the bundled baseline to evaluate each extension's incremental cost.

## Rendering and development

Start normally for default Chromium rendering. To run the alternate VDI test, quit all Tamlwit windows and start with `TAMLWIT_RENDERER=gpu-disabled tamlwit-ide`. Keep the same profile and workload across both runs. See the [measurement procedure and results](docs/performance.md).

```sh
npm test
npm run build
bash test/package-smoke.sh dist/tamlwit-ide-0.1.0-macos-arm64.tar.gz
```

A matching host is required for smoke tests. Build requires Node 22+, Bash and standard archive tools. macOS packaging also uses Python 3. The GitHub workflow tests both packages, checks Linux installation in Rocky 9 and publishes verified release archives for matching version tags. See [architecture](docs/architecture.md), [upstream comparisons](docs/research.md) and the [MIT license](LICENSE).
