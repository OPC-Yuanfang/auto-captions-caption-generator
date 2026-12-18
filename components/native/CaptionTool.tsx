"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CAPTION_STYLES,
  type CaptionPill,
  type CaptionWord,
  drawCaption,
  fmtClock,
  groupWords,
  newPillId,
  pillAt,
  pillText,
  replacePillText,
  styleById,
  toSRT,
  noSpeechPill,
  toTXT,
  toVTT,
} from "@/lib/captions";
import { track } from "@/lib/shipsite-events";
import type { UiStrings } from "@/lib/ui-strings";

const FREE_MAX_SECONDS = 20 * 60; // free tier: videos up to 20 minutes
const FREE_MAX_BYTES = 500 * 1024 * 1024; // free tier: files up to 500 MB
const DRAFT_KEY = "accg-draft-v1";

type Phase = "empty" | "ready" | "working" | "done" | "error";
type StageId = "read" | "model" | "transcribe";

class Fail extends Error {
  kind: "validation" | "runtime";
  constructor(kind: "validation" | "runtime", msg: string) {
    super(msg);
    this.kind = kind;
  }
}

/** Read a media file's container duration without decoding it (0 when unreadable). */
function probeDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const el = document.createElement("video");
    el.preload = "metadata";
    el.muted = true;
    let settled = false;
    const done = (v: number) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      el.removeAttribute("src");
      el.load();
      resolve(v);
    };
    const timer = setTimeout(() => done(0), 4000);
    el.onloadedmetadata = () =>
      done(Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0);
    el.onerror = () => done(0);
    el.src = url;
  });
}

/** Decode a file's audio track at 16 kHz (what Whisper expects); null when the browser cannot open it. */
async function decodeAudio(file: File): Promise<AudioBuffer | null> {
  // decodeAudioData resamples to the context's rate, so decoding at 16 kHz
  // hands the worker audio Whisper can read. At the default 44.1/48 kHz the
  // worker would hear ~3x-slowed audio and transcribe nothing (this is what
  // made real-speech samples come back with zero cues).
  const ac = new AudioContext({ sampleRate: 16000 });
  try {
    const bytes = await file.arrayBuffer();
    const decoded = await ac.decodeAudioData(bytes);
    await ac.close();
    return decoded;
  } catch {
    try {
      await ac.close();
    } catch {
      /* already closed */
    }
    return null;
  }
}

function isSilent(decoded: AudioBuffer): boolean {
  const ch = decoded.numberOfChannels;
  for (let c = 0; c < ch; c++) {
    const data = decoded.getChannelData(c);
    const step = Math.max(1, Math.floor(data.length / 20000));
    for (let i = 0; i < data.length; i += step) {
      if (Math.abs(data[i]) > 0.002) return false;
    }
  }
  return true;
}

function toMono(decoded: AudioBuffer): Float32Array {
  const ch = decoded.numberOfChannels;
  const mono = new Float32Array(decoded.length);
  for (let c = 0; c < ch; c++) {
    const data = decoded.getChannelData(c);
    for (let i = 0; i < data.length; i++) mono[i] += data[i] / ch;
  }
  return mono;
}

/** 72 waveform buckets for the audio-only preview, drawn from real samples. */
function wavePeaks(decoded: AudioBuffer): Float32Array {
  const data = decoded.getChannelData(0);
  const out = new Float32Array(72);
  const per = Math.max(1, Math.floor(data.length / out.length));
  for (let i = 0; i < out.length; i++) {
    let peak = 0;
    for (let j = i * per; j < (i + 1) * per && j < data.length; j += 16) {
      const v = Math.abs(data[j]);
      if (v > peak) peak = v;
    }
    out[i] = peak;
  }
  return out;
}

export default function CaptionTool({ ui, note }: { ui: UiStrings; note?: string }) {
  const [phase, setPhase] = useState<Phase>("empty");
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [stage, setStage] = useState<StageId>("read");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<"validation" | "runtime" | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState(0);
  const [duration, setDuration] = useState(0);
  const [pills, setPills] = useState<CaptionPill[]>([]);
  const [noSpeechReason, setNoSpeechReason] = useState<"silent" | "unreadable" | null>(null);
  const [styleId, setStyleId] = useState<string>(CAPTION_STYLES[0].id);
  const [playing, setPlaying] = useState(false);
  const [playhead, setPlayhead] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [hasVideo, setHasVideo] = useState(false);
  const [mediaReady, setMediaReady] = useState(false);
  const [mediaBroken, setMediaBroken] = useState(false);
  const [focusCue, setFocusCue] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const mediaRef = useRef<HTMLMediaElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rootRef = useRef<HTMLElement | null>(null);
  const rafRef = useRef<number>(0);
  const workerRef = useRef<Worker | null>(null);
  const fileRef = useRef<File | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const playheadRef = useRef<number>(0);
  const peaksRef = useRef<Float32Array | null>(null);

  const style = useMemo(() => styleById(styleId), [styleId]);
  const wordCount = useMemo(() => pills.reduce((n, p) => n + p.words.length, 0), [pills]);
  // Exports (and the SRT preview) fall back to one honest placeholder cue
  // when the clip had no detectable speech, so a download is never 0 bytes.
  const exportPills = useMemo(
    () => (pills.length ? pills : noSpeechPill(duration)),
    [pills, duration],
  );
  const srt = useMemo(() => toSRT(exportPills), [exportPills]);
  const working = phase === "working";

  // ── document-level state, for the stylesheet's moment rules ────────────
  useEffect(() => {
    const docState = phase === "done" ? "done" : working ? "working" : phase === "error" ? "error" : "empty";
    document.documentElement.dataset.state = docState;
    return () => {
      delete document.documentElement.dataset.state;
    };
  }, [phase, working]);

  useEffect(() => {
    playheadRef.current = playhead;
  }, [playhead]);

  // ── draft: kept on this device, restored on the next visit ─────────────
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as { pills?: CaptionPill[]; styleId?: string; fileName?: string; duration?: number };
      if (Array.isArray(d.pills)) {
        setPills(d.pills);
        setStyleId(d.styleId ?? CAPTION_STYLES[0].id);
        setFileName(d.fileName ?? null);
        setDuration(d.duration ?? 0);
        setRestoredDraft(true);
        setPhase("done");
        setNoSpeechReason(d.pills.length === 0 ? "silent" : null);
      }
    } catch {
      /* a broken draft is ignored */
    }
  }, []);

  useEffect(() => {
    if (phase !== "done") return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({ v: 1, fileName, duration, styleId, pills, savedAt: Date.now() }),
        );
      } catch {
        /* storage full or blocked: the session still works */
      }
    }, 400);
    return () => clearTimeout(t);
  }, [pills, styleId, fileName, duration, phase]);

  // ── preview drawing ────────────────────────────────────────────────────
  const drawPreview = useCallback(
    (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = "#0c0609";
      ctx.fillRect(0, 0, w, h);
      const media = mediaRef.current;
      const v = media && "videoWidth" in media ? (media as HTMLVideoElement) : null;
      if (v && v.videoWidth > 0 && v.readyState >= 2) {
        const vw = v.videoWidth;
        const vh = v.videoHeight;
        const s = Math.max(w / vw, h / vh);
        const dw = vw * s;
        const dh = vh * s;
        try {
          ctx.drawImage(v, (w - dw) / 2, (h - dh) / 2, dw, dh);
        } catch {
          /* a frame that cannot be drawn yet is skipped */
        }
      } else if (peaksRef.current) {
        const peaks = peaksRef.current;
        const n = peaks.length;
        const bw = w / n;
        ctx.fillStyle = "#3a3524";
        for (let i = 0; i < n; i++) {
          const bh = Math.max(2, peaks[i] * (h * 0.72));
          ctx.fillRect(i * bw + 1, (h - bh) / 2, Math.max(1, bw - 2), bh);
        }
      }
      drawCaption(ctx, w, h, pillAt(pills, now), styleById(styleId), now);
    },
    [pills, styleId],
  );

  const rafLoop = useCallback(() => {
    const m = mediaRef.current;
    if (!m) return;
    const t = m.currentTime;
    playheadRef.current = t;
    drawPreview(t);
    if (!m.paused) rafRef.current = requestAnimationFrame(rafLoop);
  }, [drawPreview]);

  useEffect(() => {
    if (phase === "done" && !playing && mediaReady) drawPreview(playheadRef.current);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase, playing, mediaReady, drawPreview]);

  // ── the job ────────────────────────────────────────────────────────────
  const finishSilent = useCallback(
    (dur: number, reason: "silent" | "unreadable") => {
      setDuration(dur > 0 ? dur : 2);
      setNoSpeechReason(reason);
      setPills([]);
      setProgress(100);
      setPhase("done");
      track("task_complete", {});
      track("tool_job", { outcome: "ok", lane: "device", silent: reason, dur_s: Math.round(dur) });
    },
    [],
  );

  const runJob = useCallback(
    async (file: File) => {
      const startedAt = Date.now();
      setError(null);
      setErrorKind(null);
      setNoSpeechReason(null);
      setRestoredDraft(false);
      setPills([]);
      setPlaying(false);
      setPlayhead(0);
      setMediaReady(false);
      setMediaBroken(false);
      peaksRef.current = null;
      setProgress(2);
      setStage("read");
      setPhase("working");
      setFileName(file.name);
      setFileSize(file.size);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      const url = URL.createObjectURL(file);
      objectUrlRef.current = url;
      const videoLike = !file.type.startsWith("audio/");
      setHasVideo(videoLike);
      track("task_start", { tool: "cue-transcriber" });
      try {
        if (file.size > FREE_MAX_BYTES) throw new Fail("validation", ui.errTooLarge);
        const probed = await probeDuration(url);
        if (probed > FREE_MAX_SECONDS) throw new Fail("validation", ui.errTooLong);
        setProgress(8);
        const decoded = await decodeAudio(file);
        const realDur = Math.max(probed, decoded ? decoded.duration : 0);
        setDuration(realDur);
        if (realDur > FREE_MAX_SECONDS) throw new Fail("validation", ui.errTooLong);
        if (!decoded) {
          finishSilent(realDur, "unreadable");
          return;
        }
        if (isSilent(decoded)) {
          finishSilent(realDur, "silent");
          return;
        }
        peaksRef.current = wavePeaks(decoded);
        setStage("model");
        setProgress(4);
        const mono = toMono(decoded);
        const worker = new Worker(new URL("../../workers/whisper.worker.ts", import.meta.url), {
          type: "module",
        });
        workerRef.current = worker;
        worker.onmessage = (event: MessageEvent) => {
          const m = event.data as {
            type: string;
            stage?: string;
            pct?: number;
            done?: number;
            total?: number;
            words?: CaptionWord[];
            message?: string;
          };
          if (m.type === "stage" && m.stage === "model") {
            setStage("model");
            setProgress(4 + (m.pct ?? 0) * 56);
          } else if (m.type === "progress") {
            setStage("transcribe");
            setProgress(60 + (m.done ?? 0) / Math.max(1, m.total ?? 1) * 36);
          } else if (m.type === "done") {
            // Whisper fills silence with hallucinated tokens past the clip's
            // own end, and its timestamps on very short clips run slightly
            // over that end too. Clamp every word into the clip's real span
            // instead of dropping them, so a short spoken clip still captions.
            const words = (m.words ?? [])
              .map((w) => ({
                w: w.w,
                s: Math.max(0, Math.min(w.s, realDur - 0.08)),
                e: Math.min(Math.max(w.s + 0.08, w.e), realDur),
              }))
              // Keep any word with real characters: Whisper's timestamps on
              // very short clips can land far past the end, so a filter on
              // time alone drops real words (it zeroed a 2s sample). Drop
              // only punctuation-only hallucinations.
              .filter((x) => /[^\p{P}\p{S}\s]/u.test(x.w) && x.e > x.s);
            setPills(groupWords(words));
            setNoSpeechReason(words.length === 0 ? "silent" : null);
            setProgress(100);
            setPhase("done");
            setMediaReady(true);
            track("task_complete", {});
            track("tool_job", {
              outcome: "ok",
              ms: Date.now() - startedAt,
              lane: "device",
              dur_s: Math.round(realDur),
              fmt: (file.name.split(".").pop() ?? "").toLowerCase(),
            });
            worker.terminate();
            workerRef.current = null;
          } else if (m.type === "error") {
            setError(ui.errFailed + (m.message ? ` (${m.message})` : "."));
            setErrorKind("runtime");
            setPhase("error");
            track("task_error", { reason: String(m.message ?? "failed").slice(0, 40) });
            worker.terminate();
            workerRef.current = null;
          }
        };
        worker.onerror = (event) => {
          setError(ui.errFailed + ` (${String((event as ErrorEvent)?.message ?? "worker failed to start")})`);
          setErrorKind("runtime");
          setPhase("error");
          worker.terminate();
          workerRef.current = null;
        };
        worker.postMessage({ type: "transcribe", audio: mono, sampleRate: decoded.sampleRate }, [
          mono.buffer,
        ]);
      } catch (err) {
        const fail = err as Fail;
        const kind = fail?.kind === "validation" ? "validation" : "runtime";
        if (kind === "validation") {
          fileRef.current = null;
          setFileName(null);
          setFileSize(0);
        }
        setError(fail?.message ?? ui.errFailed);
        setErrorKind(kind);
        setPhase("error");
        track("task_error", { reason: String(fail?.message ?? "failed").slice(0, 40) });
      }
    },
    [finishSilent, ui],
  );

  // ── input ──────────────────────────────────────────────────────────────
  const onPick = useCallback(
    (file: File | null | undefined) => {
      if (!file) return;
      fileRef.current = file;
      setError(null);
      setErrorKind(null);
      setFileName(file.name);
      setFileSize(file.size);
      setPhase("ready");
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = URL.createObjectURL(file);
    },
    [],
  );

  const onPrimaryClick = useCallback(() => {
    if (working) return;
    const file = fileRef.current;
    if (!file) {
      inputRef.current?.click();
      return;
    }
    void runJob(file);
  }, [runJob, working]);

  const loadSample = useCallback(async () => {
    if (working) return;
    setError(null);
    setErrorKind(null);
    setPhase("working");
    setStage("read");
    setProgress(1);
    setFileName("Sintel trailer — Blender Foundation (CC BY)");
    setRestoredDraft(false);
    try {
      const res = await fetch("/runtime/sample/sintel-trailer-1080p.mp4");
      if (!res.ok) throw new Fail("runtime", `${res.status}`);
      const blob = await res.blob();
      const file = new File([blob], "sintel-trailer-1080p.mp4", { type: "video/mp4" });
      setProgress(4);
      await runJob(file);
    } catch (err) {
      const fail = err as Fail;
      setError(`${ui.sampleFailed} (${fail?.message ?? "network"})`);
      setErrorKind("runtime");
      setPhase("error");
    }
  }, [runJob, ui, working]);

  const startOver = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* nothing to clear */
    }
    fileRef.current = null;
    if (inputRef.current) inputRef.current.value = "";
    setPhase("empty");
    setPills([]);
    setFileName(null);
    setFileSize(0);
    setDuration(0);
    setPlaying(false);
    setPlayhead(0);
    setRestoredDraft(false);
    setError(null);
    setErrorKind(null);
    setNoSpeechReason(null);
    setHasVideo(false);
    setMediaReady(false);
    setMediaBroken(false);
    setProgress(0);
    setStage("read");
  }, []);

  // ── playback ───────────────────────────────────────────────────────────
  const togglePlay = useCallback(() => {
    const m = mediaRef.current;
    if (!m) return;
    if (m.paused) {
      void m.play();
      setPlaying(true);
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(rafLoop);
    } else {
      m.pause();
      setPlaying(false);
      drawPreview(m.currentTime);
    }
  }, [drawPreview, rafLoop]);

  const seekTo = useCallback(
    (t: number) => {
      const clamped = Math.max(0, Math.min(t, duration || t));
      const m = mediaRef.current;
      if (m) m.currentTime = clamped;
      setPlayhead(clamped);
      playheadRef.current = clamped;
      drawPreview(clamped);
    },
    [drawPreview, duration],
  );

  const onScrub = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      seekTo(Number(e.target.value));
    },
    [seekTo],
  );

  const onMediaMeta = useCallback(
    (e: React.SyntheticEvent<HTMLMediaElement>) => {
      const m = e.currentTarget;
      setMediaReady(true);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const v = m as HTMLVideoElement;
      if (hasVideo && v.videoWidth > 0) {
        const ar = v.videoWidth / v.videoHeight;
        let h = 360;
        let w = Math.round(h * ar);
        if (w > 640) {
          w = 640;
          h = Math.round(640 / ar);
        }
        canvas.width = w;
        canvas.height = h;
      } else {
        canvas.width = 640;
        canvas.height = 200;
      }
      drawPreview(m.currentTime);
    },
    [drawPreview, hasVideo],
  );

  // ── editing ────────────────────────────────────────────────────────────
  const editPill = useCallback((id: string, text: string) => {
    setPills((prev) => prev.map((p) => (p.id === id ? replacePillText(p, text) : p)));
  }, []);

  const editWord = useCallback((pillId: string, wi: number, text: string) => {
    setPills((prev) =>
      prev.map((p) => {
        if (p.id !== pillId) return p;
        const words = p.words.map((w, i) => (i === wi ? { ...w, w: text } : w));
        return { ...p, words };
      }),
    );
  }, []);

  const snapTime = useCallback(
    (id: string, which: "start" | "end") => {
      const t = playheadRef.current || 0;
      setPills((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          if (which === "start") {
            const end = p.end > t ? p.end : t + 0.4;
            return { ...p, start: t, end };
          }
          const start = p.start < t ? p.start : Math.max(0, t - 0.4);
          return { ...p, start, end: t };
        }),
      );
    },
    [],
  );

  const deletePill = useCallback((id: string) => {
    setPills((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const addCue = useCallback(() => {
    const t = playheadRef.current || 0;
    const cap = duration > 0 ? duration : t + 2;
    const end = Math.max(Math.min(t + 2, cap), t + 0.6);
    const np: CaptionPill = { id: newPillId(), start: t, end, words: [{ w: "", s: t, e: t + 1.2 }] };
    setPills((prev) => [...prev, np].sort((a, b) => a.start - b.start));
    setNoSpeechReason(null);
    setFocusCue(np.id);
  }, [duration]);

  useEffect(() => {
    if (!focusCue) return;
    const el = rootRef.current?.querySelector(
      `[data-cue-id="${focusCue}"] [data-cue-text]`,
    ) as HTMLTextAreaElement | null;
    if (el) {
      el.focus();
      el.select();
    }
    setFocusCue(null);
  }, [pills, focusCue]);

  // ── downloads ──────────────────────────────────────────────────────────
  const baseName = useMemo(
    () => (fileName ?? "captions").replace(/\.[^.]+$/, "").replace(/[^\w\- ]+/g, " ").trim().slice(0, 60) || "captions",
    [fileName],
  );

  const download = useCallback((ext: string, text: string) => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${baseName}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    track("tool_export", { fmt: ext, lane: "device" });
  }, [baseName]);

  // ── derived view state ─────────────────────────────────────────────────
  const ready = (phase === "empty" || phase === "ready" || (phase === "error" && errorKind === "runtime")) && !!fileRef.current;
  const primaryLabel = working ? ui.runWorking : ready ? ui.runReady : ui.runNotReady;
  const outState = phase === "done" ? "done" : "working";
  const showResult = phase === "working" || phase === "done";
  const showPlayer = phase === "done" && mediaReady && !mediaBroken;
  const showMediaTag = hasVideo;
  const stageLine =
    stage === "read" ? ui.stageRead : stage === "model" ? ui.stageModel : ui.stageTranscribe;
  const stageState = (id: StageId): "todo" | "active" | "done" => {
    if (phase === "done") return "done";
    if (stage === id) return "active";
    const order: StageId[] = ["read", "model", "transcribe"];
    return order.indexOf(id) < order.indexOf(stage) ? "done" : "todo";
  };
  const srtLines = useMemo(
    () =>
      srt.split("\n").map((line, i) =>
        /^\d{2}:\d{2}:\d{2},\d{3} --> /.test(line) ? (
          <span className="ss-ts" key={i}>
            {line}
            {"\n"}
          </span>
        ) : (
          line + "\n"
        ),
      ),
    [srt],
  );
  const activeId = useMemo(() => pillAt(pills, playhead)?.id ?? null, [pills, playhead]);

  const cueList = useMemo(
    () => (
      <ul className="ss-cues">
        {pills.map((p) => (
          <li
            key={p.id}
            className={`ss-cue${activeId === p.id ? " is-active" : ""}`}
            data-cue
            data-cue-id={p.id}
          >
            <div className="ss-cue-times">
              <button
                type="button"
                className="ss-cue-time"
                data-cue-time="start"
                title={ui.snapStart}
                aria-label={`${ui.snapStart}: ${fmtClock(p.start)}`}
                onClick={() => snapTime(p.id, "start")}
              >
                {fmtClock(p.start)}
              </button>
              <button
                type="button"
                className="ss-cue-time"
                data-cue-time="end"
                title={ui.snapEnd}
                aria-label={`${ui.snapEnd}: ${fmtClock(p.end)}`}
                onClick={() => snapTime(p.id, "end")}
              >
                {fmtClock(p.end)}
              </button>
            </div>
            <div className="ss-cue-main">
              <textarea
                className="ss-cue-text"
                data-cue-text
                rows={2}
                value={pillText(p)}
                aria-label={ui.cueTextAria}
                placeholder={ui.cueTextAria}
                onChange={(e) => editPill(p.id, e.target.value)}
              />
              {p.words.some((w) => w.w.trim()) ? (
                <div className="ss-cue-words" data-words>
                  {p.words.map((w, i) => (
                    <span className="ss-word" data-word key={i}>
                      <input
                        className="ss-word-text"
                        data-word-text
                        value={w.w}
                        size={Math.max(3, Math.min(18, w.w.length + 1))}
                        aria-label={`${ui.wordEditAria} ${i + 1}`}
                        onChange={(e) => editWord(p.id, i, e.target.value)}
                      />
                      <button
                        type="button"
                        className="ss-word-time"
                        data-word-time
                        title={fmtClock(w.s)}
                        aria-label={`${ui.wordSeekAria}: ${fmtClock(w.s)}`}
                        onClick={() => seekTo(w.s)}
                      >
                        {fmtClock(w.s, false)}
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
            <button
              type="button"
              className="ss-cue-del"
              data-cue-delete
              aria-label={ui.deleteCue}
              title={ui.deleteCue}
              onClick={() => deletePill(p.id)}
            >
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M3 3l8 8M11 3l-8 8" /></svg>
            </button>
          </li>
        ))}
      </ul>
    ),
    [pills, activeId, ui, snapTime, editPill, editWord, seekTo, deletePill],
  );

  return (
    <section
      ref={rootRef}
      className="ss-tool-section"
      id="tool"
      data-state={phase === "done" ? "done" : working ? "working" : phase === "error" ? "error" : phase === "ready" ? "ready" : "empty"}
      data-capability="cue-transcriber"
      data-operation="transcribe"
      aria-label={ui.toolAria}
    >
      <div className="ss-tool" data-tool="cue-transcriber" data-state={working ? "working" : phase === "done" ? "done" : phase === "error" ? "error" : "empty"}>
        <div className="ss-tool-body">
          {/* Input + start: the one main path (the result replaces it once captions exist) */}
          {phase !== "done" ? (
          <div className="ss-inputpart">
            <div
              className={`ss-drop${dragOver ? " is-drag" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                onPick(e.dataTransfer.files?.[0]);
              }}
            >
              <input
                ref={inputRef}
                id="ss-source-file"
                type="file"
                accept="video/mp4,video/webm,video/quicktime,video/*,audio/*,.mp4,.mov,.webm,.m4v,.mp3,.wav,.m4a"
                className="ss-file-input"
                data-tool-input="source"
                aria-label={ui.fileInputAria}
                onChange={(e) => onPick(e.target.files?.[0])}
              />
              <svg className="ss-drop-icon" aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 16V4m0 0L7 9m5-5l5 5" />
                <path d="M4 17v2a2 2 0 002 2h12a2 2 0 002-2v-2" />
              </svg>
              <p className="ss-drop-title">{ui.dropTitle}</p>
              <p className="ss-drop-hint">{ui.dropHint}</p>
              <button type="button" className="ss-file-btn" onClick={() => inputRef.current?.click()}>
                {ui.fileButton}
              </button>
              {fileName && (phase === "ready" || phase === "working") ? (
                <p className="ss-file-echo" data-file-echo>
                  {fileName}
                  {fileSize > 0 ? ` · ${(fileSize / 1024 / 1024).toFixed(1)} MB` : ""}
                </p>
              ) : null}
              {fileName && phase === "ready" && objectUrlRef.current && hasVideo ? (
                <video
                  className="ss-pick-preview"
                  src={objectUrlRef.current}
                  muted
                  playsInline
                  preload="metadata"
                  aria-hidden="true"
                />
              ) : null}
            </div>

            <button
              type="button"
              id="run"
              className="ss-primary primary-btn"
              data-jtbd-action="transcribe"
              aria-disabled={!ready || working || undefined}
              aria-busy={working || undefined}
              onClick={onPrimaryClick}
            >
              {primaryLabel}
            </button>

            {working ? (
              <div className="ss-progress-wrap" role="status" aria-live="polite">
                <ol className="ss-stage-chips" aria-label={ui.progressLabel}>
                  {(["read", "model", "transcribe"] as StageId[]).map((id) => (
                    <li key={id} className={`ss-stagechip is-${stageState(id)}`}>
                      {id === "read" ? ui.stageRead : id === "model" ? ui.stageModel : ui.stageTranscribe}
                    </li>
                  ))}
                </ol>
                <div
                  className="ss-progress"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress)}
                  aria-label={ui.progressLabel}
                >
                  <div className="ss-progress-fill" style={{ width: `${Math.round(progress)}%` }} />
                </div>
                <p className="ss-stage-line">
                  {stageLine} · {Math.round(progress)}%
                </p>
                <p className="ss-wait-note">{ui.waitNote}</p>
              </div>
            ) : null}

            {phase === "error" && error ? (
              <div className="ss-error" role="alert" data-error-kind={errorKind ?? "runtime"}>
                <p>{error}</p>
                <button type="button" className="ss-quiet" onClick={() => inputRef.current?.click()}>
                  {ui.chooseAnother}
                </button>
              </div>
            ) : null}

            <details className="ss-tool-more">
              <summary>{ui.moreOptions}</summary>
              <div className="ss-tool-more-body">
                <label className="ss-field-label" htmlFor="caption-style">
                  {ui.styleLabel}
                </label>
                <select
                  id="caption-style"
                  className="ss-select"
                  data-tool-input="style"
                  value={styleId}
                  onChange={(e) => setStyleId(e.target.value)}
                >
                  {CAPTION_STYLES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </details>

            <button type="button" className="ss-quiet ss-sample" onClick={loadSample} disabled={working}>
              {ui.sampleLabel}
            </button>
            <p className="ss-tool-note">{note ?? ui.limitsNote}</p>
          </div>
          ) : null}

          {/* Result: replaces the input area once captions exist */}
          {showResult ? (
            <div className="ss-resultpart" data-tool-output data-state={outState}>
              <div className="ss-result-head">
                <h3 className="ss-result-title">{ui.resultTitle}</h3>
                <p className="ss-cue-meta" data-meta>
                  {fileName ?? "captions"} · {fmtClock(Math.max(duration, 0), false)} · {pills.length}{" "}
                  {ui.metaCues} · {wordCount} {ui.metaWords}
                </p>
                {restoredDraft ? <p className="ss-draft-note">{ui.draftRestored}</p> : null}
              </div>

              <details className="ss-tool-more">
                <summary>{ui.moreOptions}</summary>
                <div className="ss-tool-more-body">
                  <div className="ss-style-chips" role="group" aria-label={ui.styleChipsLabel} data-tool-input="style">
                    {CAPTION_STYLES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className={`ss-style-chip${s.id === styleId ? " is-on" : ""}`}
                        aria-pressed={s.id === styleId}
                        onClick={() => setStyleId(s.id)}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </details>

              {phase === "done" && noSpeechReason ? (
                <p className="ss-nospeech" role="status">
                  {noSpeechReason === "unreadable" ? ui.errUnreadable : ui.errNoSpeech}{" "}
                  {ui.errNoSpeechHint}
                </p>
              ) : null}

              <div className="ss-result-cols">
              <div className="ss-result-media">
              {showPlayer && objectUrlRef.current ? (
                <div className="ss-player">
                  <div className="ss-frame">
                    {showMediaTag ? (
                      <video
                        ref={mediaRef as React.RefObject<HTMLVideoElement>}
                        src={objectUrlRef.current}
                        className="ss-media-hidden"
                        playsInline
                        preload="auto"
                        onLoadedMetadata={onMediaMeta}
                        onTimeUpdate={(e) => setPlayhead(e.currentTarget.currentTime)}
                        onEnded={() => setPlaying(false)}
                        onError={() => setMediaBroken(true)}
                        aria-hidden="true"
                        tabIndex={-1}
                      />
                    ) : (
                      <audio
                        ref={mediaRef as React.RefObject<HTMLAudioElement>}
                        src={objectUrlRef.current}
                        className="ss-media-hidden"
                        preload="auto"
                        onLoadedMetadata={onMediaMeta}
                        onTimeUpdate={(e) => setPlayhead(e.currentTarget.currentTime)}
                        onEnded={() => setPlaying(false)}
                        onError={() => setMediaBroken(true)}
                        aria-hidden="true"
                        tabIndex={-1}
                      />
                    )}
                    <canvas ref={canvasRef} className="ss-canvas" aria-hidden="true" />
                  </div>
                  <div className="ss-scrub">
                    <button
                      type="button"
                      className="ss-play"
                      aria-pressed={playing}
                      aria-label={playing ? ui.pauseLabel : ui.playLabel}
                      onClick={togglePlay}
                    >
                      {playing ? (
                        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2" width="3.6" height="12" rx="1" /><rect x="9.4" y="2" width="3.6" height="12" rx="1" /></svg>
                      ) : (
                        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.8v10.4a.8.8 0 001.2.7l8-5.2a.8.8 0 000-1.4l-8-5.2A.8.8 0 004 2.8z" /></svg>
                      )}
                    </button>
                    <input
                      className="ss-range"
                      type="range"
                      min={0}
                      max={Math.max(duration, 0.1)}
                      step={0.05}
                      value={Math.min(playhead, duration || playhead)}
                      onChange={onScrub}
                      aria-label={ui.seekLabel}
                    />
                    <output className="ss-time" aria-label={ui.playheadLabel}>
                      {fmtClock(playhead)}
                    </output>
                  </div>
                </div>
              ) : null}

                <div className="ss-downloads" role="group" aria-label={ui.downloadAria}>
                  <button type="button" className="ss-dl" data-shipsite-export="srt" onClick={() => download("srt", srt)}>
                    <span className="ss-dl-label">{ui.downloadSrt}</span>
                    <span className="ss-fmt">.srt</span>
                  </button>
                  <button type="button" className="ss-dl" data-shipsite-export="vtt" onClick={() => download("vtt", toVTT(exportPills))}>
                    <span className="ss-dl-label">{ui.downloadVtt}</span>
                    <span className="ss-fmt">.vtt</span>
                  </button>
                  <button type="button" className="ss-dl" data-shipsite-export="txt" onClick={() => download("txt", toTXT(exportPills))}>
                    <span className="ss-dl-label">{ui.downloadTxt}</span>
                    <span className="ss-fmt">.txt</span>
                  </button>
                </div>
              </div>

              <div className="ss-result-edit">
              <div className="ss-result-toolbar">
                <button type="button" className="ss-addcue" onClick={addCue}>
                  {ui.addCue}
                </button>
                <button type="button" className="ss-quiet" onClick={startOver}>
                  {ui.startOver}
                </button>
              </div>

              {pills.length === 0 ? <p className="ss-nocues">{ui.noCuesYet}</p> : null}
              {cueList}

              <div className="ss-srt-block">
                <p className="ss-srt-label">{ui.srtTitle}</p>
                <pre className="ss-srt-preview" data-srt-preview role="region" aria-label={ui.srtTitle}>
                  {srtLines}
                </pre>
              </div>

              </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
