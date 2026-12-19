# Safe update and rollback (advisory beta)

Do not run npm run deploy on an existing installation: it is the fresh-install path and applies the initial migration. Never replace an existing instance configuration with the public template.

## Preflight
Open /release for advisory source/runtime version metadata and /update for a local checklist. The inherited manifest channel is development even for the published beta; metadata is not proof of a published release. Verify the actual GitHub release tag and exact source revision independently. In your own Cloudflare dashboard confirm the existing Worker name, routes, MCP URL, D1 database ID and DB binding, OAuth issuer, owner, client allowlist, resource audience and write-control state. Keep configuration values private. Confirm a recoverable backup using Cloudflare's supported D1 backup/export or recovery facilities and record the previous Worker version. Check the migration ledger and candidate plan: this release requires zero pending migrations for existing instances. If uncertain, stop; do not apply the initial migration to an existing database.

## Controlled update
Disable automatic production builds until the proposed update has been reviewed. Use the existing Worker deployment workflow with the exact verified source and existing instance configuration. Do not create a Worker or D1 database, change bindings, reset data, apply migrations, or overwrite OAuth variables. Verify the proposed configuration diff before authorizing any deployment. The public template is not an update configuration. This guide does not execute or authorize deployment.

## Verification and rollback
Check /health and /doctor; use an authorized read-scoped client for /diagnostics and MCP initialize, tools/list and recent_knowledge. Compare known existing entries and write-control state without modifying them. If checks fail, stop further changes and restore the previous Worker version using the dashboard after verifying its bindings and configuration. Worker rollback is not database restore; do not restore or replace D1 automatically. If data recovery is needed, use a separately approved recovery procedure. The checklist is operator attestation only, not live account verification. Live update and rollback remain unqualified until tested on an isolated instance.
