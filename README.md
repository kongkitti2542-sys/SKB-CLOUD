# SKB-CLOUD

An open-source, self-hostable shared knowledge and mission evidence backend for AI assistants, built on Cloudflare Workers, D1 and the Model Context Protocol (MCP).

**Public source release:** [2.4.1-beta.1](https://github.com/kongkitti2542-sys/SKB-CLOUD/releases/tag/v2.4.1-beta.1) · **Runtime protocol/backend version:** 2.0.6 · **License:** GNU AGPL-3.0-only · **Status:** beta

## User guide

[Start here: complete installation and everyday usage guide](docs/USER-GUIDE.md) — Cloudflare, Auth0, ChatGPT, Dots, Codex, tool examples, backup and troubleshooting.

## Maintenance status

Feature development is frozen; V2.5 is suspended. See [maintenance policy](MAINTENANCE.md) for supported fixes and the completed core MCP qualification. The public beta has been validated on an isolated hosted Worker and D1 with Auth0, all four MCP tools, and write markers from ChatGPT, Dots and Codex. Live backup/restore, independent client read receipts and live resource measurements remain unverified. Stable release is not yet declared.

## Features

- Owner-scoped knowledge retrieval and recent entries
- Idempotent creation and optimistic concurrency for updates
- OAuth bearer-token validation (RS256/JWKS, audience, client, owner, expiry and scopes)
- D1 write freeze and no-delete guards

## Intelligent Knowledge Retrieval (V2.3 beta)

- Default legacy retrieval remains unchanged; opt in to ranked search with `match: "ranked"`.
- Use `view: "metadata"` or `view: "preview"` (optional `preview_chars`) to reduce response size.
- Use `context_budget` for a UTF-8 retrieval-result byte budget, not a token or entire MCP envelope limit.
- Use `paginate: true` and the returned `next_cursor` for continuation. Cursors are not snapshots; concurrent edits can change results.
- See [ranked search](docs/ranked-search.md), [context budget](docs/context-budget.md), [pagination](docs/pagination.md), and [benchmark report](docs/v2.3-benchmark.md).

Synthetic qualification: 47/47 regression tests and 9/9 benchmark matrices passed. At 10,000 generated rows and 4,000-character content, full-view budget median fell from 12.078 to 1.189 ms (WP03 to WP04); preview and metadata reduced simulated JSON-RPC bytes by 80.8% and 93.8% versus full view. Ranked search improves priority ordering but is slower in this fixture. These are Node SQLite measurements, not live D1, Worker CPU or token savings.

## Repository

| Path | Purpose |
| --- | --- |
| `worker/worker.mjs` | Current Worker module derived from the original 2.0.6 backend |
| `db/schema.sql` | Schema-only D1 snapshot (no data or migration ledger) |
| `wrangler.example.toml` | Isolated deployment template |
| `examples/chatgpt/` | Placeholder connector manifests |
| `test/` | Synthetic database, OAuth and MCP regression tests |

## Browser deployment (manual setup)

Cloudflare documents automatic provisioning of a new Worker and D1 from a public repository and detection of the package deploy script. This repository's SHA-256 checkout and provisioning have not been live-qualified. The deployment button remains disabled pending qualification of the automated deployment path.

Choose a new Worker and a new empty D1 database in your own account. Never reuse an existing database. The deploy script applies the initial migration using binding DB before deploying. Review the actual provisioned database ID and Worker name first. Never run it against an existing instance. Workers Builds can automatically deploy subsequent pushes; disable automatic production builds until a safe update workflow is configured. Keep AUTH_ENABLED=false until your own OAuth issuer, client, owner and exact MCP URL are configured. Writes remain frozen until explicitly enabled. No API key is collected by SKB-CLOUD. Manual isolated provisioning and Auth0 enrollment passed for the owner instance; automated provisioning remains unqualified.

See https://developers.cloudflare.com/workers/platform/deploy-buttons/.

## First-time setup wizard

Open `/setup` on your newly provisioned Worker. Enter its HTTPS origin, OAuth issuer (including trailing slash), client ID and owner subject. The browser generates configuration with authentication disabled and the exact MCP endpoint. Copy the values into your own Cloudflare Worker settings. The wizard does not save data, call APIs, verify OAuth connectivity, or enable writes. Never enter a client secret or API key. The wizard itself has not been independently browser-qualified.

## Health and diagnostics (development preview)

Open /doctor for an on-demand browser check of the existing /health endpoint. For detailed diagnostics, an existing OAuth client with skb:read may request GET /diagnostics. No token entry in the browser, polling, knowledge-content retrieval or mutation is performed. The report checks D1 connectivity, expected schema object names and column availability, and write-control state; it does not verify trigger definitions or certify live enrollment. Missing or failed checks remain unknown. Review DB binding and initial migration in your own dashboard if needed.

## Getting started

Prerequisites: Node.js 24+, access to a Cloudflare account, Wrangler CLI and your own OAuth authorization server capable of issuing RS256 access tokens.

### 1. Local tests

```sh
git clone --branch v2.4.1-beta.1 --single-branch https://github.com/kongkitti2542-sys/SKB-CLOUD.git
cd SKB-CLOUD
npm run check
npm test
```

The tests use an in-memory SQLite adapter, synthetic RSA keys and mocked JWKS; they never connect to production. The published beta baseline passed [CI](https://github.com/kongkitti2542-sys/SKB-CLOUD/actions/runs/50505308444). See [CHANGELOG.md](CHANGELOG.md).

### 2. Configure an isolated instance

Copy `wrangler.example.toml` to `wrangler.toml` (ignored by Git). Create your own D1 database, then set its name and ID in the local config under binding `DB`. Choose a unique Worker name. Use your own OAuth issuer and client, owner subject and exact MCP resource URL. Set:

- `AUTH_ENABLED` — initially `false`; enable only after your OAuth setup is ready.
- `AUTH_ISSUER` — issuer base URL, including its expected trailing slash.
- `AUTH_CLIENT_ID` — legacy or primary authorized OAuth client ID.
- `AUTH_CLIENT_IDS` — optional JSON array of exact trusted client IDs (1–32); must include the primary ID if configured. Omit for legacy mode. Invalid lists fail closed.
- `AUTH_OWNER_SUB` — authorized owner subject.
- `RESOURCE_URL` — exact HTTPS resource URL ending in `/mcp`.

The OAuth provider must issue the intended resource audience, client claim (`azp` or `client_id`), expiry and `skb:read` / `skb:write` scopes. Never reuse a production instance for these steps.

### 3. Initialize only a new empty database

With your own isolated config and Wrangler installed:

```sh
npx wrangler --config wrangler.toml d1 execute DB --local --file=db/schema.sql
npx wrangler --config wrangler.toml dev
```

The SQL file is a schema snapshot, not a migration for an existing database. No write-control row is seeded, so writes are frozen by default. If you explicitly intend to enable writes in your isolated local database:

```sh
npx wrangler --config wrangler.toml d1 execute DB --local --command="INSERT INTO write_control(id,enabled) VALUES (1,1)"
```

For a new hosted instance only, create a new D1 database in Cloudflare, copy its ID into wrangler.toml, and verify the unique Worker name and DB binding. With AUTH_ENABLED=false, run:

```sh
npx wrangler --config wrangler.toml d1 execute DB --remote --file=db/schema.sql
npx wrangler --config wrangler.toml deploy
```

Open /health and /setup on the new Worker. In your OAuth provider create a dedicated API audience equal to the new HTTPS /mcp URL, define skb:read and skb:write, and authorize a dedicated client. Configure the exact issuer, client ID, owner subject and resource URL; enable authentication only after review. Connect the client and verify read access before enabling writes on the new database using the explicit write-control command above with --remote instead of --local. Test creation, retrieval and backup with synthetic data. Never run these fresh-install commands against an existing instance. Auth0 was validated on the owner instance; see the provider guide for exact requirements.

### 4. Connect an MCP client

See the [OAuth provider compatibility and connection guide](docs/oauth-mcp.md). The setup wizard generates connection instructions for each explicitly trusted client; Auth0 enrollment and cross-client writes passed on the owner instance.

Register your new MCP endpoint with your client and complete OAuth enrollment. The example manifests contain placeholders, not a working ChatGPT app registration. Create your own app in your account if required.

The backend exposes `GET /health`, OAuth protected resource metadata, and `POST /mcp`. The four MCP tools are `search_knowledge`, `recent_knowledge`, `remember_knowledge`, and `update_knowledge`.

## Scope and limitations

The initial source was captured from a deployed Worker, not the full original development history. The example configuration is deliberately distinct from production. Local tests cover selected security and data invariants. Separate live core MCP validation passed; this is not an independent security audit or full recovery qualification. SKB-Pro and SKB-Pro Pilot are separate products and their source is not part of this repository.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## License

[GNU Affero General Public License v3.0 only (AGPL-3.0-only)](LICENSE).

## Updating an existing instance (development preview)

Open `/update` on your own Worker and the [safe update and rollback guide](docs/update.md). The fresh-install deploy command is not an update command. Preserve the existing Worker, D1 binding, OAuth configuration and write-control state. The checklist is advisory and does not deploy or verify live account state.

## V2.4 portable backup beta

Open `/backup` for paged export, dry run and non-destructive import. See [Backup and recovery](docs/backup.md) for OAuth token requirements, plaintext handling and limitations. V2.4.1 local recovery benchmarks passed; live backup and restore remain unqualified. Pin a reviewed commit for deployment.
