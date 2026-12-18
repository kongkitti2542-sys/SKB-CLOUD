# SKB Cloudflare V2

Private source snapshot captured 2026-12-18 from the existing SKB Cloudflare V2 deployment and selected ChatGPT plugin.

- Worker backend: `shared-knowledge-bridge-v2-cloudflare`, version 2.0.6.
- ChatGPT app-backed plugin: version 1.0.0.
- Worker source: `worker/worker.mjs` (deployed module, unchanged).
- Plugin manifests: `.app.json` and `.codex-plugin/plugin.json` (exported from the selected plugin's current release; references the existing app, not a self-contained app definition).
- Database DDL: `db/schema.sql` (schema only, including write-freeze and no-delete triggers; no rows, production identifiers, or migration ledger).
- Configuration: `wrangler.example.toml` (placeholder values only; auth disabled by default to fail closed).

## MCP tools

- `search_knowledge`: owner-scoped search.
- `recent_knowledge`: owner-scoped recent entries.
- `remember_knowledge`: idempotency-key protected creation.
- `update_knowledge`: optimistic version checks.

The backend validates RS256 bearer tokens against issuer JWKS and checks resource audience, owner subject, client binding, expiry, and scopes. Production credentials, OAuth settings, database content, and bindings values are deliberately excluded.

## Development

Use an isolated Cloudflare Worker and a new empty D1 database. Copy the example configuration to a local ignored `wrangler.toml` and configure it for the isolated environment. The DDL is a schema snapshot, not a production migration; do not apply it to an existing database. A new database has no write-control row and rejects writes by default. Enabling writes requires a separate explicit administrative action.

This repository import does not deploy or replace the existing Worker, change the plugin, or modify the live D1 database. It is not an export of the hosted app's private OAuth configuration or original pre-bundle source history.
