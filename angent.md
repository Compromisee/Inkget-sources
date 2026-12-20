# Documentation index and agent navigation

Current local app/source release: **0.9.3, unpublished**. The two projects are separately maintained; the companion links below work when both sibling directories are present in this workspace, and may not work in a standalone published copy. Manifest format version remains 1. This index describes documentation, not a guarantee of live source or platform support.

## This repository

| Document | Purpose |
| --- | --- |
| [AGENT.md](AGENT.md) | Source repository agent handoff and safeguards. |
| [CHANGELOG.md](CHANGELOG.md) | Source repository release notes and historical changes. |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Adapter contract, repository manifests, hashes, user-action flow and testing. |
| [README.md](README.md) | Installation, trust, adapter status and provider-specific limitations. |
| [angent.md](angent.md) | Source documentation inventory and navigation hub. |
| [doc/MAINTENANCE.md](doc/MAINTENANCE.md) | Versioning, integrity checks, snapshot maintenance and regression tests. |

## Companion repository (workspace links)

| Document | Purpose |
| --- | --- |
| [.github/pull_request_template.md](../inkget/.github/pull_request_template.md) | Checklist for proposed changes, tests and review. |
| [AGENT.md](../inkget/AGENT.md) | Short agent handoff and links to the index and port plan. |
| [AGENT_GUIDE.md](../inkget/AGENT_GUIDE.md) | Current architecture, bridge calls, lifecycle, tests and operational cautions. |
| [CHANGELOG.md](../inkget/CHANGELOG.md) | Historical release notes and current unpublished changes. |
| [PACKAGING.md](../inkget/PACKAGING.md) | Build targets, dependencies, runtime expectations and release checklist. |
| [PERFORMANCE-AUDIT.md](../inkget/PERFORMANCE-AUDIT.md) | Reliability and performance changes, verification history and remaining measurement work. |
| [README.md](../inkget/README.md) | Overview, setup and user workflows. |
| [ROADMAP.md](../inkget/ROADMAP.md) | Proposed future improvements, not release commitments. |
| [angent.md](../inkget/angent.md) | This documentation inventory and navigation hub. |
| [doc/AGENT_GUIDE.md](../inkget/doc/AGENT_GUIDE.md) | Nested copy of the agent architecture and testing guide. |
| [doc/APPEARANCE.md](../inkget/doc/APPEARANCE.md) | Background tint, native Acrylic and reader/panel appearance. |
| [doc/FILTERING.md](../inkget/doc/FILTERING.md) | Tag discovery, AND searches, paging and bulk-review behavior. |
| [doc/OPDS.md](../inkget/doc/OPDS.md) | Local and online OPDS sharing, security and limitations. |
| [doc/SHORTCUTS.md](../inkget/doc/SHORTCUTS.md) | Keyboard shortcuts, hidden-session L and reader controls. |
| [purefeatures.md](../inkget/purefeatures.md) | Current app capabilities and explicitly noted limitations. |
| [scripts/README.md](../inkget/scripts/README.md) | Automated and desktop test commands and scope. |

## Working rules

Read the relevant guide before changing code. Preserve user data and hidden-mode protections, keep provider-specific behavior in the source project, run appropriate offline and platform tests, and distinguish local work from a published release. Electron is the sole desktop runtime; preserve user data and unrelated workspace changes.
