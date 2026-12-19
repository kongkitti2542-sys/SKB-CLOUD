# Changelog

## 2.4.1-beta.1 — 2026-12-19, public pre-release

- Corrected import status and recovery verification; added advisory dry-run binding.
- Fixed backup form control restoration and improved installation guidance.
- Isolated Cloudflare Worker/D1 and Auth0 enrollment passed; four MCP tools and three client write markers verified.
- [Release](https://github.com/kongkitti2542-sys/SKB-CLOUD/releases/tag/v2.4.1-beta.1) · [CI](https://github.com/kongkitti2542-sys/SKB-CLOUD/actions/runs/50506098461).
- Maintenance active; V2.5 suspended. Live backup/restore and independent client read receipts remain unverified.


## 2.4.0-beta.1 — Public pre-release

- Owner-scoped portable export, SHA-256 validation, dry run and insert-only recovery.
- Browser backup center; manual short-lived OAuth token required.
- No schema or MCP tool changes. Live qualification pending.

## 2.3.0-beta.1 — Public pre-release

- Opt-in ranked search, SQL preview projection, UTF-8 context budget and keyset pagination.
- Linear entry byte accounting and simplified non-ranked keyset SQL; preserve dual MCP response representation.
- Default legacy retrieval, exact modes, owner isolation, four tools, runtime version 2.0.6 and schema unchanged.
- Regression CI 47/47 and integrated benchmark 9/9: see [benchmark report](docs/v2.3-benchmark.md).
- No live Cloudflare, OAuth enrollment, D1 billing or host token qualification. No automatic update or deployment authorization.

## 2.2.0-beta.1 — Public pre-release

- New isolated self-host deployment template and initial schema-only migration.
- Browser setup, explicit trusted client allowlist and connection instructions.
- Public Doctor and authenticated read-only diagnostics.
- Advisory release manifest, update checklist and rollback guide.
- Runtime protocol version remains 2.0.6; no schema changes relative to the original snapshot and no runtime dependencies.
- WP05 baseline CI: 37/37 tests passed (https://github.com/kongkitti2542-sys/SKB-CLOUD/actions/runs/50414171264). Final candidate CI: 37/37 passed (https://github.com/kongkitti2542-sys/SKB-CLOUD/actions/runs/50414379546).
- Live provisioning, SHA-256 Workers Builds compatibility, OAuth enrollment, update and rollback are not qualified. No deployment button or automatic update authorization.

## 2.1.0-beta.1 — 2026-12-18

### Added
- Synthetic OAuth/JWT validation tests and authenticated MCP lifecycle/error tests.
- Manual CI workflow trigger and exact checkout identity logging.

### Fixed
- SHA-256 repository checkout using actions/checkout v6.0.3.

### Qualification
- Node.js 24 local and GitHub Actions: 17/17 tests passed; syntax check passed.
- CI evidence: https://github.com/kongkitti2542-sys/SKB-CLOUD/actions/runs/50332374266
- Runtime and schema unchanged from 2.0.6. No live D1, Workerd or OAuth enrollment qualification. No production deployment.
