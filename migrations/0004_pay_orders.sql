-- Payment orders, idempotent grants and entitlements (Waffo provider).
-- The Worker also runs these CREATE TABLE IF NOT EXISTS statements lazily;
-- this migration makes the schema explicit and applies it to both remote D1s.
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
