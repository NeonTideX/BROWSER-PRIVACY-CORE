# Installation and troubleshooting

## Chromium extension

1. Download the [extension ZIP](https://github.com/NeonTideX/BROWSER-PRIVACY-CORE/releases/latest/download/BROWSER-PRIVACY-CORE.chromium.zip), extract it to a permanent folder and find `manifest.json`. In a checkout, use `dist/chromium/` directly.
2. Disable other copies. Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, click **Load unpacked** and select that folder.
3. Allow access on the sites you want to cover and reload those pages. Choose a global profile. For the current host, **Default** follows that profile, **Stable** or **Hardened** pins it and **Pause** disables injection. Select **Default** to remove a pin or pause.
4. **Reload tab** refreshes the current page. Other tabs keep their current state until navigation or reload. The popup shows the saved policy even if a browser restriction prevents actual injection.

Open **Host rules** to find or change saved rules. To add one, enter a hostname such as `calls.example.org`, choose a mode and press **Save rule**. Omit the scheme, path, wildcard and port. Internationalized names are stored in their ASCII form. Remove a rule with the × button to follow the default.

To update an unpacked installation, replace the contents of the same folder with the new extracted files and click **Reload** on the extensions page. Confirm your profile and host rules and reload affected tabs. To uninstall, remove the extension and reload.

The manifest requests `scripting`, `storage` and host access to all HTTP and HTTPS pages. This lets the browser inject the selected local script at document start, show the current hostname and remember local settings. No remote service or browsing history permission is used. Managed browsers may restrict unpacked extensions. Host rules cover both schemes and all ports for one hostname. Embedded third-party hosts and subdomains are matched independently.

## Userscript managers

Disable the extension and install one [userscript](../README.md#userscript-managers). See [migration](MIGRATION.md) for existing installations.

The metadata uses `@grant none`, `@inject-into page`, and `@run-at document-start`. Violentmonkey documents the required page realm and timing behavior in its [metadata reference](https://violentmonkey.github.io/api/metadata-block/). Some browsers require developer mode or a separate permission to run userscripts. Check your manager's own instructions.

The script intentionally requests page injection instead of silently falling back to an isolated content-script realm. An isolated realm can appear to run while leaving page-visible browser APIs unchanged. CSP and extension restrictions can prevent execution. Internal browser pages, extension pages, privileged documents, and file URLs are not matched.

Tampermonkey and other managers may handle page injection differently. They are compatibility targets, not verified manager integrations. Do not infer support from a passing Playwright test: those tests inject directly into a browser page and do not install a manager extension.

## Pick a profile

- Use Stable for a compatibility-first setup. WebRTC and offline audio remain native.
- Use Hardened where strict signal reduction is more useful than compatibility. WebRTC requires a site-provided TURN relay; no relay service is included.
- Add sensitive or incompatible sites to the manager's exclusion list. Excluding a top-level site does not automatically exclude every third-party frame URL; review your manager's matching rules.

Do not install both profiles as a way to increase protection. The guard keeps the first active profile for that document. Disable the unwanted profile and reload to switch.

## Diagnose

Run `window[Symbol.for('BrowserPrivacyCore')]` in the page console. Select the relevant frame in developer tools when checking a frame.

| Symptom | Check |
| --- | --- |
| Diagnostic object is undefined | Host rules, browser site access, manager permissions, page injection, CSP and reload |
| Unexpected profile | Disable duplicate versions, then reload |
| A module reports `inactive` | It is disabled by the profile or not exposed by this browser |
| A module reports `partial` | The primary WebRTC or offline audio entry point is protected. A locked constructor reference may still use native behavior. Check for conflicting extensions. |
| A module reports `unavailable` | Another extension may have locked the prototype, or the browser differs; report a minimal reproduction |
| Calls stop connecting | Try Stable or exclude the site; Hardened forces relay-only WebRTC |
| Image exports differ | Protected exports intentionally change selected opaque RGB bits; use an exclusion for exact-pixel workflows |
| Device list is empty | Hardened hides devices with empty labels; grant the site's normal media permission or use Stable |
| Fingerprinting score rises | Hook detection and uncommon combinations can increase uniqueness; the score is not a privacy guarantee |

The core sends no telemetry. Module failures are isolated, and some unsupported surfaces fall back to native behavior to avoid breaking the page.

## Reset session values

The storage key is `__browser_privacy_core_seed_v1`. Remove that key from the current origin’s session storage and reload to request a fresh seed on the next mask. Closing a tab normally ends the session, but browser session restoration and duplicated tabs can preserve or copy session storage. A seed reset changes selected exported pixel values; it does not reset cookies, accounts, or browser storage elsewhere.
