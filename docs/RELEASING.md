# Publishing and releases

## Prepare artifacts

1. Set the same version in `package.json` and `package-lock.json`. Use a numeric three-part version compatible with the extension manifest. Update the changelog.
2. Use Node.js 22.18+ and run `npm ci --ignore-scripts`, `npm run build` and `npm run check`. Review the generated manifest, permissions and userscript metadata.
3. Run `npm run test:extension` with Chromium and `npm run test:browser` with the target engines. Follow the [manual checklist](TESTING.md) and record actual results in [VALIDATION.md](VALIDATION.md).
4. Run `npm run release` in a clean checkout. It verifies tracked output and prepares `release/vVERSION/` with the extension folder and ZIP, both userscripts, checksums, license, README, changelog and complete source tree. Rebuilds require the TypeScript config and lockfile included in that tree.
5. Commit source and `dist/` together. The raw links on `main` become live when pushed. Review CI before tagging.

## Distribution

A version tag matching `v` plus the package version triggers the preparation workflow. It checks the version, exercises the extension and Chromium userscript paths, and uploads an Actions artifact for review. Publishing a GitHub Release is a separate step. Attach the ZIP, userscripts, checksums and corresponding source with license and build instructions.

The extension ZIP has `manifest.json` at its root. Extract it before loading. Unpacked installations require manual updates. Userscript managers control their own update checks against the raw files on `main`. Forks should adjust `repository` in [build.mjs](../scripts/build.mjs) and update documentation links before distribution.

## Build dependencies

TypeScript and Chrome declarations check source. esbuild bundles the entry points. fflate packages the extension with fixed timestamps and ordered entries. Playwright runs browser checks. All are development dependencies. Keep exact versions in the lockfile and match the Playwright container in both workflows. Review dependency and workflow updates before publishing.
