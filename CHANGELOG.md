# Changelog

## 2.2.0-beta.1 — Unreleased engineering candidate

- New isolated self-host deployment template and initial schema-only migration.
- Browser setup, explicit trusted client allowlist and connection instructions.
- Public Doctor and authenticated read-only diagnostics.
- Advisory release manifest, update checklist and rollback guide.
- Runtime protocol version remains 2.0.6; no schema changes relative to the original snapshot and no runtime dependencies.
- WP05 baseline CI: 37/37 tests passed (https://github.com/kongkitti2542-sys/SKB-CLOUD/actions/runs/50414171264). Final candidate CI pending.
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
