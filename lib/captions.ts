// Caption data model shared by the tool, the preview renderer and the
// exporters. No DOM or browser-API imports: this file is imported by client
// components only, but stays pure so measurements can recompute against it.

export type CaptionWord = { w: string; s: number; e: number };
export type CaptionPill = { id: string; start: number; end: number; words: CaptionWord[] };

let uid = 0;
export const newPillId = () => `p${Date.now().toString(36)}${(uid++).toString(36)}`;

/** Group word-level results into caption pills the way subtitle editors do. */
export function groupWords(words: CaptionWord[]): CaptionPill[] {
  const pills: CaptionPill[] = [];
  let cur: CaptionWord[] = [];
  const flush = () => {
    if (!cur.length) return;
    pills.push({ id: newPillId(), start: cur[0].s, end: cur[cur.length - 1].e, words: cur });
    cur = [];
  };
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    if (cur.length) {
      const gap = word.s - cur[cur.length - 1].e;
      const span = word.e - cur[0].s;
      const chars = cur.reduce((n, x) => n + x.w.length + 1, 0) + word.w.length;
      const sentenceEnd = /[.!?]$/.test(cur[cur.length - 1].w);
      if (gap > 0.7 || span > 5.2 || chars > 42 || sentenceEnd) flush();
    }
    cur.push(word);
  }
  flush();
  return pills;
}

/** Split pasted/edited text into words spread evenly across the pill's span. */
export function replacePillText(pill: CaptionPill, text: string): CaptionPill {
  const parts = text.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return { ...pill, words: [] };
  const span = Math.max(0.2, pill.end - pill.start);
  const total = parts.length;
  let t = pill.start;
  const words = parts.map((w, i) => {
    const dur = span / total;
    const word = { w, s: t, e: t + dur };
    t += dur;
    return word;
  });
  return { ...pill, words };
}

export const pillText = (pill: CaptionPill) => pill.words.map((x) => x.w).join(" ");

/** m:ss.t clock used everywhere the tool shows a time. */
export function fmtClock(sec: number, tenths = true): string {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return tenths ? `${m}:${s < 10 ? "0" : ""}${s.toFixed(1)}` : `${m}:${s < 10 ? "0" : ""}${Math.round(s)}`;
}

const fmtStamp = (sec: number, comma: boolean) => {
  const ms = Math.floor((sec - Math.floor(sec)) * 1000);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}${comma ? "," : "."}${pad(ms, 3)}`;
};

/** An input with no detectable speech still has to export a valid,
 * non-empty subtitle file: one honest placeholder cue spanning the clip.
 * The editable cue list above stays empty — the visitor adds real cues by
 * hand — while the exports and the SRT preview never hand back a 0-byte file. */
export const NO_SPEECH_TEXT = "[no speech detected]";
export function noSpeechPill(duration: number): CaptionPill[] {
  const end = duration > 0.2 ? duration : 2;
  return [{ id: "no-speech", start: 0, end, words: [{ w: NO_SPEECH_TEXT, s: 0, e: end }] }];
}

export function toSRT(pills: CaptionPill[]): string {
  return pills
    .map((p, i) => `${i + 1}\n${fmtStamp(p.start, true)} --> ${fmtStamp(p.end, true)}\n${pillText(p)}\n`)
    .join("\n");
}

export function toVTT(pills: CaptionPill[]): string {
  return (
    "WEBVTT\n\n" +
    pills.map((p) => `${fmtStamp(p.start, false)} --> ${fmtStamp(p.end, false)}\n${pillText(p)}\n`).join("\n")
  );
}

export function toTXT(pills: CaptionPill[]): string {
  return pills.map((p) => pillText(p)).join("\n");
}

export type CaptionStyleDef = {
  id: string;
  label: string;
  desc: string;
  swatch: { background: string; color: string };
  // Render rules used by both the live preview and the burned-in export:
  fill: string | null; // box behind the text (null = outline only)
  color: string;
  stroke: string;
  strokeWidth: number;
  uppercase: boolean;
  weight: string;
  size: number; // fraction of the frame height
  position: "bottom" | "center";
  karaoke: boolean;
  sparkle: boolean;
};

export const CAPTION_STYLES: CaptionStyleDef[] = [
  {
    id: "clean", label: "Clean", desc: "White with a clean outline",
    swatch: { background: "#f7eef2", color: "#170b10" },
    fill: null, color: "#ffffff", stroke: "#000000", strokeWidth: 0.055, uppercase: false,
    weight: "600", size: 0.055, position: "bottom", karaoke: false, sparkle: false,
  },
  {
    id: "karaoke", label: "Karaoke word pop", desc: "Each word lights up in time",
    swatch: { background: "#6fd7b9", color: "#170b10" },
    fill: null, color: "#ffffff", stroke: "#000000", strokeWidth: 0.05, uppercase: false,
    weight: "700", size: 0.056, position: "bottom", karaoke: true, sparkle: false,
  },
  {
    id: "classic-yellow", label: "Classic yellow", desc: "Loud yellow, all caps",
    swatch: { background: "#ffd23f", color: "#241303" },
    fill: null, color: "#ffd23f", stroke: "#170b10", strokeWidth: 0.06, uppercase: true,
    weight: "800", size: 0.062, position: "bottom", karaoke: false, sparkle: false,
  },
  {
    id: "bold-outline", label: "Bold outline", desc: "Heavy black outline, all caps",
    swatch: { background: "#f7eef2", color: "#170b10" },
    fill: null, color: "#ffffff", stroke: "#000000", strokeWidth: 0.095, uppercase: true,
    weight: "800", size: 0.06, position: "bottom", karaoke: false, sparkle: false,
  },
  {
    id: "emoji", label: "Emoji hype", desc: "All caps with a ✨ flourish",
    swatch: { background: "#ffd23f", color: "#170b10" },
    fill: null, color: "#ffffff", stroke: "#170b10", strokeWidth: 0.055, uppercase: true,
    weight: "800", size: 0.058, position: "bottom", karaoke: false, sparkle: true,
  },
  {
    id: "neon", label: "Neon", desc: "Bright green, dark edge",
    swatch: { background: "#39ff88", color: "#0d2620" },
    fill: null, color: "#39ff88", stroke: "#0d2620", strokeWidth: 0.06, uppercase: true,
    weight: "700", size: 0.058, position: "bottom", karaoke: false, sparkle: false,
  },
  {
    id: "minimal-box", label: "Minimal box", desc: "Solid bar behind the words",
    swatch: { background: "#170b10", color: "#f7eef2" },
    fill: "#170b10", color: "#ffffff", stroke: "transparent", strokeWidth: 0, uppercase: false,
    weight: "600", size: 0.052, position: "bottom", karaoke: false, sparkle: false,
  },
  {
    id: "karaoke-neon", label: "Karaoke neon", desc: "Word pop in bright green",
    swatch: { background: "#39ff88", color: "#0d2620" },
    fill: null, color: "#39ff88", stroke: "#0d2620", strokeWidth: 0.06, uppercase: false,
    weight: "700", size: 0.056, position: "bottom", karaoke: true, sparkle: false,
  },
  {
    id: "karaoke-box", label: "Karaoke bar", desc: "Word pop on a solid bar",
    swatch: { background: "#170b10", color: "#ffd23f" },
    fill: "#170b10", color: "#ffd23f", stroke: "transparent", strokeWidth: 0, uppercase: false,
    weight: "700", size: 0.054, position: "bottom", karaoke: true, sparkle: false,
  },
  {
    id: "podcast-quote", label: "Podcast quote", desc: "Soft box, rounded voice",
    swatch: { background: "#f7eef2", color: "#4a2338" },
    fill: "rgba(247,238,242,0.85)", color: "#170b10", stroke: "transparent", strokeWidth: 0, uppercase: false,
    weight: "500", size: 0.05, position: "bottom", karaoke: false, sparkle: false,
  },
  {
    id: "social-bold", label: "Social bold", desc: "Big centered, all caps",
    swatch: { background: "#ff5c8a", color: "#ffffff" },
    fill: null, color: "#ffffff", stroke: "#170b10", strokeWidth: 0.08, uppercase: true,
    weight: "900", size: 0.07, position: "center", karaoke: false, sparkle: false,
  },
  {
    id: "retro-vhs", label: "Retro VHS", desc: "Cyan mono on dark",
    swatch: { background: "#27e7e1", color: "#0d2620" },
    fill: "rgba(13,38,32,0.7)", color: "#27e7e1", stroke: "transparent", strokeWidth: 0, uppercase: true,
    weight: "700", size: 0.05, position: "bottom", karaoke: false, sparkle: false,
  },
  {
    id: "clean-box", label: "Clean box", desc: "White text on soft dark box",
    swatch: { background: "rgba(23,11,16,0.6)", color: "#f7eef2" },
    fill: "rgba(23,11,16,0.6)", color: "#ffffff", stroke: "transparent", strokeWidth: 0, uppercase: false,
    weight: "600", size: 0.052, position: "bottom", karaoke: false, sparkle: false,
  },
  {
    id: "sparkle-box", label: "Emoji bar pop", desc: "Centered caps with ✨",
    swatch: { background: "#ffd23f", color: "#4a2338" },
    fill: "rgba(23,11,16,0.55)", color: "#ffd23f", stroke: "transparent", strokeWidth: 0, uppercase: true,
    weight: "800", size: 0.058, position: "center", karaoke: false, sparkle: true,
  },
  {
    id: "warm-cream", label: "Warm cream", desc: "Cream serif-feel, bottom",
    swatch: { background: "#f4d35e", color: "#170b10" },
    fill: null, color: "#f4d35e", stroke: "#170b10", strokeWidth: 0.05, uppercase: false,
    weight: "600", size: 0.054, position: "bottom", karaoke: false, sparkle: false,
  },
];

export const styleById = (id: string) =>
  CAPTION_STYLES.find((s) => s.id === id) ?? CAPTION_STYLES[0];

export type AspectId = "16:9" | "9:16" | "1:1";
export const ASPECTS: { id: AspectId; label: string; w: number; h: number }[] = [
  { id: "16:9", label: "16:9", w: 1280, h: 720 },
  { id: "9:16", label: "9:16", w: 720, h: 1280 },
  { id: "1:1", label: "1:1", w: 720, h: 720 },
];
export const aspectById = (id: AspectId) => ASPECTS.find((a) => a.id === id) ?? ASPECTS[0];

/** Draw one caption pill onto a canvas frame with the given style. */
export function drawCaption(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  pill: CaptionPill | null,
  style: CaptionStyleDef,
  now: number,
) {
  if (!pill || !pill.words.length) return;
  const size = Math.max(14, Math.round(canvasH * style.size));
  ctx.save();
  ctx.font = `${style.weight} ${size}px 'Instrument Sans', system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const words = pill.words;
  const text = words.map((x) => (style.uppercase ? x.w.toUpperCase() : x.w));
  const gap = size * 0.32;
  const widths = text.map((w, i) => {
    const hot = style.karaoke && now >= words[i].s && now < words[i].e;
    const pre = style.sparkle && i === 0 ? "✨ " : "";
    return ctx.measureText(pre + w).width;
  });
  // Wrap into lines of at most 90% of the frame width.
  const lines: { words: string[]; idx: number[]; w: number }[] = [];
  let line: { words: string[]; idx: number[]; w: number } = { words: [], idx: [], w: 0 };
  const maxW = canvasW * 0.9;
  for (let i = 0; i < text.length; i++) {
    const w = widths[i] + (line.words.length ? gap : 0);
    if (line.words.length && line.w + widths[i] + gap > maxW) {
      lines.push(line);
      line = { words: [], idx: [], w: 0 };
      const w2 = widths[i];
      line.words.push(text[i]); line.idx.push(i); line.w = w2;
    } else {
      if (line.words.length) line.w += gap;
      line.words.push(text[i]); line.idx.push(i); line.w += widths[i];
    }
  }
  if (line.words.length) lines.push(line);
  const lineH = size * 1.35;
  const blockH = lines.length * lineH;
  const y0 = style.position === "center" ? canvasH / 2 - blockH / 2 : canvasH - blockH - Math.round(canvasH * 0.08);
  lines.forEach((ln, li) => {
    const y = y0 + li * lineH + lineH / 2;
    let x = canvasW / 2 - ln.w / 2;
    if (style.fill) {
      const pad = size * 0.45;
      ctx.fillStyle = style.fill;
      ctx.beginPath();
      const r = size * 0.18;
      const bx = x - pad, by = y - lineH / 2 - pad * 0.5, bw = ln.w + pad * 2, bh = lineH + pad;
      ctx.roundRect(bx, by, bw, bh, r);
      ctx.fill();
    }
    ln.idx.forEach((wi, k) => {
      const w = widths[k];
      const cx = x + w / 2;
      const hot = style.karaoke && now >= words[wi].s && now < words[wi].e;
      if (hot) {
        ctx.fillStyle = "#ffd23f";
        ctx.beginPath();
        ctx.roundRect(cx - w / 2 - size * 0.12, y - size * 0.72, w + size * 0.24, size * 1.44, size * 0.18);
        ctx.fill();
      }
      const pre = style.sparkle && k === 0 ? "✨ " : "";
      const label = pre + ln.words[k];
      if (style.strokeWidth > 0) {
        ctx.lineJoin = "round";
        ctx.lineWidth = size * style.strokeWidth;
        ctx.strokeStyle = hot ? "#170b10" : style.stroke;
        ctx.strokeText(label, cx, y);
      }
      ctx.fillStyle = hot ? "#170b10" : style.color;
      ctx.fillText(label, cx, y);
      x += w + gap;
    });
  });
  ctx.restore();
}

/** The pill showing at time `now`, if any. */
export function pillAt(pills: CaptionPill[], now: number): CaptionPill | null {
  for (const p of pills) if (now >= p.start && now < p.end) return p;
  return null;
}
