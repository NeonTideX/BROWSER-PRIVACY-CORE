# BROWSER PRIVACY CORE

[![CI](https://github.com/NeonTideX/BROWSER-PRIVACY-CORE/actions/workflows/ci.yml/badge.svg)](https://github.com/NeonTideX/BROWSER-PRIVACY-CORE/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-GPL--3.0--or--later-blue)](LICENSE)

Reduce the browser details exposed to websites. Use a Chromium extension with per-host rules, or install a standalone userscript. Both formats run the same TypeScript core locally without accounts, telemetry or remote code.

**[Download the extension](https://github.com/NeonTideX/BROWSER-PRIVACY-CORE/releases/latest/download/BROWSER-PRIVACY-CORE.chromium.zip)** · [Latest release](https://github.com/NeonTideX/BROWSER-PRIVACY-CORE/releases/latest) · [What's new in 2.1.0](docs/releases/v2.1.0.md) · [Checksums](https://github.com/NeonTideX/BROWSER-PRIVACY-CORE/releases/latest/download/SHA256SUMS)

## Install

**Already on 2.1.0?** This release was corrected in place. Download the current ZIP, replace the files in the same folder and reload the extension, or manually reinstall your chosen userscript. The version number is unchanged, so automatic version checks may skip the fix. Reload affected tabs.

Choose one format and disable other copies. The first active installation in a document wins.

### Chrome or Edge

1. Extract the [extension ZIP](https://github.com/NeonTideX/BROWSER-PRIVACY-CORE/releases/latest/download/BROWSER-PRIVACY-CORE.chromium.zip) to a permanent folder. A checkout already includes [dist/chromium](dist/chromium).
2. Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`.
3. Open the toolbar popup, choose your global default and reload existing tabs. Stable works best for everyday browsing.

<p>
  <img src="docs/popup.png" width="344" alt="Profile popup with a Stable default and controls for the current host">
  <img src="docs/popup-rules.png" width="344" alt="Host rules with search, saved profiles and a paused host">
</p>

**Default** follows your global choice. **Stable** and **Hardened** pin the current host to a profile, even after you change the default. **Pause** excludes the host. Open **Host rules** to search, add, edit or remove rules without visiting a site.

For example, set Hardened globally, pin a video calling site to Stable and pause protection for a photo editor. Rules match exact hostnames over HTTP and HTTPS across ports. Subdomains and embedded third-party hosts are evaluated separately.

The extension targets Chromium 119+. Unpacked installations require manual updates. Reuse the same folder and reload the extension to carry forward your 2.0 pauses. See [installation and troubleshooting](docs/INSTALLATION.md).

### Userscript managers

[Install Stable](https://raw.githubusercontent.com/NeonTideX/BROWSER-PRIVACY-CORE/main/dist/BROWSER-PRIVACY-CORE.stable.user.js) · [Install Hardened](https://raw.githubusercontent.com/NeonTideX/BROWSER-PRIVACY-CORE/main/dist/BROWSER-PRIVACY-CORE.hardened.user.js)

Use a manager that supports page-realm injection at document start. Manage exclusions in the manager. These links follow `main` and preserve existing update identities. For a fixed version, use the [release attachments](https://github.com/NeonTideX/BROWSER-PRIVACY-CORE/releases/latest). See [migration](docs/MIGRATION.md).

## Choose a profile

| Browser surface | Stable | Hardened |
| --- | --- | --- |
| Canvas data URL and blob exports, including main-thread OffscreenCanvas | Sparse RGB changes | Denser RGB changes |
| Direct 2D pixel reads | Native | Coordinate-aligned RGB changes |
| WebGL renderer information | Generic GPU strings | Also hides the debug renderer extension |
| Reported CPU threads | Power of two, up to 8 | Power of two, up to 4 |
| Device memory, where exposed | Up to 8 GB | Up to 4 GB |
| WebRTC | Native | Relay-only connections |
| Offline audio | Native | Sparse changes to nonzero samples |
| High-entropy JavaScript Client Hints | Native | Only brands, mobile and platform retained |
| Battery access | Native | Existing battery method disabled |
| Media device enumeration | Native | Devices with nonempty labels only |

**Hardened can break calls when the site lacks a working TURN relay.** Use Stable for ordinary browsing. Pause protection for exact-pixel image editing or bit-exact audio exports. Both profiles leave media capture, playback, real-time audio, permissions and automation state alone.

## Privacy and limitations

The extension uses `scripting` and HTTP/HTTPS host access to register a local page script. It stores the global profile and explicit host rules in extension-local storage. The page script uses origin-scoped session storage for repeatable masks when available. Pages can inspect that entry and the diagnostic marker. See [architecture](docs/ARCHITECTURE.md).

The core cannot hide your network address or guarantee anonymity. Scripts and generic values can be detectable. Workers, WebGPU, direct WebGL pixel reads, HTTP headers, fonts and other surfaces remain exposed. Very small, transparent, oversized or unsupported images may be unchanged. Read the [threat model](docs/THREAT-MODEL.md) before relying on coverage.

## Check a page

Open its developer console and inspect the frozen status object.

```js
window[Symbol.for('BrowserPrivacyCore')]
```

Each module reports `enabled`, `partial`, `inactive` or `unavailable`. A `partial` WebRTC or offline audio module keeps the main entry point protected. A locked secondary constructor reference can still expose native behavior. Check `reasons` for `constructor-locked`, disabled policy, missing APIs, installation failures or incomplete rollback. The popup shows saved settings. The console reports the profile that started in the current document.

For an interactive list of modules and local probes, run `npm run demo` in a checkout. Open the printed loopback address.

## Develop

Use Node.js 22.18+ and npm. No build is required to install the committed artifacts.

```sh
npm ci --ignore-scripts
npm run build
npm run check
```

Edit [src/](src/) and commit regenerated [dist/](dist/) with it. The build compiles two page bundles, the extension worker and the popup. It also writes an unpacked extension, a reproducible ZIP, userscript metadata and [SHA-256 checksums](dist/SHA256SUMS). The checks verify strict types, core behavior, packaging and generated bytes.

- [Testing and browser setup](docs/TESTING.md) · [Recorded validation](docs/VALIDATION.md)
- [Changelog](CHANGELOG.md) · [Publishing](docs/RELEASING.md) · [Releases](https://github.com/NeonTideX/BROWSER-PRIVACY-CORE/releases)
- [Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Support](SUPPORT.md) · [Security](SECURITY.md)

## License

GNU GPL version 3 or any later version (`GPL-3.0-or-later`). See [LICENSE](LICENSE). Distribute the corresponding source, build instructions and license notices with modified releases.
