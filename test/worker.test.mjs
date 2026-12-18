import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker, { callTool, TOOLS } from '../worker/worker.mjs';

function fixture() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  const db = {
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      return { bind(...args) {
        return {
          async all() { return { results: stmt.all(...args) }; },
          async run() { return { meta: { changes: stmt.run(...args).changes } }; },
        };
      } };
    },
  };
  return { sqlite, db, close: () => sqlite.close() };
}
const owner = { owner: 'synthetic-owner', write: true };
const input = { title: 'Synthetic', content: 'Test only', project: 'demo', idempotency_key: 'test-1' };

test('four MCP tools are declared', () => {
  assert.deepEqual(TOOLS.map(t => t.name), ['search_knowledge', 'recent_knowledge', 'remember_knowledge', 'update_knowledge']);
});

test('new database is frozen; write scope is required', async () => {
  const f = fixture();
  try {
    await assert.rejects(callTool(f.db, owner, 'remember_knowledge', input), /SKB_WRITE_FROZEN/);
    await assert.rejects(callTool(f.db, { ...owner, write: false }, 'remember_knowledge', input), /write scope required/);
  } finally { f.close(); }
});

test('owner isolation, idempotent replay, version conflict, and no-delete', async () => {
  const f = fixture();
  try {
    f.sqlite.exec('INSERT INTO write_control(id,enabled) VALUES (1,1)');
    const first = await callTool(f.db, owner, 'remember_knowledge', input);
    const replay = await callTool(f.db, owner, 'remember_knowledge', input);
    assert.equal(replay.id, first.id);
    assert.equal(replay.replayed, true);
    await assert.rejects(callTool(f.db, owner, 'remember_knowledge', { ...input, content: 'changed' }), /idempotency conflict/);
    const own = await callTool(f.db, owner, 'search_knowledge', { query: first.id, project: 'demo', match: 'id' });
    assert.equal(own.entries.length, 1);
    const other = await callTool(f.db, { owner: 'other', write: false }, 'recent_knowledge', {});
    assert.equal(other.entries.length, 0);
    const result = await callTool(f.db, owner, 'update_knowledge', { id: first.id, expected_version: 1, content: 'updated' });
    assert.equal(result.entry_version, 2);
    await assert.rejects(callTool(f.db, owner, 'update_knowledge', { id: first.id, expected_version: 1, content: 'stale' }), /version conflict/);
    f.sqlite.exec('UPDATE write_control SET enabled=0 WHERE id=1');
    await assert.rejects(callTool(f.db, owner, 'update_knowledge', { id: first.id, expected_version: 2, content: 'frozen' }), /SKB_WRITE_FROZEN/);
    assert.throws(() => f.sqlite.exec('DELETE FROM knowledge_entries'), /SKB_DELETE_FORBIDDEN/);
  } finally { f.close(); }
});

test('health status and unauthorized MCP fail closed', async () => {
  const env = { AUTH_ENABLED: 'false', RESOURCE_URL: 'https://example.invalid/mcp' };
  const health = await worker.fetch(new Request('https://example.invalid/health'), env);
  assert.equal((await health.json()).auth_configured, false);
  const denied = await worker.fetch(new Request('https://example.invalid/mcp', { method: 'POST' }), env);
  assert.equal(denied.status, 401);
});
