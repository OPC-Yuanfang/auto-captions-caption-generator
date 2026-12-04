-- The contact form's table. Applied to the preview and production
-- databases with `npx wrangler d1 migrations apply DB --env preview --remote`
-- and the same for --env production.
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  ip TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_contact_ip_time ON shipsite_contact_messages (ip, created_at);
