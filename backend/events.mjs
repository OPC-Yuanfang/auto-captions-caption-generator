// The analytics event sink. The pages' track() helper (lib/events.ts) posts
// short scalar-only records { name, path, ts, ...props } to
// POST /api/_site/events with sendBeacon; the Worker stores them in the
// environment's own D1 table shipsite_events. A plain GET answers a line of
// text (no raw JSON to a visitor's click).
const MAX_BODY = 4000;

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
  const props = {};
  if (body && typeof body === "object") {
    for (const [k, v] of Object.entries(body)) {
      if (k === "name" || k === "path" || k === "ts") continue;
      if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
        props[k.slice(0, 40)] = String(v).slice(0, 120);
      }
    }
  }
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  try {
    await env.DB
      .prepare("INSERT INTO shipsite_events (name, path, props, ip, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(name, path, JSON.stringify(props), ip, ts)
      .run();
  } catch {
    return json({ error: "storage_failed" }, 500);
  }
  return json({ ok: true });
}
