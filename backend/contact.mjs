// The contact form's backend. The page's form posts JSON
// { email, message } to POST /api/_site/contact; the Worker stores it in
// the environment's own D1 database (table shipsite_contact_messages) and
// answers JSON the page's status line reads. A plain GET answers the page
// (no raw JSON to a visitor's click).
const MAX_EMAIL = 254;
const MAX_MESSAGE = 5000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function handleContact(request, env) {
  if (request.method === "GET") {
    return new Response("This address receives the contact form's submissions.", {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  if (request.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }
  if (!env.DB) return json({ error: "storage_not_configured" }, 500);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json", message: "The message could not be read. Please try again." }, 400);
  }
  const name = String(body?.name ?? "").trim().slice(0, 200);
  const email = String(body?.email ?? "").trim();
  const message = String(body?.message ?? "").trim();
  if (!EMAIL_RE.test(email) || email.length > MAX_EMAIL) {
    return json({ error: "invalid_email", message: "Please enter a valid email address so we can reply." }, 400);
  }
  if (!message || message.length > MAX_MESSAGE) {
    return json({ error: "invalid_message", message: "Please write a message of 1 to 5000 characters." }, 400);
  }

  // A light per-IP rate limit: five submissions an hour is generous for a
  // human and keeps one address from filling the table.
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const windowStart = Date.now() - 3600_000;
  try {
    const recent = await env.DB
      .prepare("SELECT COUNT(*) AS n FROM shipsite_contact_messages WHERE json_extract(payload, '$.ip') = ? AND created_at > ?")
      .bind(ip, windowStart)
      .first();
    if ((recent?.n ?? 0) >= 5) {
      return json({ error: "rate_limited", message: "You have sent several messages recently. Please try again in a little while." }, 429);
    }
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    const id = "msg_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    const payload = JSON.stringify({
      name,
      email,
      message,
      ip,
      user_agent: (request.headers.get("User-Agent") ?? "").slice(0, 300),
    });
    const result = await env.DB
      .prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)")
      .bind(id, new URL(request.url).pathname, payload, Date.now())
      .run();
    return json({ ok: true, id, message: "Message received — we will reply to your email." });
  } catch (error) {
    console.error("contact-store-failed:", error?.message ?? error);
    return json({ error: "storage_failed", message: "The message could not be stored. Please try again in a moment." }, 500);
  }
}
