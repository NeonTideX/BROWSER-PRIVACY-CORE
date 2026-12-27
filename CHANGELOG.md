# Changelog

## [Unreleased]

## [2.1.0] - 2026-12-27

### In-place correction

- Preserve Hardened WebRTC and offline audio hooks when a secondary constructor reference is locked. Report partial coverage and keep rollback for required method failures.
- Restore WebGL debug interface detection and audio completion handling. Isolate frame access errors and fall back to the document location when the global origin getter fails.
- Stage browser registrations so the default and override match sets change together. Refresh the existing tag and distribution files under the same version.

### Extension

- Pin Stable or Hardened to individual hosts, pause a host or follow the global default. Search and edit rules from the popup. Existing 2.0 pauses migrate locally.
- Compile rules into at most two non-overlapping document-start registrations. Serialize edits and restore previous settings after failed registration or storage operations.

### Core and tooling

- Process export snapshots in tiles of at most 262,144 pixels. Replace RGB bits with one packed operation while preserving the original coordinate mask.
- Isolate WebGL versions, hardware getters and direct readback interfaces. Add bounded diagnostic reasons and use document-aware frame installation.
- Build a reproducible Chromium ZIP and a separate source ZIP from committed paths. Provide a release-specific checksum file for all five other attachments.

### Previously available on main as 2.0.0

- Add a Chromium Manifest V3 extension with a global Stable or Hardened profile, exact-host pauses, a local settings popup and a reproducible installation ZIP.
- Replace manual JavaScript source concatenation with strict TypeScript and esbuild. The extension and existing userscript update URLs deliver the same page code. Stable omits Hardened-only installers.
- Defer origin storage until masking, skip unchanged canvas writes and avoid wrapper allocations for numeric readback and GPU parameters.
- Separate HTML canvas, offscreen export and readback installation. Include frame observers and listeners in transaction rollback. Leave global function reflection untouched.
- Check the packaged extension against the unpacked tree, hash all outputs and add a local Chromium extension smoke check.

### Earlier work on main

- Process full-width canvas reads in one pass over the intersecting blocks, preserving the existing mask bytes and crop alignment.
- Share canvas export and navigator result handling, reduce temporary allocations in API wrappers, and release descriptor rollback records after installation.
- Reuse assembled source across both builds and reuse the verified artifact list during release packaging.

## [1.0.0] - 2026-10-26

### Version line

- Introduce the V1 release line, intentionally resetting numbering from 6.0.0 to 1.0.0.
- Give both userscripts V1 names and a new namespace. Existing 6.x users must reinstall manually.
- Use a version-independent diagnostic marker with a legacy guard to prevent mixed-version stacking.

### Performance and reliability

- Replace per-pixel hashing with sparse deterministic block selection while retaining crop alignment, idempotence, alpha preservation, and bounded RGB changes.
- Add per-module patch transactions, reverse-order descriptor rollback, and explicit failures for locked required APIs.
- Separate frame installation, deduplicate mutation batches, and share origin fallback seeds across frames installed by one runtime.
- Retain native audio buffer readers and return Client Hints objects in the target realm.
- Add masking benchmarks and regression coverage for sparse masks, locked APIs, fallback frame seeds, and legacy compatibility.
- Include support and community-conduct documents in complete release source packages.

- Run hosted browser checks in a matching preinstalled Playwright container.

[Unreleased]: https://github.com/NeonTideX/BROWSER-PRIVACY-CORE/compare/v2.1.0...HEAD
[2.1.0]: https://github.com/NeonTideX/BROWSER-PRIVACY-CORE/releases/tag/v2.1.0
[1.0.0]: https://github.com/NeonTideX/BROWSER-PRIVACY-CORE/releases/tag/v1.0.0
