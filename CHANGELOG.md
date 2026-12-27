# Changelog

## [Unreleased]

### 2.0.0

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

[Unreleased]: https://github.com/NeonTideX/BROWSER-PRIVACY-CORE/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/NeonTideX/BROWSER-PRIVACY-CORE/releases/tag/v1.0.0
