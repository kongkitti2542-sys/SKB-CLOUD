# SKB-CLOUD maintenance policy

Effective 2026-12-19: feature freeze and maintenance preparation. V2.5 feature development is suspended.

## Baselines

- Public beta: v2.4.0-beta.1.
- Controlled live test candidate: `46f0a0a6ea89e7f21bdce9091556f5c6db6a846f7523a007abb0033b83d39b60` (v2.4.1-beta.1 candidate, not a published tag).
- Candidate CI: https://github.com/kongkitti2542-sys/SKB-CLOUD/actions/runs/50448840720 (success).
- Maintenance branch: maintenance/v2.4. Preserve the frozen candidate and public release.

## Scope

Accept security fixes, data integrity fixes, reproducible functional bugs, Cloudflare/MCP compatibility and necessary documentation. Defer new features and speculative optimization. Prefer minimal patches and targeted tests, plus existing regression CI. Preserve AGPL-3.0-only, four MCP tools, owner isolation, write freeze, no-delete safeguards and zero runtime dependencies unless a material issue requires an explicitly approved exception.

## Controlled live qualification (pending)

Use a separately authorized isolated Worker and new empty D1 with synthetic data only. Verify provisioning, OAuth, ChatGPT/Codex enrollment, four MCP tools, authenticated dry-run mismatch rejection, import conflict status, backup recovery parity and retry, and resource usage. Do not reuse production bindings. Record evidence and unresolved limitations before production readiness or release approval. The review digest is an accidental mismatch guard, not proof of a prior dry run. Existing CI is synthetic, not live D1 qualification.

## Release policy

No automatic deployment, production change, API key access or release publication is authorized by this policy. Publish only after explicit approval; use exact tested commit references. Report security issues via SECURITY.md. No guaranteed support SLA.
