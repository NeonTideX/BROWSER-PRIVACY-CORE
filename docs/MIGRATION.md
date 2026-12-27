# Migrating to 2.x

## From a 1.x userscript

Keep your current script if you want to continue using a manager. Names, the `urn:browser-privacy-core:v1` namespace, raw URLs, diagnostic marker and session storage key are unchanged. Check for an update in your manager and reload open pages.

To use the Chromium extension, disable the userscript first. Load the [unpacked extension](INSTALLATION.md) and choose a profile. Stable is the default. Manager exclusions remain in your manager and must be re-entered as paused hosts if needed. No browsing data is imported.

## From 5.x or 6.x

Disable all legacy copies and install the extension or one current userscript manually. The numbering and userscript identity changed when the 1.x line began. The first active installation in a document wins, including older scripts with the legacy marker.

## Diagnostics and behavior

- `modules.canvas` covers HTML exports. Check `modules.offscreen` and `modules.canvasReadback` separately.
- The cosmetic function-source wrapper and its `nativeSources` status were removed. The browser's own `Function.prototype.toString` stays in place.
- The existing `__browser_privacy_core_seed_v1` entry remains usable. A page that never requests a mask can now finish without creating it.
- Reload pages after changing profile, installation method or host rules. Removing a script does not undo changes already made to a live document.

## For contributors

Source now lives in TypeScript under `src/`. Install the pinned development tools with `npm ci --ignore-scripts` on Node.js 22.18 or later. Run `npm run build` and `npm run check`. The old source modules and hand-written concatenator are retired.
