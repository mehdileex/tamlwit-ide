# VDI performance

The default rendering mode follows VS Code, with a `gpu-disabled` alternative. Tamlwit sets no other Chromium rendering flags. Default and disabled-GPU performance can differ across remote desktop protocols, compositor configurations and drivers.

## Profile and tradeoffs

- One workbench and one active root by default. Closing a workspace releases its active extension state, with possible language-service reactivation when reopening.
- Native project controls and editor rendering. The extension adds no always-mounted webview, animation loop or idle polling.
- Minimap, smooth scrolling, caret animation and automatic Git fetch are disabled in the isolated profile. Motion is reduced. Open editor count and terminal scrollback are bounded.
- Watcher exclusions cover generated cache and dependency trees. Language servers have their own indexes. Inspect each server's configuration and logs before applying server-specific exclusions.
- Open browser previews only when needed. The T3 adapter delegates conversation rendering and history to its external client and backend.

## Comparison protocol

Use the actual remote desktop session on Rocky Linux. Record the VDI CPU count, RAM, display protocol, effective rendering configuration, host version, extension versions and workspace size. Use approved local projects or synthetic fixtures. Keep corporate paths, source and conversation details in local results only.

1. Create isolated baseline and Tamlwit profiles using the same VS Code build. Install the same approved extensions and language binaries, then run a stock-settings comparison and a second comparison with identical editor and watcher settings to isolate extension overhead.
2. Test default and GPU-disabled modes with each profile. Fully exit both applications between cases. Use an alternating order and at least five runs per case. Record process topology with **Developer: Open Process Explorer**. On Linux, sample the root Electron PID with `python3 scripts/sample-linux.py PID --seconds 60`. Capture idle CPU, PSS and inotify counts after initial indexing, then repeat per workload. Samples omit departed processes and may miss very short child jobs. Report the unreadable-process count.
3. Register ten repositories. Alternate two already-used projects at least 30 times. Time from project selection to a restored, editable active editor. Report median and p95 for single-window and optional multiple-window mode. Run equivalent native workspace switches in stock Code. Log LSP processes and index-start messages.
4. Record input-to-paint and scroll frame times for typing and navigation on the same file. Use DevTools performance captures, with normal and software rendering, to identify renderer CPU and long tasks. Preserve the remote display resolution and refresh settings across runs.
5. Isolate the webview/browser cost using the same local preview page. Then compare a fixed long T3 transcript (for example, 1,000 turns) and a streaming response on the same client and backend. Collect renderer CPU, PSS, DOM node counts and long tasks. Close the view and repeat the idle sample. Never use a corporate conversation as a published fixture.

## Acceptance status

The Apple Silicon host smoke test measures time to start the integration test and to open one synthetic TypeScript file. It does not measure switch latency, idle overhead, browser/conversation scrolling, or Rocky VDI rendering. The Rocky container installer test exercises the non-GUI installation path and reports glibc. The target VDI session and approved T3 backend are required to measure the full acceptance suite. Renderer choice, sub-200 ms warm switching, additional idle CPU/RAM, reindexing, ten-repository responsiveness and long conversation smoothness remain unverified.
