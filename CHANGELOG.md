# Changelog

## 0.9.3 (unpublished)

- Fix MangaBat covers served from its observed `storage.waitst.com` image host and fall back to valid `src` when lazy-image attributes are placeholders.

- Added MangaBat as a hidden provider, authored in TypeScript and compiled to CommonJS for Electron; supports search and combined multi-genre AND filtering.





- Added standalone offline fixture CI, manifest-integrity checks and a Pages workflow for the website and installable source indexes.

- Source pagination and tag lookup fixes; bounded partial scans and request sharing.

## 0.9.2 (unpublished)

- Restrict the nhentai adapter, links, bulk parsing, tag cache and manifest to nhentai.net only. Live access remains blocked by site verification.

- Fix E-Hentai cursor pagination, incomplete tag vocabularies, namespaced filters, and missing reader pages. Detect content-warning pages and ask the user to review them rather than presenting them as gallery details.

- Search tag indexes with paginated results and AND-check additional tags instead of treating tags as title words.

- Keep gallery links on their original domain, preserve verification cookies, and validate large galleries for completeness; primary-domain image loading remains unverified.

- Mark sources observed using Cloudflare for the optional browser-check hint.
- Add an experimental hidden ManhwaRead adapter; live verification and its scripted reader remain unsupported.

- Accept canonical and bare-domain Hentai.name gallery links, including HTTP links upgraded to HTTPS; source access may still be blocked by the upstream site.

- Advertise bulk scan capabilities from adapters and move supported URL parsing into the source repository.
- Reuse recent collection pages and traverse independent collection folders with bounded concurrency.


## 0.9.1 — Unreleased

- Publish site-derived tag vocabularies and filtered searches for MyHotComix, SVS Comics, Multporn and SexKomix2, with bounded detail requests and AND matching.
- Fix HentaiFox image CDN handling and retain all nhentai gallery tags for filtered review.
- Add collection review support for 8muses and a SexKomix2 provider.
- Add scan and collection regression checks. Site vocabularies are snapshots and may be incomplete or stale.
- The Blank is not included: its site returned HTTP 403 and a compatible public reader was not verified.

Repository manifest `version: 1` identifies the index format, not this release. `releaseVersion` records the repository release and does not change the manifest protocol.


Documentation index: [angent.md](angent.md).
