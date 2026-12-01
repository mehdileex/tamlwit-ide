# Tamlwit workbench visual specification

## Reference observations

The official Tabs screenshots share two horizontal levels. Project tabs sit in a compact rail next to the window controls. A second full-width toolbar switches tools. This leaves the top-right controls independent of project identity. The Code screenshot retains the familiar Explorer and editor. Browser puts navigation immediately under the tool row and devotes its canvas to the site. Dock pairs terminals with command presets and running services. Git uses repository-focused navigation and content. Agents uses a narrow session list, a central conversation and a compose area. The CLI and web app screenshots keep the same shell while allowing the tool underneath to replace it completely.

References: [Inside Tabs](https://buildwithtabs.com/#inside-tabs) and [Tabs source](https://github.com/PanicMako/Tabs-ide). Reference artwork and product assets remain external.

## Application shell

- A 36 px window rail holds the project tabs. The active tab has a matte raised surface and an accent line. Native window controls and project creation stay in this row.
- A separate 42 px tool row spans the workbench. Its compact icon-and-label controls are Code, Agents, Dock, Git and Browser. The current page uses a mint-tinted field and a stronger label. The project name stays in the top rail.
- Use the workbench font with explicit hierarchy, charcoal surfaces, a warm silver text color and a subdued mint accent. Avoid animation, blur, transparent overlays and shadows. The project rail can scroll when tabs overflow.

## Page ownership

| Page | Content ownership |
| --- | --- |
| Code | Restore the native code editor, Explorer and cursor. |
| Agents | Reserve the editor area for the T3 conversation or an accurate setup state during integration. |
| Dock | Give the existing terminal panel the full canvas. Put saved commands in the Dock controls. |
| Git | Show native source control and its editing/diff surface. Keep Browser and Agent content out of its foreground. |
| Browser | Give navigation and page content the full canvas. Persist the project session with native Chromium when the host supports it. |

Each project window remembers its selected page. Reopening a warm project restores that window and its current page. Switching tools never executes a saved command or changes a branch. Code OSS continues to own editor, terminal and source-control state.

The reference shell binds rendering to `activeProjectId` and `activeToolId` and keys its content route by environment, project and tool. Its store keeps remembered thread IDs and per-project tool settings. Tamlwit uses Code OSS native windows for warm workspace isolation and a per-window selected tool. The browser integration point is the upstream Chromium-backed browser command. The current host pin predates it, so the shell reports that dependency instead of opening the iframe browser. Agents still needs the existing T3 client until the bundled integration is implemented.

Source inspected: [WorkspaceShell.tsx](https://github.com/PanicMako/Tabs-ide/blob/main/tabs-app/apps/web/src/components/WorkspaceShell.tsx) and [workspaceShell.ts](https://github.com/PanicMako/Tabs-ide/blob/main/tabs-app/apps/web/src/state/workspaceShell.ts).
