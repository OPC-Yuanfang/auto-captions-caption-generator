// The analytics event sink. The pages' track() helper (lib/events.ts) posts
// short scalar-only records { name, path, ts, ...props } to
// POST /api/_site/events with sendBeacon; the Worker stores them in the
// environment's own D1 table shipsite_events. A plain GET answers a line of
// text (no raw JSON to a visitor's click).
const MAX_BODY = 4000;

// The table shipsite_events needs. It is created by migrations/0002_events.sql;
// this idempotent guard covers a fresh local state (wrangler dev, the build
// check's own dev server) whose D1 has no migrations applied yet.
let schemaReady = false;
async function ensureSchema(db) {
  if (schemaReady) return;
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS shipsite_events (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, path TEXT NOT NULL DEFAULT '/', props TEXT NOT NULL DEFAULT '{}', ip TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL)"),
    db.prepare("CREATE INDEX IF NOT EXISTS idx_events_name_time ON shipsite_events (name, created_at)"),
  ]);
  schemaReady = true;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function handleEvents(request, env) {
  if (request.method === "GET") {
    return new Response("This address receives the site's own anonymous usage events.", {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!env.DB) return json({ error: "storage_not_configured" }, 500);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const name = String(body?.name ?? "").slice(0, 64);
  if (!name) return json({ error: "invalid_event" }, 400);
  const path = String(body?.path ?? "/").slice(0, 200);
  const ts = Number(body?.ts) > 0 ? Math.floor(Number(body.ts)) : Date.now();
  // Keep only short scalar props; drop anything an upload could smuggle in.
  // Two payload shapes arrive: the current kit (lib/shipsite-events.ts) posts
  // { name, path, ts?, props: { ... }, sid? } with the props nested, while the
  // legacy helper posted { name, path, ts, ...props } flat. Read the nested
  // props object when it is there, so every prop (entrance, probe, format...)
  // survives; fall back to the flat shape otherwise.
  const source = body && typeof body.props === "object" && body.props !== null ? body.props : body;
  const props = {};
  if (source && typeof source === "object") {
    for (const [k, v] of Object.entries(source)) {
      if (k === "name" || k === "path" || k === "ts" || k === "sid") continue;
      if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
        props[k.slice(0, 40)] = String(v).slice(0, 120);
      }
    }
  }
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  try {
    await ensureSchema(env.DB);
    await env.DB
      .prepare("INSERT INTO shipsite_events (name, path, props, ip, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(name, path, JSON.stringify(props), ip, ts)
      .run();
  } catch {
    return json({ error: "storage_failed" }, 500);
  }
  return json({ ok: true });
}

// GET /api/_site/stats — the site's own trust proof beside the offer on the
// pricing page: how many real results (task_complete events) were finished in
// the last 7 days. Probe events (the checks' own runs, tagged probe: true in
// props) are excluded, so the number is the visitors' real count. A plain
// count only: no paths, no ip, nothing that names a visitor.
export async function handleStats(request, env) {
  if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);
  if (!env.DB) return json({ ok: true, results7d: null }, 200);
  try {
    await ensureSchema(env.DB);
    const since = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const row = await env.DB
      .prepare("SELECT COUNT(*) AS n FROM shipsite_events WHERE name = 'task_complete' AND created_at >= ? AND props NOT LIKE '%probe%'")
      .bind(since)
      .first();
    return json({ ok: true, results7d: Number(row?.n ?? 0) });
  } catch {
    return json({ ok: true, results7d: null }, 200);
  }
}
