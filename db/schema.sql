-- DDL snapshot from deployed SKB Cloudflare V2; no data or migration history.
-- For a new empty database only. Writes remain frozen until explicitly enabled.

CREATE TABLE write_control (id INTEGER PRIMARY KEY CHECK(id=1), enabled INTEGER NOT NULL CHECK(enabled IN (0,1)));

CREATE TABLE knowledge_entries (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, category TEXT, project TEXT, tags TEXT, source TEXT, confidence REAL, status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','archived')), created_at TEXT NOT NULL, updated_at TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1 CHECK(version>=1), idempotency_key TEXT NOT NULL, request_hash TEXT NOT NULL, UNIQUE(owner_id,idempotency_key));

CREATE INDEX skb_owner_recent ON knowledge_entries(owner_id,status,updated_at DESC,id);

CREATE INDEX skb_project_recent ON knowledge_entries(owner_id,project,status,updated_at DESC,id);

CREATE INDEX skb_project_title ON knowledge_entries(owner_id,project,status,title);

CREATE TRIGGER skb_freeze_insert BEFORE INSERT ON knowledge_entries WHEN COALESCE((SELECT enabled FROM write_control WHERE id=1),0)<>1 BEGIN SELECT RAISE(ABORT,'SKB_WRITE_FROZEN'); END;

CREATE TRIGGER skb_freeze_update BEFORE UPDATE ON knowledge_entries WHEN COALESCE((SELECT enabled FROM write_control WHERE id=1),0)<>1 BEGIN SELECT RAISE(ABORT,'SKB_WRITE_FROZEN'); END;

CREATE TRIGGER skb_no_delete BEFORE DELETE ON knowledge_entries BEGIN SELECT RAISE(ABORT,'SKB_DELETE_FORBIDDEN'); END;
