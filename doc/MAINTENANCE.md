# Source repository maintenance

The app installs `sources.json` or `hidden-sources.json` from trusted local files or HTTPS indexes; publish the manifest and all referenced modules together. The current local release version is `0.9.3`; manifest `version: 1` is the format version and must not be changed to the release number. Modules execute with application permissions. Hashes detect changed files but do not authenticate a publisher.

After edits run `node scripts/update-hashes.cjs sources.json` and/or `node scripts/update-hashes.cjs hidden-sources.json`; run `node scripts/comic-scan-check.cjs` and `node scripts/eightmuses-collection-check.cjs`, `node scripts/source-pages-bounded-check.cjs`, `node scripts/hentaifox-check.cjs`, `node scripts/hentaienvy-check.cjs`, `node scripts/nhentai-api-check.cjs`, and other adapter-specific checks. Test real sites only where access is permitted. Publish, then refresh or reinstall the repository in Inkget. Local edits are not a published release.

Tag snapshots may be incomplete or stale (SexKomix2's snapshot came from its homepage). Check taxonomy and pagination before updating them. Bulk scan must preserve query AND all requested tags and categories, expose partial failures, and never silently skip collection results. See `../CONTRIBUTING.md` for the adapter interface.


Documentation index: [angent.md](../angent.md).

## CI and publishing

Run `npm ci && npm test` using Node 20.19+ (CI uses Node 22); the offline fixture suite checks both manifests and their hashes. After changing the repository version, update `package.json`, `package-lock.json`, and both `releaseVersion` fields while retaining manifest format version 1. The `main` Pages workflow stages `index.html`, both manifests, `assets/`, and `sources/`; hidden files deployed to Pages are publicly accessible. Configure Pages to use GitHub Actions. CI fixtures do not prove upstream sites or desktop integration work.
