# SKB-CLOUD User Guide

For v2.4.1-beta.1 (public beta). Core MCP was validated on an isolated Cloudflare Worker/D1 with Auth0 and write markers from ChatGPT, Dots and Codex. Live backup/restore, independent client read receipts and live update/rollback remain unverified.

## 1. Quick start

You need your own Cloudflare account, OAuth provider (Auth0 is the tested provider), Node.js 24+, Wrangler and an MCP-capable client. Use a new Worker and empty D1 database. The public repository contains no working credentials or hosted account access. Free-tier quotas and client availability depend on your accounts.

```sh
git clone --branch v2.4.1-beta.1 --single-branch https://github.com/kongkitti2542-sys/SKB-CLOUD.git
cd SKB-CLOUD
npm run check
npm test
cp wrangler.example.toml wrangler.toml
```

## 2. Cloudflare setup

1. In Cloudflare, create a new D1 database. Choose a unique Worker name.
2. Edit the local wrangler.toml: set the Worker name and D1 name/ID, retaining binding DB. Keep AUTH_ENABLED=false. Never commit this instance configuration.
3. Authenticate Wrangler using its supported account login. Verify the target account and database before running the following commands **once, on a new empty database only**.

```sh
npx wrangler --config wrangler.toml d1 execute DB --remote --file=db/schema.sql
npx wrangler --config wrangler.toml deploy
```

4. Open the deployed HTTPS Worker URL with /health and /setup appended. The setup wizard generates configuration locally; it does not provision resources or log in. Keep writes frozen. Do not enable automatic production builds. Do not use these fresh-install commands for upgrades.

## 3. Auth0 setup

Use your own tenant and a dedicated application and API. Do not reuse another production resource.

- Create an API with Identifier exactly equal to your Worker HTTPS URL plus /mcp. Select RS256, access token lifetime at most 3600 seconds, and permissions skb:read and skb:write.
- Create a public/native application where supported, with authorization code PKCE and token endpoint authentication None. Register the exact callback required by your client; ChatGPT used https://chatgpt.com/connector_platform_oauth_redirect. Enable refresh tokens only if needed by your client.
- In Application > API Access, grant User-Delegated Access to the new API and required permissions. Do not substitute machine-to-machine grants for user authorization.
- Obtain your own user subject from the provider's user profile. Configure Worker variables AUTH_ISSUER (HTTPS issuer with trailing slash), AUTH_CLIENT_ID, AUTH_OWNER_SUB and RESOURCE_URL (exact MCP URL). Optional AUTH_CLIENT_IDS is a JSON array of 1–32 exact trusted IDs, including the primary ID if set. All clients must use the same authorized owner, issuer and audience.
- Preserve the D1 binding, then set AUTH_ENABLED=true. Use the provider's access token, not an ID token. Never paste secrets or tokens into /setup or public issues.

See [OAuth contract](oauth-mcp.md) for claim validation and JWKS requirements. Keep the local deployment configuration consistent with the reviewed dashboard settings before any future update.

## 4. Connect clients

**ChatGPT:** In the custom MCP/plugin connection UI, add your HTTPS /mcp endpoint, select OAuth and provide the registered client ID where supported. Complete login and refresh/discover tools. Availability and UI labels vary by account.

**Dots:** Make the same custom MCP connection available to your dot, authorize it if prompted, and explicitly ask it to use your SKB-CLOUD connection. Do not assume it can access every plugin or substitute a different server.

**Codex CLI:** Check your installed CLI's MCP support. Replace the example URL below with your own endpoint.

```sh
codex mcp add skb-cloud --url https://YOUR-WORKER.example/mcp
codex mcp login skb-cloud
codex mcp list
```

The CLI must use a provider registration and OAuth client identity matching the Worker allowlist. These commands alone do not configure that identity. If login is unsupported or registration differs, consult your CLI and provider settings rather than weakening authorization.

Ask each client to list tools and read recent knowledge. An empty result is normal for a new database. Only after read access is confirmed, explicitly enable writes on the verified new database:

```sh
npx wrangler --config wrangler.toml d1 execute DB --remote --command="INSERT INTO write_control(id,enabled) VALUES (1,1) ON CONFLICT(id) DO UPDATE SET enabled=1"
```

## 5. Everyday use

Use natural-language instructions in your connected client, or the following example MCP tool arguments. Keep a consistent project name. Use metadata or preview for discovery and exact ID for full details.

| Tool | Purpose | Example arguments (JSON) |
| --- | --- | --- |
| search_knowledge | Search active knowledge | `{"query":"deployment","project":"Demo","view":"preview","limit":5}` |
| recent_knowledge | List recent entries | `{"project":"Demo","limit":5,"view":"metadata"}` |
| remember_knowledge | Create a durable entry | `{"title":"Deployment decision","content":"Use an isolated Worker.","project":"Demo","idempotency_key":"demo-decision-001"}` |
| update_knowledge | Update an existing entry | `{"id":"ENTRY-ID","expected_version":1,"content":"Use an isolated Worker and D1."}` |

Replace ENTRY-ID and expected_version with values from a fresh read. Retry creation with the same idempotency key only for the identical intended payload. On update conflict, reread and reconcile; never blindly retry. Archive with status archived if appropriate; no delete tool is exposed. Search and recent list active entries.

For exact retrieval, use search_knowledge with query equal to the entry ID, match id, and the exact project. Ranked search is optional and may be slower. Preview, metadata, context budgets and cursor pagination are documented in [retrieval guides](context-budget.md) and [pagination](pagination.md).

## 6. Shared knowledge smoke test

Use a synthetic project such as Demo-QA and unique keys for each test run.

1. ChatGPT: "Use SKB-CLOUD. Save GPT_WRITE_OK in Demo-QA with idempotency key demo-gpt-001. Return the entry ID."
2. Dots: "Read GPT_WRITE_OK in Demo-QA, then save DOTS_WRITE_OK with key demo-dots-001. Return the entry ID and read result."
3. Codex: "Read both markers in Demo-QA, then save CODEX_WRITE_OK with key demo-codex-001. Return the entry ID and read results. Do not modify files."
4. ChatGPT: "Read all three entries from Demo-QA and report their IDs and contents."

Repeat reads on each client to confirm bidirectional visibility. Do not treat a write marker alone as proof of that client's read operation.

## 7. Backup and recovery

Open /backup on your own Worker. Obtain a short-lived OAuth access token with the required scopes through your provider's supported tooling. The page holds the token in memory only. Export every page (up to 15 entries per file), pause writes externally for consistency, and store plaintext files securely. There is no snapshot or completeness manifest.

For recovery, use an isolated target, review each file with Dry run, then explicitly confirm import. Existing entries are never overwritten or deleted. Review conflicts, expected/verified counts and completion status. Retry interrupted pages with the same file. SHA-256 checks corruption, not authenticity. This is portable knowledge recovery, not a complete database backup. Live backup/restore remains unqualified. See [backup guide](backup.md).

## 8. Troubleshooting

| Symptom | Check |
| --- | --- |
| 401 or OAuth login failure | AUTH_ENABLED, exact issuer/audience/owner, RS256 JWKS, trusted client ID, token expiry and skb:read. |
| Auth0 client not authorized for resource | Application API Access and User-Delegated Access grants; exact API identifier. |
| Tools missing after login | Reconnect and refresh tools; verify the selected server and client registration. |
| Write rejected / 403 | Check write scope, owner authorization and write-control state; do not disable safeguards. |
| Empty search | Correct project, active status, owner and query; try recent_knowledge. |
| D1 quota reached | Check account limits; do not delete databases merely to free a slot without verified backup and authorization. |
| Update conflict | Reread the entry and use its current version after reconciling changes. |

Use /health and /doctor for basic checks. Authenticated GET /diagnostics requires read scope. Never share tokens, private knowledge, owner identifiers or deployed binding values in public support requests.

## 9. Maintenance and safe updates

Use the [published releases](https://github.com/kongkitti2542-sys/SKB-CLOUD/releases) and pin an exact reviewed revision. Preserve the existing Worker, D1 binding, OAuth configuration and write-control state. Verify a recoverable backup and previous Worker version before changing anything. Follow [safe update and rollback](update.md); /update is an advisory checklist, not an automatic updater. Never initialize an existing database again.

Feature development is frozen. See [maintenance policy](../MAINTENANCE.md) and [security policy](../SECURITY.md). This beta has no guaranteed support SLA.
