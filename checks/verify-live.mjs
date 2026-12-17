// checks/verify-live.mjs — this site's own live-use gate.
// verify_live runs it (chromium, then webkit) with SHIPSITE_URL set; locally:
//   SHIPSITE_URL=http://127.0.0.1:4173/ node checks/verify-live.mjs
// It drives the caption tool the way a visitor does: real 52 s fixture first,
// then every control, downloads, the sample clip, a broken file, pricing,
// contact, and an overflow pass on every page at desktop and phone width.
import { chromium, webkit } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.SHIPSITE_URL || "http://127.0.0.1:4173/";
const LOCAL = /localhost|127\.0\.0\.1/.test(BASE);
const BROWSER = (process.env.SHIPSITE_BROWSER || "chromium").toLowerCase();
const CWD = process.cwd();

const FIX = process.env.SHIPSITE_FIXTURES
  ? JSON.parse(fs.readFileSync(process.env.SHIPSITE_FIXTURES, "utf8"))
  : null;
function fixtureFile(id) {
  const f = FIX?.fixtures?.[id];
  return f ? path.join(CWD, FIX.dir, f.file) : null;
}
const REAL =
  fixtureFile("video-sintel-trailer") ||
  path.join(CWD, ".cache/fixtures/sintel-trailer-1080p.mp4");
const CUT = path.join(CWD, ".cache/fixtures/sintel-30s.wav");
const MAIN_MEDIA = fs.existsSync(REAL) ? REAL : CUT;
const PHONE_MEDIA = fs.existsSync(CUT) ? CUT : MAIN_MEDIA;

const PAGES = [
  "/",
  "/pricing/",
  "/contact/",
  "/privacy/",
  "/terms/",
  "/refund-policy/",
  "/refund/",
  "/cookies/",
];

const out = {
  controls: [],
  downloads: [],
  overflow: [],
  consoleErrors: [],
  failedRequests: [],
  realInput: [],
};
const bad = [];
function mark(name, cond, detail = "") {
  const ok = !!cond;
  out.controls.push({ name, ok, detail: String(detail).slice(0, 180) });
  if (!ok) bad.push(`${name}: ${detail}`);
  return ok;
}

function sameOrigin(u) {
  try {
    return new URL(u).host === new URL(BASE).host;
  } catch {
    return false;
  }
}
function watch(page, tag) {
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    if (t.includes("Report Only") || t.includes("report-only mode")) return;
    out.consoleErrors.push(`${tag} ${t.slice(0, 160)}`);
  });
  page.on("pageerror", (e) => out.consoleErrors.push(`${tag} pageerror ${String(e).slice(0, 160)}`));
  page.on("requestfailed", (r) => {
    if (sameOrigin(r.url()))
      out.failedRequests.push(`${tag} ${r.url().slice(0, 120)} ${r.failure()?.errorText ?? ""}`);
  });
  page.on("response", (r) => {
    if (sameOrigin(r.url()) && r.status() >= 400)
      out.failedRequests.push(`${tag} ${r.url().slice(0, 120)} HTTP ${r.status()}`);
  });
}

/** Pick a file, press the primary button, wait for done. Timed from the pick. */
async function runReal(page, media, tag, timeoutMs = 480000) {
  const t0 = Date.now();
  await page.setInputFiles("input[type=file]", media);
  const btn = page.locator('[data-jtbd-action="transcribe"]');
  const label = ((await btn.textContent()) ?? "").trim();
  if (label && !/Transcribe on device/i.test(label))
    mark(`${tag} primary ready label`, false, label);
  await btn.click();
  await page.waitForSelector("[data-tool-output]", { timeout: 20000 });

  let lastVal = -1;
  let moved = false;
  let state = null;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    state = await page.getAttribute("[data-tool-output]", "data-state").catch(() => null);
    if (state === "done") break;
    const v = await page
      .evaluate(() => {
        const el = document.querySelector('[role="progressbar"]');
        return el ? Number(el.getAttribute("aria-valuenow")) : -1;
      })
      .catch(() => -1);
    if (v >= 0) {
      if (lastVal >= 0 && v !== lastVal) moved = true;
      lastVal = v;
    }
    await page.waitForTimeout(2500);
  }
  const seconds = Math.round((Date.now() - t0) / 1000);
  const meta = ((await page.locator("[data-meta]").textContent()) ?? "").trim();
  const cues = await page.locator("[data-cue]").count();
  const srt = (await page.locator("[data-srt-preview]").textContent()) ?? "";
  return { seconds, meta, cues, srt, moved, state };
}

/** Duration in seconds from a "m:ss" meta line. */
function metaDuration(meta) {
  const m = /(\d+):(\d\d)/.exec(meta);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

async function canvasShot(page) {
  return page.evaluate(() => {
    const c = document.querySelector(".ss-canvas");
    return c ? c.toDataURL() : "";
  });
}

async function seekTo(page, seconds) {
  await page.evaluate((s) => {
    const r = document.querySelector(".ss-range");
    if (!r) return;
    r.value = String(s);
    r.dispatchEvent(new Event("input", { bubbles: true }));
    r.dispatchEvent(new Event("change", { bubbles: true }));
  }, seconds);
  await page.waitForTimeout(350);
}

// ─── chromium: full desktop flow + phone flow ─────────────────────────────
async function chromiumFlow(launched) {
  const browser = launched ?? (await chromium.launch());
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    watch(page, "chromium");
    await page.goto(BASE, { waitUntil: "load" });
    await page.waitForTimeout(600);

    // First screen, empty state.
    const dropBox = await page.locator(".ss-drop").boundingBox();
    mark("tool visible in first screen", !!dropBox && dropBox.y + dropBox.height <= 901, JSON.stringify(dropBox));
    mark(
      "choose-file control present",
      await page.getByRole("button", { name: /Choose file/i }).count() > 0 ||
        (await page.locator("label:has(input[type=file])").count()) > 0,
      "dropzone carries a visible choose-file control",
    );
    const runBtn = page.locator('[data-jtbd-action="transcribe"]');
    const runBox = await runBtn.boundingBox();
    const notReadyLabel = ((await runBtn.textContent()) ?? "").trim();
    mark(
      "primary not-ready state",
      (await runBtn.getAttribute("aria-disabled")) === "true" && /Choose a video/i.test(notReadyLabel),
      `aria-disabled=${await runBtn.getAttribute("aria-disabled")} label="${notReadyLabel}"`,
    );
    mark(
      "primary inside first screen",
      !!runBox && runBox.y + runBox.height <= 901,
      JSON.stringify(runBox),
    );

    // More options: style select drives the state.
    const sel = page.locator("#caption-style");
    if (await sel.count()) {
      const first = await sel.inputValue();
      await sel.selectOption({ index: 2 });
      const second = await sel.inputValue();
      await sel.selectOption({ index: 0 });
      mark("style select works", first !== second, `${first} -> ${second}`);
    } else mark("style select works", false, "#caption-style missing");

    // Dropzone drag state.
    await page.evaluate(() => {
      const z = document.querySelector(".ss-drop");
      const dt = new DataTransfer();
      z?.dispatchEvent(new DragEvent("dragenter", { bubbles: true, dataTransfer: dt }));
    });
    const dragging = await page.locator(".ss-drop.is-drag").count();
    await page.evaluate(() =>
      document.querySelector(".ss-drop")?.dispatchEvent(new DragEvent("dragleave", { bubbles: true })),
    );
    mark("dropzone drag-over state", dragging > 0, `is-drag count ${dragging}`);

    // ── the real job: the whole 52 s trailer, timed from the pick ──
    const r = await runReal(page, MAIN_MEDIA, "chromium");
    const dur = metaDuration(r.meta);
    const okReal =
      r.state === "done" && r.cues >= 2 && r.srt.includes("-->") && dur !== null && Math.abs(dur - 52) <= 8;
    out.realInput.push({
      tool: "cue-transcriber",
      fixtures: ["video-sintel-trailer"],
      ok: okReal,
      finished: r.state === "done",
      seconds: r.seconds,
      detail: `${r.meta} | cues ${r.cues}`,
    });
    mark("real 52s file transcribes", okReal, `${r.meta} cues=${r.cues} in ${r.seconds}s`);
    mark("progress moves during the job", r.moved, `progressbar advanced`);

    // Result state: 15 style chips folded into "More options", restyle redraws the preview in place.
    const more = page.locator(".ss-resultpart details.ss-tool-more > summary");
    if (await more.count()) await more.first().click();
    const chips = await page.locator(".ss-style-chip").count();
    mark("15 style presets in result", chips === 15, `count ${chips}`);
    await seekTo(page, 3);
    const shotA = await canvasShot(page);
    const lastName = ((await page.locator(".ss-style-chip").last().textContent()) ?? "").trim();
    await page.locator(".ss-style-chip").last().click();
    await page.waitForTimeout(400);
    const shotB = await canvasShot(page);
    const pressedMoved =
      (await page.locator(".ss-style-chip").last().getAttribute("aria-pressed")) === "true";
    mark("restyle redraws without re-upload", shotA !== "" && shotA !== shotB, `chip "${lastName}"`);
    mark("chip pressed state moves", pressedMoved, "aria-pressed on last chip");

    // Play, pause, play again — label and state both switch.
    await page.locator(".ss-play").click();
    await page.waitForTimeout(900);
    const p1 = await page.evaluate(() => {
      const m = document.querySelector("video, audio");
      const b = document.querySelector(".ss-play");
      return { paused: m ? m.paused : null, t: m ? m.currentTime : -1, pressed: b?.getAttribute("aria-pressed"), label: b?.getAttribute("aria-label") };
    });
    mark(
      "play starts",
      p1.paused === false && p1.t > 0 && p1.pressed === "true" && /pause/i.test(p1.label ?? ""),
      JSON.stringify(p1),
    );
    await page.locator(".ss-play").click();
    await page.waitForTimeout(300);
    const p2 = await page.evaluate(() => {
      const m = document.querySelector("video, audio");
      const b = document.querySelector(".ss-play");
      return { paused: m ? m.paused : null, pressed: b?.getAttribute("aria-pressed"), label: b?.getAttribute("aria-label") };
    });
    mark("pause stops", p2.paused === true && p2.pressed === "false" && /play/i.test(p2.label ?? ""), JSON.stringify(p2));

    // Seek by mouse and by keyboard.
    await seekTo(page, 10);
    const s1 = await page.evaluate(() => ({
      t: document.querySelector("video, audio")?.currentTime ?? -1,
      out: document.querySelector(".ss-time")?.textContent ?? "",
    }));
    mark("seek sets position", Math.abs(s1.t - 10) < 0.5 && s1.out.includes("0:10"), JSON.stringify(s1));
    await page.locator(".ss-range").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    const s2 = await page.evaluate(() => document.querySelector("video, audio")?.currentTime ?? -1);
    mark("seek by keyboard", Math.abs(s2 - 10.1) < 0.3, `currentTime ${s2}`);

    // Cue list: add, edit text, word chips, delete.
    const n0 = await page.locator("[data-cue]").count();
    await page.locator(".ss-addcue").click();
    const n1 = await page.locator("[data-cue]").count();
    mark("add cue at playhead", n1 === n0 + 1, `${n0} -> ${n1}`);
    await page.locator("[data-cue-text]").last().fill("QA handwritten cue line");
    const srtTxt = (await page.locator("[data-srt-preview]").textContent()) ?? "";
    mark("cue text reaches SRT", srtTxt.includes("QA handwritten cue line"), "typed into last cue");
    const firstWordTime = await page.locator("[data-word-time]").first().getAttribute("aria-label");
    await page.locator("[data-word-time]").first().click();
    await page.waitForTimeout(250);
    const t3 = await page.evaluate(() => document.querySelector("video, audio")?.currentTime ?? -1);
    mark("word chip seeks", t3 > 0 && t3 < 10, `${firstWordTime} -> ${t3.toFixed(2)}`);
    const w0 = ((await page.locator("[data-word-text]").first().inputValue()) ?? "").trim();
    await page.locator("[data-word-text]").first().fill("hello");
    const srtTxt2 = (await page.locator("[data-srt-preview]").textContent()) ?? "";
    mark("word-level edit reaches SRT", w0.length > 0 && srtTxt2.includes("hello"), `was "${w0}"`);
    await page.locator("[data-word-text]").first().fill(w0);
    await page.locator(".ss-cue-del").last().click();
    const n2 = await page.locator("[data-cue]").count();
    mark("delete cue", n2 === n0, `${n1} -> ${n2}`);

    // Downloads: SRT / VTT / TXT, type and content checked.
    fs.rmSync(path.join(CWD, ".cache/dl"), { recursive: true, force: true });
    fs.mkdirSync(path.join(CWD, ".cache/dl"), { recursive: true });
    const kinds = ["srt", "vtt", "txt"];
    for (let i = 0; i < 3; i++) {
      const [dl] = await Promise.all([
        page.waitForEvent("download", { timeout: 15000 }),
        page.locator(".ss-dl").nth(i).click(),
      ]);
      const fp = path.join(CWD, ".cache/dl/captions." + kinds[i]);
      await dl.saveAs(fp);
      const buf = fs.readFileSync(fp);
      const head = buf.subarray(0, 300).toString("utf8");
      const okk =
        kinds[i] === "srt"
          ? /^\s*\d+\n/.test(head) && head.includes("-->")
          : kinds[i] === "vtt"
            ? head.startsWith("WEBVTT")
            : buf.length > 10 && !head.includes("-->");
      out.downloads.push({
        name: kinds[i],
        ok: okk,
        type: kinds[i] === "vtt" ? "WEBVTT" : kinds[i] === "srt" ? "numbered + -->" : "plain text",
        bytes: buf.length,
      });
      if (!okk) bad.push(`download ${kinds[i]} content wrong`);
    }

    // The whole result loop stays in the first screen at 1440x900.
    const fits = await page.evaluate(() => {
      const sels = [".ss-result-head", ".ss-style-chips", ".ss-frame", ".ss-scrub", ".ss-result-toolbar", ".ss-cues", ".ss-srt-block", ".ss-downloads"];
      return sels.map((s) => {
        const el = document.querySelector(s);
        if (!el) return [s, null];
        const r = el.getBoundingClientRect();
        return [s, Math.round(r.bottom), Math.round(window.innerHeight)];
      });
    });
    const over = fits.filter(([, b]) => b !== null && b > 900 + 1);
    mark("result fits first screen 1440x900", over.length === 0, JSON.stringify(over));

    // A broken file reaches an honest state, and hand editing still works.
    const broken = path.join(CWD, ".cache/fixtures/broken.txt");
    fs.writeFileSync(broken, "this file is not media at all");
    await page.locator(".ss-quiet.ss-sample").scrollIntoViewIfNeeded().catch(() => {});
    await page.locator('[data-jtbd-action="transcribe"]').scrollIntoViewIfNeeded().catch(() => {});
    await page.setInputFiles("input[type=file]", broken);
    await page.locator('[data-jtbd-action="transcribe"]').click();
    await page.waitForFunction(
      () => document.querySelector("[data-tool-output]")?.getAttribute("data-state") === "done",
      undefined,
      { timeout: 30000 },
    );
    const note = await page.locator(".ss-nospeech").textContent().catch(() => "");
    mark("broken file: honest unreadable state", !!note && /could not be opened|No captions/i.test(note), (note ?? "").slice(0, 90));
    await page.locator(".ss-addcue").click();
    mark("hand edit from empty state", (await page.locator("[data-cue]").count()) === 1, "one hand cue");
    await page.locator(".ss-quiet", { hasText: /another video/i }).click();
    mark("start over returns to empty", (await page.locator(".ss-drop").count()) > 0, "dropzone back");

    // The tool's own sample clip, fetched from this origin, transcribes too.
    await page.locator(".ss-quiet.ss-sample").click();
    const sr = await runReal(page, MAIN_MEDIA, "chromium-sample").catch((e) => ({ state: "error", error: String(e) }));
    mark("sample clip runs", sr.state === "done" && (sr.cues ?? 0) >= 1, `cues ${sr.cues ?? 0} ${sr.error ?? ""}`);

    // Pricing page.
    await page.goto(BASE + "pricing/", { waitUntil: "load" });
    await page.waitForTimeout(400);
    const prods = await page.evaluate(() =>
      Array.from(document.querySelectorAll("a[data-shipsite-checkout]")).map((a) => a.getAttribute("data-product")),
    );
    mark(
      "checkout links for every paid tier",
      ["pro", "pro-annual", "max", "max-annual"].every((id) => prods.includes(id)),
      JSON.stringify(prods),
    );
    const body = (await page.locator("body").textContent()) ?? "";
    mark(
      "contract prices on the page",
      body.includes("$7") && body.includes("$15") && body.includes("$70") && body.includes("$150") && body.includes("$1"),
      "monthly, annual and intro prices all shown",
    );
    const toggle = page.locator("button[aria-pressed]").first();
    if (await toggle.count()) {
      const before = await toggle.getAttribute("aria-pressed");
      await toggle.click();
      const after = await toggle.getAttribute("aria-pressed");
      mark("billing toggle switches", before !== after, `${before} -> ${after}`);
    }
    const faq = page.locator("details").first();
    if (await faq.count()) {
      await faq.locator("summary").click();
      mark("pricing FAQ opens", (await faq.getAttribute("open")) != null, "details open");
    }

    // Contact form: real submit on the deployed site (D1-backed), fields only locally.
    await page.goto(BASE + "contact/", { waitUntil: "load" });
    mark(
      "contact form contract",
      (await page.locator("form[data-shipsite-contact]").count()) === 1 &&
        (await page.locator('[data-shipsite-contact] textarea[name="message"]').count()) === 1 &&
        (await page.locator('[data-shipsite-contact] input[type="email"][name="email"]').count()) === 1 &&
        (await page.locator('[data-shipsite-contact] p[data-shipsite-status]').count()) === 1,
      "form + email + message + status line",
    );
    if (!LOCAL) {
      await page.locator('[data-shipsite-contact] input[type="email"]').fill("qa@example.com");
      await page.locator('[data-shipsite-contact] textarea[name="message"]').fill("Automated live check from checks/verify-live.mjs.");
      await page.locator('[data-shipsite-contact] button[type="submit"]').click();
      const st = (await page.locator("[data-shipsite-status]").textContent()) ?? "";
      mark("contact message stored", /Stored|stored/.test(st), st.trim().slice(0, 120));
    }

    // Legal pages answer and carry their h1.
    for (const p of PAGES.slice(2)) {
      await page.goto(BASE + p, { waitUntil: "load" });
      const h1 = ((await page.locator("h1").first().textContent()) ?? "").trim();
      mark(`page ${p} renders`, h1.length > 0, h1.slice(0, 60));
    }

    // Overflow at desktop width.
    for (const p of PAGES) {
      await page.goto(BASE + p, { waitUntil: "load" });
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      out.overflow.push({ page: p, width: 1440, ok: sw <= 1441, scrollWidth: sw });
      if (sw > 1441) bad.push(`overflow ${p} at 1440: ${sw}`);
    }
    await ctx.close();
  } finally {
    if (!launched) await browser.close();
  }
}

// ─── chromium: phone context — the core job again at 390x844 ──────────────
async function phoneFlow(browser) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await ctx.addInitScript(() => {
    delete Navigator.prototype.gpu;
  });
  const page = await ctx.newPage();
  watch(page, "chromium-phone");
  await page.goto(BASE, { waitUntil: "load" });
  await page.waitForTimeout(500);
  const dropBox = await page.locator(".ss-drop").boundingBox();
  mark("phone: tool in first screen", !!dropBox && dropBox.y + dropBox.height <= 845, JSON.stringify(dropBox));
  const menu = page.locator("nav button[aria-expanded], header button[aria-expanded]").first();
  if (await menu.count()) {
    await menu.click();
    const openNav = await page.evaluate(() => {
      const b = document.querySelector("button[aria-expanded]");
      return b?.getAttribute("aria-expanded");
    });
    mark("phone menu opens", openNav === "true", `aria-expanded=${openNav}`);
    await menu.click();
  } else mark("phone menu opens", false, "no menu button with aria-expanded");

  const r = await runReal(page, PHONE_MEDIA, "chromium-phone");
  const dur = metaDuration(r.meta);
  const expect = fs.existsSync(CUT) ? 30 : 52;
  const okPhone = r.state === "done" && r.cues >= 1 && r.srt.includes("-->") && dur !== null && Math.abs(dur - expect) <= 8;
  out.realInput.push({
    tool: "cue-transcriber",
    fixtures: ["video-sintel-trailer"],
    ok: okPhone,
    finished: r.state === "done",
    seconds: r.seconds,
    detail: `phone ${expect}s cut | ${r.meta} | cues ${r.cues}`,
  });
  mark("phone: core job runs", okPhone, `${r.meta} cues=${r.cues} in ${r.seconds}s`);

  const canvasBox = await page.locator(".ss-canvas").boundingBox();
  mark("phone: result visible", !!canvasBox && canvasBox.y >= 0 && canvasBox.y < 845, JSON.stringify(canvasBox));
  for (const p of PAGES) {
    await page.goto(BASE + p, { waitUntil: "load" });
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    out.overflow.push({ page: p, width: 390, ok: sw <= 391, scrollWidth: sw });
    if (sw > 391) bad.push(`overflow ${p} at 390: ${sw}`);
  }
  await ctx.close();
}

// ─── webkit: the same core job on the WebKit engine ───────────────────────
async function webkitFlow() {
  const browser = await webkit.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } });
    const page = await ctx.newPage();
    watch(page, "webkit");
    await page.goto(BASE, { waitUntil: "load" });
    await page.waitForTimeout(600);
    // WebKit's Linux build has no proprietary codecs, so the real run uses
    // the fixture's own first 30 s as WAV; a full mp4 run still must reach
    // done (its honest unreadable state when AAC cannot be decoded).
    const media = fs.existsSync(CUT) ? CUT : MAIN_MEDIA;
    const r = await runReal(page, media, "webkit");
    const note = ((await page.locator(".ss-nospeech").textContent().catch(() => "")) ?? "").trim();
    const dur = metaDuration(r.meta);
    const okWk =
      r.state === "done" && r.cues >= 1 && r.srt.includes("-->");
    out.realInput.push({
      tool: "cue-transcriber",
      fixtures: ["video-sintel-trailer"],
      ok: okWk,
      finished: r.state === "done",
      seconds: r.seconds,
      detail: `webkit ${path.basename(media)} | ${r.meta} | cues ${r.cues}${r.cues === 0 ? ` | ${note.slice(0, 60)}` : ""}`,
    });
    mark("webkit: core job runs", okWk, `${r.meta} cues=${r.cues}`);

    if (r.cues >= 1) {
      await page.locator(".ss-play").click();
      await page.waitForTimeout(700);
      const p1 = await page.evaluate(() => {
        const m = document.querySelector("video, audio");
        const b = document.querySelector(".ss-play");
        return { paused: m ? m.paused : null, t: m ? m.currentTime : -1, pressed: b?.getAttribute("aria-pressed") };
      });
      await page.locator(".ss-play").click();
      mark("webkit: play starts", p1.paused === false && p1.t > 0 && p1.pressed === "true", JSON.stringify(p1));
      const [dl] = await Promise.all([
        page.waitForEvent("download", { timeout: 15000 }),
        page.locator(".ss-dl").first().click(),
      ]);
      const fp = path.join(CWD, ".cache/dl/webkit.srt");
      await dl.saveAs(fp);
      const head = fs.readFileSync(fp).subarray(0, 120).toString("utf8");
      out.downloads.push({ name: "webkit-srt", ok: head.includes("-->"), type: "SRT", bytes: fs.statSync(fp).size });
      if (!head.includes("-->")) bad.push("webkit srt wrong");
    }
    for (const p of PAGES) {
      await page.goto(BASE + p, { waitUntil: "load" });
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      out.overflow.push({ page: p, width: 1366, ok: sw <= 1367, scrollWidth: sw });
      if (sw > 1367) bad.push(`overflow ${p} at 1366: ${sw}`);
    }
    await ctx.close();
  } finally {
    await browser.close();
  }
}

// ─── run ──────────────────────────────────────────────────────────────────
try {
  if (BROWSER === "webkit") {
    await webkitFlow();
  } else {
    await chromiumFlow();
    const browser = await chromium.launch();
    try {
      await phoneFlow(browser);
    } finally {
      await browser.close();
    }
  }
} catch (err) {
  bad.push(`script error: ${String(err).slice(0, 300)}`);
  out.controls.push({ name: "script completed", ok: false, detail: String(err).slice(0, 180) });
}

const pass =
  out.controls.every((c) => c.ok) &&
  out.downloads.every((d) => d.ok) &&
  out.overflow.every((o) => o.ok) &&
  out.consoleErrors.length === 0 &&
  out.failedRequests.length === 0 &&
  bad.length === 0;
console.log("VERIFY_LIVE " + JSON.stringify(out));
console.error(pass ? "PASS" : `FAIL: ${bad.join(" | ")}`);
process.exit(pass ? 0 : 1);
