# Inkget source repository

This separate local repository contains source adapters, shared helpers, and `assets/catalogue/indexes/public/sources.ts`, the catalogue of public source links. `sources.json` is the index Inkget reads; the TypeScript catalogue is not the install URL.

## Add the sources to Inkget

This workspace copy has not been verified as published. To install remotely after publication, use the actual raw HTTPS URL of the index only after verifying the index and its files are hosted together; a repository web page is not an index URL.

For the copy in this workspace:

1. In Inkget, open **Sources → repositories**.
2. Choose **local file** and select `/home/user/inkget-sources/sources.json`. If you moved the repository, select `sources.json` in its new location instead.
3. The sources appear without restarting. Only add the repository if you trust its code.

The equivalent URL for this workspace is `file:///home/user/inkget-sources/sources.json`. That path only works where this copy exists; a different computer will have a different path.

If you publish the repository, host `sources.json` and the `sources/` directory together, then enter the actual **HTTPS URL of the raw `sources.json` file** in Inkget. Do not use a repository web page or the `sources.ts` file as the index URL.

Update and remove repositories in the same panel. Finish or cancel their queued downloads first. Removing a repository also removes its sources' bookmarks; downloaded files are kept.

## Make your own source or repository

See [CONTRIBUTING.md](CONTRIBUTING.md) for the adapter contract, index format, hashing, testing and publishing instructions.

## Trust and maintenance

Repository modules run with Inkget's application permissions. SHA-256 hashes detect corruption, not a malicious author. Only add repositories you trust.

If a module changes, update its SHA-256 in `sources.json` before refreshing the repository in Inkget. The hidden index marks sources concealed unless the alternate PIN is used at startup and includes optional extension hooks.

MIT licensed; see `LICENSE`.

Release 0.9.3: see [changelog](CHANGELOG.md) and [maintenance documentation](doc/MAINTENANCE.md). The manifest format remains version 1.

Bulk scanning is advertised by individual adapters. Update the desktop app and refresh the hidden repository together to use repository-provided bulk URL parsing. Collection scans use bounded parallel requests and preserve stable ordering; upstream errors still report incomplete results.

## Verification and experimental support

Repository entries can advertise Cloudflare with `cloudflare: true`; the flag is based on observed response headers, not a guarantee that a challenge will occur. Checks are completed by the user in Inkget's separate verification window.

ManhwaRead is listed as experimental and hidden: its site challenged automated requests during development. Its catalogue and chapter-list selectors have only fixture coverage, and its scripted reader is not yet supported. Complete verification may still not make the adapter usable.

### nhentai.net access

The adapter uses only `https://nhentai.net` and its public v2 API for discovery, text and multi-tag searches, metadata, and ordered page manifests. It does not silently reinterpret old numeric-only references from another catalogue. In a live check, discovery returned 24 results, two tagged pages contained 48 unique results, two sampled galleries matched both selected tags, and one gallery had 41 of 41 page paths. The complete desktop verification/reader flow remains untested, and later access or rate limits may differ. The tag picker currently exposes only the first API directory page; native text queries such as `tag:"name"` can request other tags. The adapter defaults to all languages when none is supplied, but the app may pass its language setting.

A site age prompt is completed by the user in the app's verification window, never automatically. Cloudflare, cookies and other site access checks can still block requests. No alternate catalogue is used.

HentaiFox uses a bundled tag-directory snapshot to avoid downloading the whole directory before every cold search. Single-tag browsing and unfiltered text searches use index cards without opening each gallery; additional tags or an explicit language on those searches still require gallery checks to preserve AND filtering. The snapshot can lag newly added tags, so unlisted simple tag names are attempted against the site's index. The adapter defaults to all languages when none is supplied; the app may pass its own language setting.

For HentaiFox multi-tag searches, the least-common selected tag is used as the index and each candidate is checked against the remaining tags. Results are returned one upstream page at a time rather than waiting for a full batch; sparse combinations can show few or no matches on a page while more pages remain. Counts are a snapshot and are only used to choose the starting index.


Documentation index: [angent.md](angent.md).

## CI and Pages deployment

`npm ci && npm test` runs deterministic provider fixtures and validates both manifests against their declared file hashes and local release version. `.github/workflows/ci.yml` runs them on pushes and pull requests. The Pages workflow deploys the site, both indexes, and declared source files on pushes to `main` or manual runs. Configure **Settings → Pages → Source → GitHub Actions** and allow the `github-pages` environment. The deployed `hidden-sources.json` and source files are publicly downloadable: “hidden” controls app visibility, not web access or confidentiality. After deployment, use the site's copy button or the deployed index URL; refresh or reinstall in Inkget after updates. Actions and Pages have not yet been verified on GitHub.


### MangaBat (hidden)

MangaBat is listed in `hidden-sources.json`; install or refresh that trusted repository and use the alternate PIN session to reveal it. Its adapter is authored in `typescript/mangabats.ts` and compiled to `sources/mangabats.js` for Electron's existing source loader. Text search, genre discovery, combined text and multi-tag AND filtering, series/chapter lookup and chapter page manifests were live-smoke-tested. Tag-filtered searches check each candidate’s series page, so they can be slower and sparse pages may still have more results. Some covers are served from `storage.waitst.com`; both that host and MangaBat’s `2xstorage.com` CDN are accepted. The genre directory can change. A source's availability may change and site checks must be completed by the user.

Run `npm run build:sources` after editing the TypeScript file, then `node scripts/update-hashes.cjs hidden-sources.json` and `npm test`. Only the generated JavaScript file and manifest need to be hosted for the app.
