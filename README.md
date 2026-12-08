# Inkget source repository

This separate local repository contains source adapters, shared helpers, and `assets/catalogue/indexes/public/sources.ts`, the catalogue of public source links. `sources.json` is the index Inkget reads; the TypeScript catalogue is not the install URL.

## Add the sources to Inkget

The repository page is https://github.com/Compromisee/Inkget-sources. To install remotely, use the actual raw HTTPS URL of its `sources.json` after verifying the index and its files are hosted together; the GitHub page itself is not an index URL.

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

If a module changes, update its SHA-256 in `sources.json` before refreshing the repository in Inkget. The index also marks sources concealed until the reveal gesture and includes the optional extension hook.

MIT licensed; see `LICENSE`.

Release 0.9.2: see [changelog](CHANGELOG.md) and [maintenance documentation](doc/MAINTENANCE.md). The manifest format remains version 1.

Bulk scanning is advertised by individual adapters. Update the desktop app and refresh the hidden repository together to use repository-provided bulk URL parsing. Collection scans use bounded parallel requests and preserve stable ordering; upstream errors still report incomplete results.

## Verification and experimental support

Repository entries can advertise Cloudflare with `cloudflare: true`; the flag is based on observed response headers, not a guarantee that a challenge will occur. Checks are completed by the user in Inkget's separate verification window.

ManhwaRead is listed as experimental and hidden: its site challenged automated requests during development. Its catalogue and chapter-list selectors have only fixture coverage, and its scripted reader is not yet supported. Complete verification may still not make the adapter usable.

The nhentai adapter uses only `https://nhentai.net`. Older saved references from a different catalogue are not silently redirected to the same numeric ID; reopen the intended gallery from its nhentai.net URL. Search, gallery and image access can require site verification, and live access was blocked during this update.

Tag searches use the site's tag index and check additional selected tags against gallery details. Large scans can take time; this path is covered by fixtures but has not been verified live on the primary domain.

### nhentai.net access

The adapter detects the site's date-of-birth prompt and asks the user to complete it in Inkget's source verification window. It does not enter or store a date of birth. Searches default to all languages unless a language is requested. This remains dependent on the site's live access checks and markup; the age-gate handling is fixture-tested but the complete desktop flow has not been verified live.

HentaiFox uses a bundled tag-directory snapshot to avoid downloading the whole directory before every cold search. Single-tag browsing and unfiltered text searches use index cards without opening each gallery; additional tags or an explicit language on those searches still require gallery checks to preserve AND filtering. The snapshot can lag newly added tags, so unlisted simple tag names are attempted against the site's index. Results default to all languages.

nhentai.net uses its public v2 API for discovery, search and gallery page manifests. Search combines selected tags with AND. The tag picker currently offers the first API tag-directory page only; additional tags can be entered as native search terms such as `tag:"name"`. API access, media hosts and Cloudflare remain dependent on the site's availability. No alternate catalogue is used.
