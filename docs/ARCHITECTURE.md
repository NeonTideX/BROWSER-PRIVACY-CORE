# Architecture

## Build and distribution

The two [entry points](../src/entries/) import a frozen [profile](../src/profiles.ts) and the [shared installer](../src/runtime.ts). Hardened supplies additional installers explicitly. Stable omits the offline audio, relay, device filtering, battery, Client Hints and readback installers. Shared WebGL code chooses its extension policy at runtime.

[The build](../scripts/build.mjs) follows TypeScript imports with esbuild and emits readable self-contained IIFEs. Each userscript adds a metadata block to the exact page bundle used by the extension. The version comes from `package.json`. The build validates script syntax, orders ZIP entries, fixes ZIP timestamps, and hashes every distributable except the checksum list itself. Binary icons and the ZIP are checked byte for byte.

## Extension control flow

The Manifest V3 extension has a service worker, a popup and one persistent [registered content script](https://developer.chrome.com/docs/extensions/reference/api/scripting). The worker registers the selected bundle in the main world at document start. The browser matches each frame independently. Origin fallback also requests eligible related frames. Page startup does not wait for a settings message or storage lookup by the worker.

The popup reads the current tab's hostname and sends only a profile or an exact-host change to the worker. The worker accepts messages from its packaged popup, validates changes, serializes concurrent edits and updates the existing registration in place. If saving the change fails it tries to restore the previous registration. Startup, extension updates and reopening the popup reconcile registration with saved settings. Changes apply to new documents. The extension never reloads a tab without the user pressing **Reload tab**.

Only the chosen profile and sorted exclusion list are written to `chrome.storage.local`. Host patterns cover both HTTP and HTTPS and all ports for the specified hostname. See [Chrome match patterns](https://developer.chrome.com/docs/extensions/develop/concepts/match-patterns). No extension messaging bridge or extension storage API is exposed by the page bundle.

## Installation and rollback

Each accessible window has a separate patcher and frozen diagnostic status. A symbol on the window guards against overlapping extensions and userscripts. The legacy alias prevents older installations from stacking. Navigation can reuse the WindowProxy, so checking window identity alone would skip fresh documents.

Each installer runs in a transaction. The undo journal records property descriptors and cleanup actions for observers or listeners. Nested transactions share it, and an unsuccessful transaction unwinds only its own changes in reverse order. Rollback continues after individual cleanup failures. Successful outer transactions release the journal. Native function proxies preserve call targets, and the core leaves global function reflection unchanged.

The frame module observes inserted subtrees, intercepted iframe getters and captured load events. It skips mutation batches when the window has no child frames and deduplicates candidates before visiting them. Cross-origin documents require independent injection by the browser or manager.

## Masking and media

A runtime requests a random mask seed on first use. A 128-bit storage value and the document origin select a 32-bit mask. Known origins share a fallback within one runtime if storage is denied. Opaque origins have separate local caches. Neither the storage value nor the mask is a secret.

Canvas export takes a temporary snapshot without selecting the source context. It writes the copy only when selected opaque RGB bits change. One candidate per absolute linear block of 3,072 pixels in Stable or 128 in Hardened makes repeated masking idempotent. Full-width reads use one contiguous range. Clipped reads intersect each row with the source coordinates. Each affected channel changes by at most one. Native errors and callback validation remain on the native export path.

HTML canvas exports, OffscreenCanvas exports and direct 2D readback have separate installation results. Numeric readback and WebGL arguments avoid conversion wrappers. Other inputs defer conversion until native validation. Hardened applies a relay policy to construction and reconfiguration. It processes an offline audio buffer once across the completion event and the rendering promise, leaving silence intact. See [coverage limits](THREAT-MODEL.md).
