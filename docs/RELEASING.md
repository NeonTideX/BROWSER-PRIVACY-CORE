# Publishing and releases

## Prepare one version

1. Set a numeric three-part version in `package.json` and both root version fields in `package-lock.json`. Update the README, changelog and `docs/releases/vVERSION.md`. The repository URL in `package.json` controls the userscript update links.
2. On Node.js 22.18+ run `npm ci --ignore-scripts`, `npm run build` and `npm run check`. Review both user scripts and the unpacked extension, including permissions and host rules. Follow [testing](TESTING.md) and record actual results in [validation](VALIDATION.md).
3. Commit source and `dist/` together. Pushing `main` immediately updates the scripts served by the userscript metadata URLs. Verify the branch commit and CI before tagging.
4. From the clean committed checkout run `npm run release`. The packager reads the committed Git tree, checks each generated file, rebuilds a source ZIP with sorted paths and fixed timestamps, then verifies each attachment in `release/vVERSION/`. A source ZIP can rebuild the distributions without Git. Preparing another tagged source archive requires a Git checkout.
5. Create an annotated tag matching the package version and push it without moving any existing tags. Compare the peeled remote tag with the exact release commit. The tag workflow verifies the package, checksums and browser paths and uploads an Actions artifact. It does not publish on its own.

## GitHub Release

Use `docs/releases/vVERSION.md` as release notes. Upload the following six files to a draft on the verified tag.

| File | Purpose |
| --- | --- |
| `BROWSER-PRIVACY-CORE.chromium.zip` | Unpacked extension with the manifest at its root |
| `BROWSER-PRIVACY-CORE.stable.user.js` | Stable userscript |
| `BROWSER-PRIVACY-CORE.hardened.user.js` | Hardened userscript |
| `BROWSER-PRIVACY-CORE-VERSION-source.zip` | Complete committed source, docs, license and builds |
| `LICENSE` | GPL license text |
| `SHA256SUMS` | SHA-256 digests of the five files above |

Verify the draft assets against the local outputs before publishing. Confirm the latest release, commit, asset names and hashes after publication. The release checksum list covers downloadable attachments. The separate `dist/SHA256SUMS` covers the working distribution, including unpacked files.

## Dependencies

TypeScript and Chrome declarations check source, esbuild bundles the entry points, fflate packages reproducible archives and Playwright exercises browser paths. All are development dependencies. Keep exact versions in the lockfile and match the Playwright container in both workflows.
