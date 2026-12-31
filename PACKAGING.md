# Packaging & Multi-Platform Builds

Knom builds native, **Electron-free** executables and DAW plugins via GitHub Actions:

| Target | Technology | Output | No Console / Shell |
| --- | --- | --- | --- |
| **Windows x64** | Tauri v2 (Rust + WebView2) | `.exe` (NSIS) & `.msi` | Yes (`windows_subsystem = "windows"`) |
| **macOS Universal** | Tauri v2 (Rust + WKWebView) | `.dmg` & `.app` (`arm64` + `x86_64`) | Yes (native `.app` bundle) |
| **Linux x64** | Tauri v2 (Rust + WebKitGTK 4.1) | `.AppImage` & `.deb` | Yes (desktop binary) |
| **Android** | Capacitor + Gradle (Java 21) | `Knom-debug.apk` & `Knom-release-unsigned.apk` | Yes (Android app) |
| **VST3 + CLAP Plugins** | Rust `nih-plug` (`vst3-plugin/`) | `Knom.vst3` & `Knom.clap` (Win/Mac/Linux) | Yes (native DSP binary) |

## Node.js Version

All GitHub Actions workflows use **Node.js 26 LTS (`Lithium`)**. `package.json` keeps `"engines": { "node": ">=22.0.0" }` so local environments on Node 22+ remain compatible.

## How to Build on GitHub

1. Push/sync this repository to GitHub (use the inline GitHub action button).
2. Open the **Actions** tab on GitHub and either:
   - Run any workflow manually via **Run workflow** (`workflow_dispatch`):
     - `CI` — lint, unit tests, and web/server build check
     - `Release Desktop (Windows, macOS, Linux)` — Tauri v2 executables & installers
     - `Release Android (.apk)` — Capacitor Android APKs
     - `Release VST3 & CLAP Audio Plugins` — native DAW plugins
   - Or push a version tag (`git tag v1.0.0 && git push origin v1.0.0`) to build all platforms at once and create a draft GitHub Release for desktop installers.
3. Download finished binaries from each workflow run's **Artifacts** section (or the draft **Release**).

## Optional Code Signing

- **Windows**: Add certificate secrets (`TAURI_SIGNING_PRIVATE_KEY` or EV Authenticode cert) if you want SmartScreen-trusted installers.
- **macOS**: Add Apple Developer ID secrets (`APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID`) for Gatekeeper notarization.
- **Android**: Sign `Knom-release-unsigned.apk` with your own keystore via `apksigner` before Play Store upload.

## Note on the VST3 / CLAP Engine

`vst3-plugin/` is a standalone native Rust synthesizer built with `nih-plug` implementing 8 microtonal scales, a 3-voice harmonic drone cluster, 16-voice polyphonic FM voice with ADSR and voice stealing, stereo SVF resonant filter, L/R orbiter panner, 4-line stereo ambient reverb, and 16 DAW-automatable parameters with zero heap allocations on the audio thread.

Because Steinberg's VST3 bindings carry GPLv3 obligations, `vst3-plugin/Cargo.toml` is licensed under `GPL-3.0-or-later`.
