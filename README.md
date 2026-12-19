# SKB Cloudflare V2

An open-source, self-hostable shared knowledge and mission evidence backend for AI assistants, built on Cloudflare Workers, D1 and the Model Context Protocol (MCP).

**Source candidate (unreleased):** 2.4.1-beta.1 · **Runtime protocol/backend version:** 2.0.6 · **License:** GNU AGPL-3.0-only · **Status:** beta

## Maintenance status

Feature development is frozen; V2.5 is suspended. See [maintenance policy](MAINTENANCE.md) for supported fixes and the pending controlled live qualification. The V2.4.1 candidate is not yet a published release or production-qualified.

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
| `worker/worker.mjs` | Worker module exported from the deployed 2.0.6 backend |
| `db/schema.sql` | Schema-only D1 snapshot (no data or migration ledger) |
| `wrangler.example.toml` | Isolated deployment template |
| `examples/chatgpt/` | Placeholder connector manifests |
| `test/` | Synthetic database, OAuth and MCP regression tests |

## Browser deployment (development preview)

Cloudflare documents automatic provisioning of a new Worker and D1 from a public repository and detection of the package deploy script. This repository's SHA-256 checkout and provisioning have not been live-qualified. The deployment button remains disabled pending isolated live qualification.

Choose a new Worker and a new empty D1 database in your own account. Never reuse an existing database. The deploy script applies the initial migration using binding DB before deploying. Review the actual provisioned database ID and Worker name first. Never run it against an existing instance. Workers Builds can automatically deploy subsequent pushes; disable automatic production builds until a safe update workflow is configured. Keep AUTH_ENABLED=false until your own OAuth issuer, client, owner and exact MCP URL are configured. Writes remain frozen until explicitly enabled. No API key is collected by SKB-CLOUD. Live provisioning and OAuth enrollment are not yet qualified.

See https://developers.cloudflare.com/workers/platform/deploy-buttons/.

## First-time setup wizard (development preview)

Open `/setup` on your newly provisioned Worker. Enter its HTTPS origin, OAuth issuer (including trailing slash), client ID and owner subject. The browser generates configuration with authentication disabled and the exact MCP endpoint. Copy the values into your own Cloudflare Worker settings. The wizard does not save data, call APIs, verify OAuth connectivity, or enable writes. Never enter a client secret or API key. Live browser and Cloudflare qualification remain pending.

## Health and diagnostics (development preview)

Open /doctor for an on-demand browser check of the existing /health endpoint. For detailed diagnostics, an existing OAuth client with skb:read may request GET /diagnostics. No token entry in the browser, polling, knowledge-content retrieval or mutation is performed. The report checks D1 connectivity, expected schema object names and column availability, and write-control state; it does not verify trigger definitions or certify live enrollment. Missing or failed checks remain unknown. Review DB binding and initial migration in your own dashboard if needed.

## Getting started

Prerequisites: Node.js 24+, access to a Cloudflare account, Wrangler CLI and your own OAuth authorization server capable of issuing RS256 access tokens.

### 1. Local tests

```sh
git clone --branch maintenance/v2.4 --single-branch https://github.com/kongkitti2542-sys/SKB-CLOUD.git
cd SKB-CLOUD
npm run check
npm test
```

The tests use an in-memory SQLite adapter, synthetic RSA keys and mocked JWKS; they never connect to production. The V2.3 engineering candidate passed 47 tests in [GitHub CI](https://github.com/kongkitti2542-sys/SKB-CLOUD/actions/runs/50422142478). See [CHANGELOG.md](CHANGELOG.md).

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

Open /health and /setup on the new Worker. In your OAuth provider create a dedicated API audience equal to the new HTTPS /mcp URL, define skb:read and skb:write, and authorize a dedicated client. Configure the exact issuer, client ID, owner subject and resource URL; enable authentication only after review. Connect the client and verify read access before enabling writes on the new database using the explicit write-control command above with --remote instead of --local. Test creation, retrieval and backup with synthetic data. Never run these fresh-install commands against an existing instance. Live OAuth compatibility remains unverified.

### 4. Connect an MCP client

See the [OAuth provider compatibility and connection guide](docs/oauth-mcp.md). The setup wizard generates connection instructions for each explicitly trusted client; live enrollment is not yet qualified.

Register your new MCP endpoint with your client and complete OAuth enrollment. The example manifests contain placeholders, not a working ChatGPT app registration. Create your own app in your account if required.

The backend exposes `GET /health`, OAuth protected resource metadata, and `POST /mcp`. The four MCP tools are `search_knowledge`, `recent_knowledge`, `remember_knowledge`, and `update_knowledge`.

## Scope and limitations

The initial source was captured from a deployed Worker, not the full original development history. The example configuration is deliberately distinct from production. The local tests cover selected security and data invariants but do not qualify live Cloudflare D1/Workerd, OAuth enrollment, or ChatGPT integration. SKB-Pro and SKB-Pro Pilot are separate products and their source is not part of this repository.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

## License

[GNU Affero General Public License v3.0 only (AGPL-3.0-only)](LICENSE).

## Updating an existing instance (development preview)

Open `/update` on your own Worker and the [safe update and rollback guide](docs/update.md). The fresh-install deploy command is not an update command. Preserve the existing Worker, D1 binding, OAuth configuration and write-control state. The checklist is advisory and does not deploy or verify live account state.

## V2.4 portable backup beta

Open `/backup` for paged export, dry run and non-destructive import. See [Backup and recovery](docs/backup.md) for OAuth token requirements, plaintext handling and limitations. V2.4.1 qualification pending. The maintenance branch is available before the release tag is published. Pin a reviewed commit for deployment.
