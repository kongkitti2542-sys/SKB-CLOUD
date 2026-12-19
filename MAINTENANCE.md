# SKB-CLOUD maintenance policy

Effective 2026-12-19: active maintenance mode; core MCP production activation completed. V2.5 feature development is suspended.

## Baselines

- Public beta: [v2.4.1-beta.1](https://github.com/kongkitti2542-sys/SKB-CLOUD/releases/tag/v2.4.1-beta.1).
- Deployed core MCP baseline: `20152f653cdcd998c91167b1ff0a6dde1c7f919f4d69bebb08fdb1678e115b44` (runtime baseline; published tag adds documentation only).
- Candidate CI: https://github.com/kongkitti2542-sys/SKB-CLOUD/actions/runs/50475140847 (success).
- Default branch: main; historical maintenance branch: maintenance/v2.4. Preserve the frozen candidate and public release.

## Scope

Accept security fixes, data integrity fixes, reproducible functional bugs, Cloudflare/MCP compatibility and necessary documentation. Defer new features and speculative optimization. Prefer minimal patches and targeted tests, plus existing regression CI. Preserve AGPL-3.0-only, four MCP tools, owner isolation, write freeze, no-delete safeguards and zero runtime dependencies unless a material issue requires an explicitly approved exception.

## Live qualification — core MCP accepted

2026-12-19: isolated Worker and D1 provisioned, OAuth connected, all four MCP tools exercised successfully from ChatGPT, and GPT, Dots and Codex write markers retrieved through the new MCP server. Core MCP is approved for owner use. Live backup/restore, independent client read receipts and live resource measurements remain unverified. Existing recovery CI is synthetic; the review digest is an accidental mismatch guard, not proof of a prior dry run. Preserve these limitations and do not claim full recovery qualification.

## Release policy

No automatic deployment, production change, API key access or release publication is authorized by this policy. Publish only after explicit approval; use exact tested commit references. Report security issues via SECURITY.md. No guaranteed support SLA.
