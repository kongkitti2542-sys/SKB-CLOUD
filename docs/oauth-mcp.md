# OAuth and MCP connection (V2.2 preview)

Use your own authorization server. SKB-CLOUD is a resource server, not an OAuth issuer. Start with a new isolated instance and keep writes frozen.

## Provider compatibility contract

A provider must support authorization code with PKCE and discovery metadata (OAuth authorization server or OpenID Connect), the MCP resource parameter, and a client registration mode supported by the chosen host. For this release use a predefined client where possible: the existing backend accepts exactly one configured client ID, not arbitrary dynamically registered clients.

The access token (not ID token) must be RS256 with a unique RSA kid, exact iss and sub, aud containing the exact HTTPS /mcp URL, azp or client_id matching AUTH_CLIENT_ID (both must match if both exist), exp no more than 3600 seconds ahead, and scope containing skb:read (plus skb:write for mutations). The issuer must end in / and serve keys at the relative .well-known/jwks.json path used by the existing backend. A provider advertising a different jwks_uri is not automatically compatible. Never disable checks to accommodate a provider.

Auth0 is a candidate provider, not a certified integration. Other providers are conditional on the same contract. DCR and CIMD are not generally compatible with a fixed client ID unless the resulting identity exactly matches the configured ID. Separate client IDs for ChatGPT and Codex require separate isolated instances under the current contract.

## Connect

1. Open /setup and generate worker_variables and connection instructions. Copy only worker_variables to Cloudflare; keep AUTH_ENABLED=false until the provider is configured.
2. Register the exact resource audience and scopes in the provider, configure the chosen host's redirect URI from its connection UI or official documentation, and verify token claims using your own provider tooling. Never paste tokens or client secrets into the wizard.
3. Explicitly enable AUTH_ENABLED in your isolated Worker settings. Check /health and protected resource metadata. An unauthenticated POST /mcp should return 401 and advertise resource metadata. This is not proof of successful OAuth.
4. ChatGPT: Plugins > Add custom MCP server; enter the generated HTTPS endpoint, select OAuth and configure the provided client where supported. Complete account linking and inspect discovered tools. Availability depends on account/workspace policy.
5. Codex: use the generated add/login commands if the installed CLI supports them and its OAuth client identity matches the configured ID. Inspect codex mcp --help and the provider registration before proceeding. Do not assume automatic registration will match.
6. Verify initialize, tools/list and recent_knowledge using a read-only token first. Keep writes frozen until separately authorized.

The wizard generates instructions locally. It does not fetch discovery metadata, register clients, verify tokens, perform login or certify either host. Public plugin packaging is separate from custom MCP connection.

References:
- https://developers.openai.com/plugins/build/auth
- https://developers.openai.com/plugins/deploy/connect-chatgpt
- https://developers.openai.com/plugins/build/plugins
