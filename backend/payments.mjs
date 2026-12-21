// Waffo payment wiring (conversion step 7): /api/pay/status, /api/pay/checkout,
// /api/pay/return, /api/pay/webhook, /api/pay/plan.
//
// Rules this file follows (plan: owner-accounts.md, payments):
// - The Worker picks its keys by the environment it runs in
//   (SHIPSITE_ENVIRONMENT preview -> test, production -> live), never by which
//   keys it finds. Preview charges with the test store; production charges for
//   real with the live keys.
// - Secrets are never logged and never echoed in a response.
// - An opaque order (bound to the buyer cookie, project, store, tier, period,
//   approved amount and currency) is persisted in D1 BEFORE the redirect to the
//   hosted checkout.
// - Granting is atomic and idempotent, keyed by store + mode + order id, shared
//   by the signed webhook and the bounded return check. Pending, refunded,
//   mismatched or unverifiable orders stay ungranted.
// - Products are found by the metadata the store setup tagged them with
//   (shipsite_project_id + shipsite_tier_id), never by hard-coded ids.
import { WaffoPancake, verifyWebhook } from "@waffo/pancake-ts";

// Demand catalog tiers (plan pricing contract). Amounts are USD display
// strings; the pro intro is the platform's own trial cycle: $1 first month
// (trialAmount) with a 30-day trial on the product.
export const TIERS = {
  "pro": { tier: "pro", period: "monthly", amount: "7.00", trialAmount: "1.00", trialDays: 30 },
  "pro-annual": { tier: "pro", period: "yearly", amount: "70.00" },
  "max": { tier: "max", period: "monthly", amount: "15.00" },
  "max-annual": { tier: "max", period: "yearly", amount: "150.00" },
};
const TIER_IDS = Object.keys(TIERS);

function modeFor(env) {
  return env.SHIPSITE_ENVIRONMENT === "preview" ? "test" : "live";
}

function credentialsFor(env, mode) {
  return mode === "test"
    ? { merchantId: env.PAYMENT_TEST_MERCHANT_ID, privateKey: env.PAYMENT_TEST_PRIVATE_KEY }
    : { merchantId: env.PAYMENT_MERCHANT_ID, privateKey: env.PAYMENT_PRIVATE_KEY };
}

export function keysBound(env) {
  const { merchantId, privateKey } = credentialsFor(env, modeFor(env));
  return Boolean(merchantId && privateKey);
}

let clientCache = new WeakMap();
function clientFor(env, mode) {
  const key = mode === "test" ? "test" : "live";
  let client = clientCache.get(env)?.[key];
  if (client) return client;
  const { merchantId, privateKey } = credentialsFor(env, mode);
  if (!merchantId || !privateKey) return null;
  client = new WaffoPancake({ merchantId, privateKey });
  const per = clientCache.get(env) ?? {};
  per[key] = client;
  clientCache.set(env, per);
  return client;
}

// Waffo stores some metadata fields as JSON strings (SubscriptionProduct.metadata
// and SubscriptionOrder.metadata are GraphQL String). Normalize both shapes.
function parseMeta(value) {
  if (!value) return {};
  if (typeof value === "object") return value;
  try { return JSON.parse(value) ?? {}; } catch { return {}; }
}

// Store products tagged for this project, looked up by metadata. Cached for
// the isolate's life; a fresh deploy or a store change picks them up on the
// next cold start.
let productCache = { at: 0, byTier: null };
async function productsByTier(env, mode) {
  const now = Date.now();
  if (productCache.byTier && now - productCache.at < 5 * 60_000) return productCache.byTier;
  const client = clientFor(env, mode);
  if (!client) return null;
  // client.graphql.query resolves to the full GraphQL envelope: { data: {...} }.
  const raw = await client.graphql.query({
    query: `query($store: String!) { subscriptionProducts(storeId: $store, limit: 100) {
      id status name billingPeriod metadata prices { currency priceInfo { amount trialAmount } }
    } }`,
    variables: { store: env.WAFFO_STORE_ID },
  });
  const list = raw?.data?.subscriptionProducts ?? raw?.subscriptionProducts ?? [];
  const project = env.SHIPSITE_PROJECT_ID;
  const byTier = {};
  for (const p of list) {
    const meta = parseMeta(p?.metadata);
    if (!meta.shipsite_tier_id || meta.shipsite_project_id !== project) continue;
    const status = typeof p?.status === "string" ? p.status.toLowerCase() : "";
    if (status && !["active", "published"].includes(status)) continue;
    const period = typeof p?.billingPeriod === "string" ? p.billingPeriod.toLowerCase() : "";
    if (period && (period.includes("month") === false && !/year|annual/.test(period))) continue;
    const usd = (p?.prices ?? []).find((x) => String(x?.currency).toUpperCase() === "USD");
    const amount = Number(usd?.priceInfo?.amount ?? NaN);
    if (!Number.isFinite(amount)) continue;
    // Plans key by tier + period: "pro-annual" is tier "pro", period "yearly",
    // so match every TIERS entry against the product's own tag, not the meta
    // tier alone (that would only ever resolve the monthly products).
    for (const [planId, def] of Object.entries(TIERS)) {
      if (def.tier !== meta.shipsite_tier_id) continue;
      if (def.period === "monthly" ? !/month/.test(period) : !/year|annual/.test(period)) continue;
      if (amount !== Number(def.amount)) continue;
      byTier[planId] = { id: p.id, amount, trialAmount: Number(usd?.priceInfo?.trialAmount ?? 0) || null };
      break;
    }
  }
  productCache = { at: now, byTier };
  return byTier;
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } });
}

function siteOrigin(env, requestUrl) {
  const configured = env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/+$/, "");
  return new URL(requestUrl).origin;
}

const BUYER_COOKIE = "accg_buyer";
function buyerFrom(request) {
  const cookie = request.headers.get("Cookie") ?? "";
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${BUYER_COOKIE}=([A-Za-z0-9_-]{16,64})`));
  return m ? m[1] : null;
}
function buyerCookieHeader(value) {
  return `${BUYER_COOKIE}=${value}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`;
}

// Orders: one row per Waffo order id, persisted before the checkout redirect.
async function ensureOrderTables(db) {
  // D1's exec cannot parse multi-statement literals reliably; batch instead.
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS pay_orders (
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
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS pay_grants (
      grant_key TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      buyer TEXT NOT NULL,
      tier TEXT NOT NULL,
      amount_usd TEXT,
      granted_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS pay_entitlements (
      buyer TEXT PRIMARY KEY,
      tier TEXT NOT NULL,
      order_id TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
  ]);
}

async function recordOrder(db, row) {
  await db.prepare(
    `INSERT INTO pay_orders (order_id, store_id, mode, project_id, tier, period, amount_usd, currency, buyer, session_id, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')
     ON CONFLICT(order_id) DO UPDATE SET status = 'pending', session_id = COALESCE(excluded.session_id, pay_orders.session_id)`
  ).bind(row.orderId, row.storeId, row.mode, row.projectId, row.tier, row.period, row.amountUsd, row.currency, row.buyer, row.sessionId ?? null).run();
}

// The atomic idempotent grant, shared by webhook and return. Returns true only
// for the caller that won the insert (store + mode + order id is the key).
async function grantOnce(db, { orderId, storeId, mode, buyer, tier, amountUsd }) {
  const key = `${storeId}|${mode}|${orderId}`;
  const result = await db.prepare(
    `INSERT OR IGNORE INTO pay_grants (grant_key, order_id, buyer, tier, amount_usd, granted_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).bind(key, orderId, buyer, tier, amountUsd ?? null, new Date().toISOString()).run();
  if (!result.meta?.changes) return false;
  await db.prepare(
    `INSERT INTO pay_entitlements (buyer, tier, order_id, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(buyer) DO UPDATE SET tier = excluded.tier, order_id = excluded.order_id, updated_at = excluded.updated_at`
  ).bind(buyer, tier, orderId, new Date().toISOString()).run();
  return true;
}

async function revokeOrder(db, { orderId, storeId, mode }) {
  const key = `${storeId}|${mode}|${orderId}`;
  const row = await db.prepare(`SELECT buyer FROM pay_grants WHERE grant_key = ?`).bind(key).first();
  if (!row?.buyer) return;
  await db.prepare(`DELETE FROM pay_grants WHERE grant_key = ?`).bind(key).run();
  await db.prepare(`DELETE FROM pay_entitlements WHERE buyer = ? AND order_id = ?`).bind(row.buyer, orderId).run();
}

// Verify a settled order server-side before granting: the exact original order,
// this store and project, the expected tier, the expected amount, USD.
function verifyOrderForTier(order, tierDef, env) {
  // SubscriptionOrderStatus: Active is the settled, first-payment-succeeded state.
  const status = typeof order?.status === "string" ? order.status.toLowerCase() : "";
  if (status !== "active") return `unverified_status:${status || "none"}`;
  const meta = parseMeta(order?.metadata);
  const productMeta = parseMeta(order?.subscriptionProduct?.metadata);
  if (meta.shipsite_project_id && meta.shipsite_project_id !== env.SHIPSITE_PROJECT_ID) return "project_mismatch";
  if (meta.shipsite_tier_id && meta.shipsite_tier_id !== tierDef.tier) return "tier_mismatch";
  if (productMeta.shipsite_project_id && productMeta.shipsite_project_id !== env.SHIPSITE_PROJECT_ID) return "project_mismatch";
  if (productMeta.shipsite_tier_id && productMeta.shipsite_tier_id !== tierDef.tier) return "tier_mismatch";
  if (String(order?.currency ?? "").toUpperCase() !== "USD") return "currency_mismatch";
  const period = String(order?.billingPeriod ?? "").toLowerCase();
  if (period && (tierDef.period === "monthly" ? !/month/.test(period) : !/year|annual/.test(period))) return "period_mismatch";
  const allowed = new Set([Number(tierDef.amount)]);
  if (tierDef.trialAmount) allowed.add(Number(tierDef.trialAmount));
  const charges = [
    Number(order?.priceSnapshot?.regularPhase?.amount ?? NaN),
    Number(order?.priceSnapshot?.firstPeriod?.amount ?? NaN),
  ].filter((x) => Number.isFinite(x));
  if (!charges.length || !charges.every((a) => allowed.has(a))) {
    return `amount_mismatch:${order?.priceSnapshot?.regularPhase?.amount ?? "?"}/${order?.priceSnapshot?.firstPeriod?.amount ?? "?"}`;
  }
  return null;
}

async function retrieveOrder(client, orderId) {
  const data = await client.graphql.query({
    query: `query($id: String!) { subscriptionOrder(id: $id) {
      id status currency billingPeriod testMode
      metadata
      subscriptionProduct { id metadata }
      priceSnapshot { currency regularPhase { amount days } firstPeriod { amount days } }
    } }`,
    variables: { id: orderId },
  });
  return data?.data?.subscriptionOrder ?? data?.subscriptionOrder ?? null;
}

// ---------------------------------------------------------------------------
// GET /api/pay/status — {"keysBound": bool, "mode": "live"|"test", ...}
export async function handlePayStatus(request, env) {
  const mode = modeFor(env);
  let lookupError = null;
  const byTier = keysBound(env)
    ? await productsByTier(env, mode).catch((e) => { lookupError = String(e?.message ?? e); return null; })
    : null;
  const products = {};
  for (const id of TIER_IDS) products[id] = byTier?.[id]?.id ?? null;
  return json({
    keysBound: keysBound(env),
    mode,
    ready: keysBound(env) && TIER_IDS.every((id) => products[id]),
    provider: env.PAYMENT_PROVIDER ?? "waffo",
    project: env.SHIPSITE_PROJECT_ID,
    products,
  });
}

// ---------------------------------------------------------------------------
// GET|POST /api/pay/checkout?plan=<tier> — create a Waffo checkout session,
// persist the opaque order, return the hosted checkout page (302 for a
// browser, JSON with the URL otherwise). Never a 404 for a known tier.
export async function handlePayCheckout(request, env) {
  const url = new URL(request.url);
  const mode = modeFor(env);
  const wantsHtml = (request.headers.get("Accept") ?? "").includes("text/html");
  const bad = (status, error, message) =>
    wantsHtml
      ? new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } })
      : json({ error, message }, status);

  if (!keysBound(env)) return bad(503, "payment_not_configured", "Payments are not set up on this site yet.");
  const plan = (url.searchParams.get("plan") ?? "").trim();
  if (!TIER_IDS.includes(plan)) return bad(400, "unknown_plan", `Unknown plan. Choose one of: ${TIER_IDS.join(", ")}.`);
  const tierDef = TIERS[plan];

  const client = clientFor(env, mode);
  if (!client) return bad(503, "payment_not_configured", "Payments are not set up on this site yet.");
  const byTier = await productsByTier(env, mode).catch(() => null);
  const product = byTier?.[plan];
  if (!product) return bad(503, "product_missing", "This plan is not available yet.");

  const origin = siteOrigin(env, request.url);
  const buyer = buyerFrom(request) ?? crypto.randomUUID().replace(/-/g, "");
  const orderId = `ord_${crypto.randomUUID().replace(/-/g, "")}`;
  let session;
  try {
    session = await client.checkout.createSession({
      productId: product.id,
      currency: "USD",
      successUrl: `${origin}/api/pay/return?order=${orderId}`,
      withTrial: Boolean(tierDef.trialAmount),
      metadata: {
        shipsite_project_id: env.SHIPSITE_PROJECT_ID,
        shipsite_tier_id: tierDef.tier,
        shipsite_period: tierDef.period,
        shipsite_order_id: orderId,
      },
      orderMerchantExternalId: orderId,
    });
  } catch (error) {
    console.warn(`pay-checkout-failed:${error?.status ?? "no_status"}:${String(error?.message ?? "error").slice(0, 200)}`);
    return bad(502, "checkout_failed", "The checkout could not be started. Please try again.");
  }

  await ensureOrderTables(env.DB);
  await recordOrder(env.DB, {
    orderId, storeId: env.WAFFO_STORE_ID, mode,
    projectId: env.SHIPSITE_PROJECT_ID, tier: tierDef.tier, period: tierDef.period,
    amountUsd: tierDef.amount, currency: "USD", buyer, sessionId: session.sessionId,
  });

  const setCookie = { "Set-Cookie": buyerCookieHeader(buyer) };
  if (wantsHtml) return new Response(null, { status: 302, headers: { Location: session.checkoutUrl, "Cache-Control": "no-store", ...setCookie } });
  return json({ checkoutUrl: session.checkoutUrl, orderId, mode }, 200, setCookie);
}

// ---------------------------------------------------------------------------
// GET /api/pay/return — the buyer is back from the hosted checkout. Retrieve
// the exact original order server-side with this mode's credentials, verify
// every binding, then take the atomic grant. The settled webhook grants the
// same way; whoever runs first wins, the other becomes a no-op.
export async function handlePayReturn(request, env) {
  const url = new URL(request.url);
  const mode = modeFor(env);
  const origin = siteOrigin(env, request.url);
  const orderId = url.searchParams.get("order") ?? url.searchParams.get("orderId") ?? url.searchParams.get("session_id") ?? "";
  const back = (flag) => new Response(null, {
    status: 302,
    headers: { Location: `${origin}/?checkout=${flag}${orderId ? `&order=${encodeURIComponent(orderId)}` : ""}`, "Cache-Control": "no-store" },
  });
  if (!orderId || !env.DB || !keysBound(env)) return back("cancel");
  const buyer = buyerFrom(request);
  const client = clientFor(env, mode);
  let order = null;
  try { order = await retrieveOrder(client, orderId); } catch (error) {
    console.warn(`pay-return-retrieve-failed:${String(error?.message ?? "error").slice(0, 200)}`);
  }
  if (!order) return back("pending");

  await ensureOrderTables(env.DB);
  const row = await env.DB.prepare(`SELECT tier, buyer, project_id, store_id FROM pay_orders WHERE order_id = ?`).bind(orderId).first();
  if (!row) return back("cancel");
  if (row.project_id !== env.SHIPSITE_PROJECT_ID || row.store_id !== env.WAFFO_STORE_ID) return back("cancel");
  const tierDef = TIERS[row.tier];
  if (!tierDef) return back("cancel");
  const mismatch = verifyOrderForTier(order, tierDef, env);
  if (mismatch) {
    console.warn(`pay-return-mismatch:${orderId}:${mismatch}`);
    return back("pending");
  }
  // A buyer whose cookie was lost between checkout and return: fall back to
  // the order's own recorded buyer, so the grant is never orphaned.
  const grantBuyer = buyer ?? row.buyer;
  await grantOnce(env.DB, {
    orderId, storeId: env.WAFFO_STORE_ID, mode, buyer: grantBuyer, tier: tierDef.tier,
    amountUsd: String(order?.priceSnapshot?.firstPeriod?.amount ?? order?.priceSnapshot?.regularPhase?.amount ?? tierDef.amount),
  });
  await env.DB.prepare(`UPDATE pay_orders SET status = 'completed' WHERE order_id = ?`).bind(orderId).run();
  const headers = grantBuyer !== buyer && grantBuyer ? { "Set-Cookie": buyerCookieHeader(grantBuyer) } : {};
  return new Response(null, { status: 302, headers: { Location: `${origin}/?checkout=success&order=${encodeURIComponent(orderId)}`, "Cache-Control": "no-store", ...headers } });
}

// ---------------------------------------------------------------------------
// POST /api/pay/webhook — Waffo calls this on payment and refund events. The
// signature is verified with Waffo's key (verifyWebhook) before anything is
// trusted; grant and revoke share grantOnce/revokeOrder with the return path.
export async function handlePayWebhook(request, env) {
  const mode = modeFor(env);
  const raw = await request.text();
  const signature = request.headers.get("X-Waffo-Signature") ?? request.headers.get("X-Signature") ?? request.headers.get("X-Webhook-Signature") ?? "";
  let event;
  try {
    const options = {};
    if (env.WAFFO_WEBHOOK_PUBLIC_KEY) {
      options.publicKeys = mode === "test"
        ? { test: env.WAFFO_WEBHOOK_PUBLIC_KEY, prod: env.WAFFO_WEBHOOK_PUBLIC_KEY }
        : { prod: env.WAFFO_WEBHOOK_PUBLIC_KEY };
    }
    event = verifyWebhook(raw, signature, options);
  } catch (error) {
    console.warn(`pay-webhook-verify-failed:${String(error?.message ?? "error").slice(0, 120)}`);
    return json({ error: "invalid_signature" }, 400);
  }
  const type = event?.type ?? "";
  const data = event?.data ?? {};
  const orderId = data?.orderId ?? data?.orderMerchantExternalId ?? "";
  if (!orderId || !env.DB) return json({ received: true });

  await ensureOrderTables(env.DB);
  const row = await env.DB.prepare(`SELECT tier, buyer, project_id, store_id, mode, amount_usd FROM pay_orders WHERE order_id = ?`).bind(orderId).first();

  if (String(type).includes("refund") || String(type).includes("cancel")) {
    if (row) await revokeOrder(env.DB, { orderId, storeId: env.WAFFO_STORE_ID, mode });
    return json({ received: true });
  }
  if (!String(type).includes("completed") && !String(type).includes("succeeded")) return json({ received: true, ignored: type });

  // The tier comes from the order row this checkout persisted; a webhook for
  // an order we never opened is left ungranted.
  const tierId = row?.tier ?? (data?.metadata?.shipsite_tier_id ?? data?.productMetadata?.shipsite_tier_id ?? "");
  if (!TIERS[tierId]) { console.warn(`pay-webhook-unknown-order:${orderId}`); return json({ received: true }); }
  const buyer = row.buyer;
  if (!buyer) return json({ received: true });

  const probe = { ...TIERS[tierId] };
  // The event carries the settled order's own fields; present them in the
  // SubscriptionOrder shape verifyOrderForTier reads (status Active, snapshot).
  const mismatch = verifyOrderForTier({
    status: "active",
    currency: data?.currency,
    billingPeriod: data?.billingPeriod,
    metadata: data?.metadata,
    subscriptionProduct: data?.subscriptionProduct ?? { metadata: data?.productMetadata },
    priceSnapshot: data?.priceSnapshot ?? {
      currency: data?.currency,
      regularPhase: { amount: data?.originalPayment?.total },
      firstPeriod: { amount: data?.total ?? data?.originalPayment?.total },
    },
  }, probe, env);
  if (mismatch) { console.warn(`pay-webhook-mismatch:${orderId}:${mismatch}`); return json({ received: true }); }

  await grantOnce(env.DB, {
    orderId, storeId: env.WAFFO_STORE_ID, mode, buyer, tier: TIERS[tierId].tier,
    amountUsd: String(data?.total ?? data?.originalPayment?.total ?? row.amount_usd ?? ""),
  });
  await env.DB.prepare(`UPDATE pay_orders SET status = 'completed' WHERE order_id = ?`).bind(orderId).run();
  return json({ received: true });
}

// ---------------------------------------------------------------------------
// GET /api/pay/plan — what the tool page asks to light the paid badge.
export async function handlePayPlan(request, env) {
  const buyer = buyerFrom(request);
  let headers = {};
  if (!buyer) {
    const fresh = crypto.randomUUID().replace(/-/g, "");
    headers = { "Set-Cookie": buyerCookieHeader(fresh) };
  }
  let paid = null;
  if (buyer && env.DB) {
    const row = await env.DB.prepare(`SELECT tier FROM pay_entitlements WHERE buyer = ?`).bind(buyer).first().catch(() => null);
    if (row?.tier) paid = { tier: row.tier, paid: true };
  }
  return json(
    { paid: Boolean(paid), tier: paid?.tier ?? null, keysBound: keysBound(env), mode: modeFor(env) },
    200,
    headers
  );
}

// ---------------------------------------------------------------------------
// Router for /api/pay/* — worker.mjs hands every /api/pay path here and this
// dispatches to the route handlers above.
export async function handlePay(request, env) {
  const pathname = new URL(request.url).pathname.replace(/\/+$/, "") || "/api/pay";
  if (pathname === "/api/pay" || pathname === "/api/pay/status") return handlePayStatus(request, env);
  if (pathname === "/api/pay/checkout") return handlePayCheckout(request, env);
  if (pathname === "/api/pay/return") return handlePayReturn(request, env);
  if (pathname === "/api/pay/webhook") return handlePayWebhook(request, env);
  if (pathname === "/api/pay/plan") return handlePayPlan(request, env);
  return json({ error: "not_found", message: "Unknown /api/pay route." }, 404);
}
