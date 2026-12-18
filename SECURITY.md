# Security policy

Report suspected vulnerabilities privately to the repository owner. If GitHub private vulnerability reporting is enabled, use the Security tab. Do not publish credentials, private knowledge, proof-of-concept data from a live instance, or owner identifiers in public issues.

## Supported baseline

The current source baseline is 2.0.6. This is a beta project; there is no fixed security support SLA.

## Deployment boundaries

- Use your own isolated Worker, D1 database, OAuth issuer and client.
- Restrict tokens to the configured resource, client, owner and scopes.
- Never commit environment files, tokens, signing keys, or D1 data exports.
- New database instances reject writes until explicitly enabled.
- Do not use production data to reproduce bugs.

The local suite uses synthetic owners and SQLite, not a live OAuth/Cloudflare integration. It is not an independent security audit or production qualification.
