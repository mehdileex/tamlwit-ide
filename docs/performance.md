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

Installer smoke tests passed on Apple Silicon and as an unprivileged user in a Rocky Linux 9.9 x86_64 container with glibc 2.34. GitHub Actions passed both platform builds, including the Linux GUI smoke under Xvfb on its Ubuntu runner. A separate Rocky 9.9 x86_64 Xvfb GUI smoke used the official VS Code 1.107.1 host with default rendering. It took 11.84 s to launch through the first TypeScript editor, including 225.47 ms inside the editor-open API. The container ran under x86_64 emulation on the Mac, so this timing is useful only as a smoke result.

An exploratory Apple Silicon smoke run used VS Code 1.148.0 and a disposable profile for each case. It measured launch through the first synthetic TypeScript editor and the portion spent inside the editor-open API call.

| Profile | Rendering | Launch through first editor | Editor-open API call |
| --- | --- | ---: | ---: |
| Tamlwit | Default | 29.52 s | 14.55 s |
| Stock VS Code | Default | 40.76 s | 36.67 s |
| Stock VS Code | GPU disabled | 5.85 s | 2.15 s |
| Tamlwit | GPU disabled | No completed sample | No completed sample |

These are single observations from macOS with variable startup conditions. The repeated series was halted after a macOS startup prompt was reported. They cannot rank rendering modes or estimate Tamlwit's overhead. The profile therefore keeps the host's rendering default. Sub-200 ms warm switching, idle CPU/RAM overhead, reindexing, ten-repository responsiveness and smooth browser and T3 conversation rendering remain unverified on the target Rocky 9.8 VDI. That comparison requires the actual desktop session and an approved T3 backend.

## Final-phase navigation samples

The tests used ten disposable, independent Git repositories and local desktop automation on macOS. Cold timings start with a project-strip click and end when the target workbench marks that project current. Warm timings start with the click and end when the existing target workbench has focus. These are UI observations, with automation overhead, rather than editor internal timings.

| Build and workload | Samples | Median | Range |
| --- | ---: | ---: | ---: |
| Signed Mac package, cold opens | 9 | 1,703 ms | 215–2,957 ms |
| Development build with direct native focus, 2 loaded projects | 12 | 41 ms | 30–173 ms |
| Development build with direct native focus, 10 loaded projects | 20 | 481 ms | 110–1,214 ms |

The ten-project run keeps one native workbench per loaded project. One process-tree snapshot reported 2,522 MiB of summed resident memory with 11 renderers and 27.8% aggregate CPU. This is an instantaneous process sample during the test, and shared pages can be counted repeatedly. It cannot establish idle CPU, memory leaks, background language-server cost, or Rocky VDI performance. The ten-project test missed the 200 ms warm target.

The signed Mac application opened all ten fixtures and restored the same Codex conversation and reply after a graceful restart. A separate restart restored the pinned integrated Browser page in the same canonical workspace. The packaged warm-focus probe did not produce a reliable latency series. The figures above distinguish the signed package's cold-open timings from the development build's warm timings.

The Rocky CI smoke runs on glibc 2.34, without network access and as an unprivileged user. It starts Electron under Xvfb with GPU acceleration disabled and rejects native loader errors. Live Compose metadata discovery and the `sh` fallback run against a separate fixture container. This validates startup and shell selection. Interactive VDI performance and Docker terminal survival after a restart require broader coverage.
