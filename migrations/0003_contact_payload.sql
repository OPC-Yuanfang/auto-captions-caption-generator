-- shipsite_contact_messages stores one JSON payload per message:
-- id "msg_" + 16 hex, path, payload (name/email/message), created_at.
-- Applied with `npx wrangler d1 migrations apply accg-preview --env preview --remote`
-- and the same for --env production. Existing rows are carried over.
CREATE TABLE shipsite_contact_messages_v2 (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL DEFAULT '',
  payload TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);
INSERT INTO shipsite_contact_messages_v2 (id, path, payload, created_at)
SELECT 'msg_legacy_' || printf('%08x', id),
       '/contact/',
       json_object('name', '', 'email', email, 'message', message, 'ip', ip, 'user_agent', user_agent),
       created_at
FROM shipsite_contact_messages;
DROP TABLE shipsite_contact_messages;
ALTER TABLE shipsite_contact_messages_v2 RENAME TO shipsite_contact_messages;
CREATE INDEX IF NOT EXISTS idx_contact_created ON shipsite_contact_messages (created_at);
