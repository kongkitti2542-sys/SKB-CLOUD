# SKB Cloudflare V2

An open-source, self-hostable shared knowledge and mission evidence backend for AI assistants, built on Cloudflare Workers, D1 and the Model Context Protocol (MCP).

**Source candidate (unreleased):** 2.2.0-beta.1 · **Runtime protocol/backend version:** 2.0.6 · **License:** GNU AGPL-3.0-only · **Status:** beta

## Features

- Owner-scoped knowledge retrieval and recent entries
- Idempotent creation and optimistic concurrency for updates
- OAuth bearer-token validation (RS256/JWKS, audience, client, owner, expiry and scopes)
- D1 write freeze and no-delete guards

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
git clone https://github.com/kongkitti2542-sys/SKB-CLOUD.git
cd SKB-CLOUD
npm run check
npm test
```

The tests use an in-memory SQLite adapter, synthetic RSA keys and mocked JWKS; they never connect to production. The V2.1 qualification passed 17 tests locally and in [GitHub CI](https://github.com/kongkitti2542-sys/SKB-CLOUD/actions/runs/50332374266). See [CHANGELOG.md](CHANGELOG.md).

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
npx wrangler d1 execute DB --local --command="INSERT INTO write_control(id,enabled) VALUES (1,1)"
```

To prepare a new hosted instance, provision the D1 schema and OAuth settings separately using your own account and review them before deployment. The deployment template is only for new isolated installations.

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
