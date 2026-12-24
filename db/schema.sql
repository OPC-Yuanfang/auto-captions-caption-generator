-- The site's full D1 schema in its final shape (the same tables the Worker's
-- modules create lazily at runtime and migrations/0001-0004 apply remotely).
-- Applied by the platform's backend smoke to an empty local D1, so every
-- statement is idempotent (IF NOT EXISTS) and applies cleanly.

-- Contact form messages, one JSON payload per row
-- (id "msg_" + 16 hex, path, payload {name,email,message,ip,user_agent}).
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL DEFAULT '',
  payload TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_contact_created ON shipsite_contact_messages (created_at);

-- Analytics events (backend/events.mjs, page-view and event beacons).
CREATE TABLE IF NOT EXISTS shipsite_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '/',
  props TEXT NOT NULL DEFAULT '{}',
  ip TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_name_time ON shipsite_events (name, created_at);

-- Payment orders, idempotent grants and entitlements (backend/payments.mjs).
CREATE TABLE IF NOT EXISTS pay_orders (
  order_id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  project_id TEXT NOT NULL,
  tier TEXT NOT NULL,
  period TEXT NOT NULL,
  amount_usd TEXT NOT NULL,
  currency TEXT NOT NULL,
  buyer TEXT NOT NULL,
  session_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
);
CREATE TABLE IF NOT EXISTS pay_grants (
  grant_key TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  buyer TEXT NOT NULL,
  tier TEXT NOT NULL,
  amount_usd TEXT,
  granted_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS pay_entitlements (
  buyer TEXT PRIMARY KEY,
  tier TEXT NOT NULL,
  order_id TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
