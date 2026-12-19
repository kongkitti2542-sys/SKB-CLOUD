# Contributing

Maintenance mode is active. Submit focused security, data integrity, reproducible bug, compatibility or documentation fixes. New features are deferred; see [MAINTENANCE.md](MAINTENANCE.md).

1. Fork the repository and create a feature branch.
2. Use Node.js 24 or newer.
3. Run `npm run check` and `npm test`.
4. Add focused tests for changed behavior, including authorization and D1 write guards where relevant.
5. Open a pull request explaining the change and test results.

Never commit credentials, deployed binding values, real knowledge entries, or production migration state. Do not weaken owner isolation, optimistic version checks, idempotency, or the write freeze without explicit design review.

Contributions are submitted under the repository's AGPL-3.0-only license.
