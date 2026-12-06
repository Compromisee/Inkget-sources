# Source repository maintenance

The app installs `sources.json` or `hidden-sources.json` from trusted local files or HTTPS indexes; publish the manifest and all referenced modules together. The release version is `0.9.1`; manifest `version: 1` is the format version and must not be changed to the release number. Modules execute with application permissions. Hashes detect changed files but do not authenticate a publisher.

After edits run `node scripts/update-hashes.cjs sources.json` and/or `node scripts/update-hashes.cjs hidden-sources.json`; run `node scripts/comic-scan-check.cjs` and `node scripts/eightmuses-collection-check.cjs`, plus adapter-specific checks. Test real sites only where access is permitted. Publish, then refresh or reinstall the repository in Inkget. Local edits are not a published release.

Tag snapshots may be incomplete or stale (SexKomix2's snapshot came from its homepage). Check taxonomy and pagination before updating them. Bulk scan must preserve query AND all requested tags and categories, expose partial failures, and never silently skip collection results. See `../CONTRIBUTING.md` for the adapter interface.
