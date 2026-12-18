# Changelog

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
