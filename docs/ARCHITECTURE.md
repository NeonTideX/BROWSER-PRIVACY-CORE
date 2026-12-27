# Architecture

## Build and distribution

The two [entry points](../src/entries/) import a frozen [profile](../src/profiles.ts) and the [shared installer](../src/runtime.ts). Hardened supplies additional installers explicitly. Stable omits the offline audio, relay, device filtering, battery, Client Hints and readback installers. Shared WebGL code chooses its extension policy at runtime.

[The build](../scripts/build.mjs) follows TypeScript imports with esbuild and emits readable self-contained IIFEs. Each userscript adds a metadata block to the exact page bundle used by the extension. The version comes from `package.json`. The build validates script syntax, orders ZIP entries, fixes ZIP timestamps, and hashes every distributable except the checksum list itself. Binary icons and the ZIP are checked byte for byte.

## Extension control flow

[Settings](../src/extension/settings.ts) keep the global profile and explicit hostname rules. Each rule selects Stable, Hardened or Pause. The controller reads the old 2.0 exclusion list as pauses, validates new commands and writes normalized rules to `chrome.storage.local` on edits. A pin that currently matches the global profile remains stored.

[Registration](../src/extension/registration.ts) generates at most two persistent [content scripts](https://developer.chrome.com/docs/extensions/reference/api/scripting). One is the default with pauses and opposite-profile hosts excluded. The other targets just the opposite-profile hosts. Both request main-world execution at document start with independent frame matching and origin fallback. Page execution does not wait for the service worker or consume the host list.

The popup queries the active tab and sends individual changes to the worker. The [controller](../src/extension/controller.ts) serializes edits, compares the desired plan with the browser's actual registrations and avoids redundant writes. New registrations are staged with all their matches excluded. One update switches the effective match sets together before redundant registrations are removed. A navigation already in progress may retain its previous policy. If a browser or storage operation fails, the worker attempts to reconcile the old plan and reports a failure. Startup, extension updates and reopening the popup also reconcile saved settings.

See [Chrome match patterns](https://developer.chrome.com/docs/extensions/develop/concepts/match-patterns) for exact host behavior. These rules cover both HTTP and HTTPS across ports. No extension messaging bridge or extension storage API is exposed by the page bundle.

## Installation and rollback

Each accessible window has a separate patcher and frozen diagnostic status. A symbol on the window guards against overlapping extensions and userscripts. The legacy alias prevents older installations from stacking. Navigation can reuse the WindowProxy, so checking window identity alone would skip fresh documents.

Each installer runs in a transaction. The undo journal records property descriptors and cleanup actions for observers or listeners. Nested transactions share it, and an unsuccessful transaction unwinds only its own changes in reverse order. Rollback continues after individual cleanup failures. Successful outer transactions release the journal. Native function proxies preserve call targets, and the core leaves global function reflection unchanged.

WebRTC and offline audio require their main constructor and method. If only a secondary global alias or prototype constructor reference is locked, the transaction commits the working hooks and reports `partial` with reason `constructor-locked`. The inaccessible reference may retain native behavior. A later required failure still rolls back every reversible change in the module.

The [installation plan](../src/core/plan.ts) captures native canvas readers before direct readback hooks and installs frame monitoring last. It isolates CPU and memory reporting, WebGL versions and 2D context types. Frozen reasons distinguish policy-disabled, missing, failed and incompletely rolled back modules without capturing exception text or URLs.

The frame module handles intercepted iframe getters and captured load events. A mutation observer checks direct child windows on frame count changes and removals, avoiding selector scans over inserted DOM subtrees. A WeakSet tracks accessible documents for the lifetime of the runtime. Cross-origin documents require independent injection by the browser or manager.

## Masking and media

A runtime requests a random mask seed on first use. A 128-bit storage value and the document origin select a 32-bit mask. Known origins share a fallback within one runtime if storage is denied. Opaque origins have separate local caches. Neither the storage value nor the mask is a secret.

Canvas export takes a temporary snapshot without selecting the source context. It reads at most 262,144 pixels at a time, usually in full-width strips, and writes back only changed tiles. The copy still requires a full-size canvas. One candidate per absolute linear block of 3,072 pixels in Stable or 128 in Hardened makes repeated masking idempotent. Full-width reads use one contiguous range. Clipped reads intersect each row with the source coordinates. An explicitly little-endian DataView reads and writes RGBA words with a single RGB bit mask. Each affected channel changes by at most one. Native errors and callback validation remain on the native export path.

HTML canvas exports, OffscreenCanvas exports and direct 2D readback have separate installation results. Numeric readback and WebGL arguments avoid conversion wrappers. Other inputs defer conversion until native validation. Hardened applies a relay policy to construction and reconfiguration. It processes an offline audio buffer once across the completion event and the rendering promise, leaving silence intact. See [coverage limits](THREAT-MODEL.md).
