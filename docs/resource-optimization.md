# V2.3 WP04 — Resource optimization

Baseline: WP03-R2 b3651c434790b890bb1be24472eb5b8a39b3798554fb87fc511bce460df82105.

Budget accounting serializes each returned entry once, adds array separators and the exact UTF-8 empty-array envelope, then subtracts removed entries. Metadata and cursor are recomputed after each removal because their encoded sizes may change. This preserves the existing ordered-prefix policy, budget flags and cursor semantics. It reduces repeated entry serialization in truncation-heavy cases; small untruncated responses may not benefit. Cursor generation is deliberately not cached or deferred across candidate prefixes because cursor length affects the exact budget.

Non-ranked pagination uses a direct owner/status/filter query with timestamp/id keyset predicate, rather than a derived table and constant rank ordering. Ranked SQL and projections are unchanged. This is a simpler query shape, not a measured D1 rows-read or latency improvement. No schema or index changes.

Both MCP content and structuredContent remain unchanged. No auth, write, dependency or tool changes. Context budget still excludes the outer MCP envelope and duplicated representation.

Tests compare the optimized budget against a full-serialization oracle across views, ranked/legacy/recent retrieval, pagination, Unicode and boundary budgets; direct keyset parity checks full, preview and metadata. WP05 completed the [local integrated benchmark](v2.3-benchmark.md); live D1/Worker CPU and host token savings remain unqualified.
