# Contributing to GodMode Marketplace

## Two catalogs (one seller path)

| Catalog | Path | Who lists here |
|---------|------|----------------|
| **Official** | `catalog/official/index.json` | ReBotics / GodMode only (curated platform shelf) |
| **Community** | `catalog/community/index.json` | **User sellers** (the only public seller path) |

`catalog/index.json` is a **legacy alias** of Official for older GodMode installs. Do not add Community entries there.
`catalog/unofficial/index.json` is a **legacy alias** of Community for older GodMode installs that still fetch `MARKETPLACE_UNOFFICIAL_URL`. Keep it in sync with `catalog/community/index.json`.

Public sellers submit to **Community**. Do not open PRs that add third-party plugins to Official.

## PR checklist (Community sellers)

- [ ] Entry added to `catalog/community/index.json` with unique `id` (mirror the same ids in `catalog/unofficial/index.json`)
- [ ] Plugin source is a **public** GitHub repo with a valid `godmode.plugin.json`
- [ ] Plugin `pluginRef` is an **immutable tag or commit SHA** (not `main` / `master` / `HEAD`)
- [ ] Plugin entry links a **green** reusable verify run via `ciRunUrl` for that same ref
- [ ] Optional: `pluginDigest` (full commit SHA) and `artifactSha256` from verify outputs
- [ ] No secrets, API keys, or operator-specific content
- [ ] Title and description are clear for OSS users
- [ ] Tags help browse/filter
- [ ] Title, description, id, and tags pass **policy CI** (no prohibited categories)

## Policy CI (prohibited listings)

Every Community catalog PR runs **`marketplace-policy-check`** (alongside schema validate and plugin pin gates). The check scans each Community entry `id`, `title`, `description`, and `tags` against a deterministic blocklist aligned with GodMode Marketplace ToS prohibited categories, including:

- Gambling and games of chance
- Adult sexual content and services
- Weapons, explosives, and illegal goods
- Malware, fraud, and credential theft

Obvious matches fail the PR. The job writes an audit summary with `policyCheckVersion` and the Actions run URL.

An optional LLM policy gate is stubbed behind `POLICY_LLM_ENABLED=1` for a future provider. Leave it off until a model and secret are configured; enabling it without a provider fails closed.

Policy CI applies to **plugin**, **clone**, and **live** (`deliveryMode: live`) Community entries. It does not replace plugin verify (`ciRunUrl`) or buyer Bridge install pins.

## PR checklist (Official / ReBotics only)

- [ ] Entry added to `catalog/official/index.json` (and mirrored in legacy `catalog/index.json`)
- [ ] Local `manifest.json` id, kind, and version match the catalog entry
- [ ] Clone entry has a version-1 `kind: "bundle"` `bundle.json` at `bundlePath`
- [ ] Plugin pin + optional `ciRunUrl` / digest as for Community plugins
- [ ] Author is ReBotics AI (Official) or the publisher GitHub login (Community)

## Seller intake (plugin verify)

**Community** (and Official) **plugin** listings must pass verification-time isolation
on GitHub Actions before merge:

1. Add the reusable workflow caller to the plugin repo (copy
   [`examples/seller-plugin-verify.yml`](examples/seller-plugin-verify.yml) to
   `.github/workflows/plugin-verify.yml`).
2. Pin `uses:` to a Marketplace commit/tag and set `godmode_ref` to the GodMode
   core release you tested against.
3. Cut a release tag (or push the commit you will list) and confirm the verify
   job is green.
4. Open a Marketplace PR against **`catalog/community/index.json`** with
   `pluginRef` set to that tag or commit SHA, `ciRunUrl` pointing at the green
   Actions run, and optional `pluginDigest` / `artifactSha256`.

Reusable workflow:
`ReBoticsAI/GodMode-Marketplace/.github/workflows/reusable-plugin-verify.yml`

`godmode_ref` is required. Pin it to the GodMode core release you tested against.

## AI Elements and capability contract

Plugin intake runs `scripts/verify-plugin-intake.mjs` after the plugin's own validate step:

- Web bundles must import `@godmode/web-host` and must not import `@/components/ui`.
- Web bundles must externalize React, React DOM, and the JSX runtime. Bundling React fails.
- Legacy `rounded-md border border-border` rows and `shadow-sm` card shells warn while existing listings migrate.
- Every `objectTypes` definition must appear in `capabilities.records.names`.
- Bridge plugins must declare at least one `capabilities.tools.names` or `capabilities.records.names` entry.

Intake CI does **not** replace buyer Bridge install pins or runtime capability
grants in GodMode core. Those remain separate trust layers.

## Catalog entry fields

| Field | Required | Description |
|-------|----------|-------------|
| `id` | yes | Stable slug (kebab-case) |
| `kind` | yes | `bundle`, `plugin`, or a clone pack kind (`skill`, `agent`, `page`, â€¦) |
| `installType` | yes | `clone` (portable bundle) or `plugin` (GitHub repo) |
| `deliveryMode` | no | `clone` (default) or `live`. Live = buyer gets a Shared grant on the seller host, not a copy. Community Live Share only. |
| `title` | yes | Display name |
| `description` | yes | Short summary |
| `version` | yes | Semver |
| `author` | yes | **GitHub login** of the publisher (Community). Official curated entries use `ReBotics AI`. Do not use a display name with spaces. |
| `tags` | no | String array |
| `bundlePath` | clone | Path to `bundle.json` relative to repo root (Official packs) or seller repo root (Community remote packs / live) |
| `pluginRepo` | plugin; Community clone/live | Public `https://github.com/owner/repo` URL |
| `pluginRef` | plugin; Community clone/live | Immutable tag or commit SHA (floating `main` rejected) |
| `pluginDigest` | no | Expected commit SHA after checkout (buyer pin check) |
| `ciRunUrl` | plugin (new) | Green Actions run URL for this `pluginRef` |
| `artifactSha256` | no | Aggregate SHA-256 of verified build artifacts |

## Install types

- **clone** (`deliveryMode` omitted or `clone`): GodMode resolves and fetches `bundlePath`, then passes the version-1 portable bundle to its importer. Official packs may live in this repo; Community packs pin a seller GitHub repo via `pluginRepo` + `pluginRef`.
- **clone** + **`deliveryMode: live`**: Same pin (`pluginRepo`, `pluginRef`, `bundlePath`). After merge, the seller **binds** a live workspace resource whose export must match the pinned bundle hash. Buyers get a Shared grant on the seller host, not a copy. Material updates require a new catalog PR, merge, and re-bind.
- **plugin**: GodMode clones the pinned `pluginRef`, builds a missing Bridge entry, validates and loads `godmode.plugin.json`, and installs for the tenant.

## In-app Community Sell

GodMode Cloud **Marketplace â†’ Sell** publishes from owned Community catalog rows only. Use **Submit to Community catalog** (or a manual PR) for intake. Free Shared sidebar grants stay outside Marketplace and do not need catalog pins.

