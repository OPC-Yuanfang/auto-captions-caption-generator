"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { track } from "@/lib/events";
import {
  ASPECTS,
  CAPTION_STYLES,
  type AspectId,
  type CaptionPill,
  type CaptionWord,
  aspectById,
  drawCaption,
  fmtClock,
  groupWords,
  pillAt,
  pillText,
  replacePillText,
  styleById,
  toSRT,
  toTXT,
  toVTT,
} from "@/lib/captions";
import { UiStrings } from "@/lib/ui-strings";

type Phase = "empty" | "reading" | "model" | "transcribing" | "done" | "error";

const FREE_MAX_SECONDS = 600; // free tier: videos up to 10 minutes
const DRAFT_KEY = "accg-draft-v1";

type Stage = { label: string; state: "active" | "done" | "todo" };

export default function CaptionTool({ ui }: { ui: UiStrings }) {
  const [phase, setPhase] = useState<Phase>("empty");
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState(false);
  const [progress, setProgress] = useState(0); // 0..100 for the whole job
  const [elapsed, setElapsed] = useState(0);
  const [estimate, setEstimate] = useState<number | null>(null);
  const [pills, setPills] = useState<CaptionPill[]>([]);
  const [noSpeech, setNoSpeech] = useState(false);
  const [clipSeconds, setClipSeconds] = useState(0);
  const [showWaitOffer, setShowWaitOffer] = useState(false);
  const [styleId, setStyleId] = useState("clean");
  const [aspect, setAspect] = useState<AspectId>("16:9");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [playing, setPlaying] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [exportInfo, setExportInfo] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [hasVideo, setHasVideo] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);

  const fileRef = useRef<File | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<AudioBuffer | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const startedAt = useRef(0);
  const sampleAbort = useRef<AbortController | null>(null);
  const style = useMemo(() => styleById(styleId), [styleId]);
  const dims = useMemo(() => aspectById(aspect), [aspect]);

  // ── draft persistence ──────────────────────────────────────────────────
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw) as { pills?: CaptionPill[]; styleId?: string };
      if (draft.pills?.length) {
        setPills(draft.pills);
        if (draft.styleId) setStyleId(draft.styleId);
        // A restored draft keeps its captions and exports, but it is not a
        // finished run: no video is loaded and no MP4 exists yet, so the tool
        // stays out of the success state until a real job completes.
        setRestoredDraft(true);
        setFileName(null);
        setHasVideo(false);
      }
    } catch {}
  }, []);
  useEffect(() => {
    if ((phase !== "done" && !restoredDraft) || !pills.length) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ pills, styleId }));
    } catch {}
  }, [pills, styleId, restoredDraft, phase]);

  // ── clock while working ────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "reading" && phase !== "model" && phase !== "transcribing") return;
    const t = setInterval(() => setElapsed((Date.now() - startedAt.current) / 1000), 250);
    return () => clearInterval(t);
  }, [phase]);

  // After 15 seconds of work, one offer: Pro's faster path (coming soon).
  useEffect(() => {
    const working = phase === "reading" || phase === "model" || phase === "transcribing";
    if (!working) { setShowWaitOffer(false); return; }
    const t = setTimeout(() => setShowWaitOffer(true), 15000);
    return () => clearTimeout(t);
  }, [phase]);

  // ── decode + run ───────────────────────────────────────────────────────
  // A video whose audio track the AudioContext cannot decode (MP4/AAC in
  // some engines) still has a length the <video> element can report, so a
  // silent timeline of that length keeps the job and its export honest.
  const videoDuration = useCallback(async (url: string): Promise<number> => {
    return await new Promise<number>((resolve) => {
      const probe = document.createElement("video");
      probe.preload = "metadata";
      probe.muted = true;
      const done = (value: number) => {
        probe.removeAttribute("src");
        resolve(value);
      };
      probe.onloadedmetadata = () => done(isFinite(probe.duration) ? probe.duration : 0);
      probe.onerror = () => done(0);
      probe.src = url;
    });
  }, []);

  const runJob = useCallback(async (file: File) => {
    setError(null);
    setLimitHit(false);
    setNoSpeech(false);
    setPills([]);
    setHasVideo(true);
    setRestoredDraft(false);
    setFileName(file.name);
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    setPlaying(false);
    setPhase("reading");
    setProgress(0);
    setElapsed(0);
    setEstimate(null);
    startedAt.current = Date.now();

    let decoded: AudioBuffer | null = null;
    try {
      const bytes = await file.arrayBuffer();
      const ctx = new AudioContext({ sampleRate: 16000 });
      decoded = await ctx.decodeAudioData(bytes);
      await ctx.close();
    } catch {
      // A perfectly good video with a muted or missing audio track fails
      // decodeAudioData. Fall back to the container's own duration and
      // transcribe silence instead of turning the visitor away.
      const d = await videoDuration(url);
      if (!d || !isFinite(d) || d <= 0) {
        setPhase("error");
        setError(
          ui.errUnsupported ??
            "This file couldn't be opened in the browser. Try an MP4, WebM or MOV file with an audio track.",
        );
        return;
      }
      const ctx = new AudioContext({ sampleRate: 16000 });
      decoded = ctx.createBuffer(1, Math.ceil(d * 16000), 16000);
      await ctx.close();
    }
    const audio = decoded;
    const duration = audio.duration;
    const jobMs0 = Date.now();
    track("task_start", { attempt_id: startedAt.current, source: file.type || "file" });
    if (duration > FREE_MAX_SECONDS) {
      setPhase("error");
      setLimitHit(true);
      const message = "too_long";
      track("task_error", { reason: message });
      track("tool_job", { outcome: "error", reason: message, ms: Date.now() - jobMs0, lane: "device", dur_s: Math.round(duration), fmt: (file.name.split(".").pop() ?? "").toLowerCase(), next: undefined });
      setError(
        ui.errTooLong ??
          `This clip runs ${Math.round(duration / 60)} minutes; the free tier handles videos up to 10 minutes.`,
      );
      return;
    }
    audioRef.current = audio;

    // Estimated wait: transcription takes roughly the clip's length on wasm.
    setEstimate(Math.max(8, Math.round(duration * 1.1)));
    setPhase("model");
    setProgress(4);

    // Mono 16 kHz mix for Whisper.
    const ch = decoded.numberOfChannels;
    const mono = new Float32Array(decoded.length);
    for (let c = 0; c < ch; c++) {
      const data = decoded.getChannelData(c);
      for (let i = 0; i < data.length; i++) mono[i] += data[i] / ch;
    }

    const worker = new Worker(new URL("../../workers/whisper.worker.ts", import.meta.url), {
      type: "module",
    });
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent) => {
      const m = event.data as any;
      if (m.type === "stage" && m.stage === "model") {
        setProgress(4 + m.pct * 0.56);
      } else if (m.type === "progress") {
        setPhase("transcribing");
        setProgress(60 + (m.done / Math.max(1, m.total)) * 36);
      } else if (m.type === "done") {
        // Whisper hallucinates on silence: tokens with timestamps beyond the
        // clip's own length are not speech, they are the model filling gaps.
        const words: CaptionWord[] = (m.words ?? []).filter(
          (w: CaptionWord) => w.e < duration - 0.05,
        );
        setNoSpeech(words.length === 0);
        setClipSeconds(duration);
        setPills(groupWords(words));
        setPhase("done");
        setProgress(100);
        track("task_complete", {});
        track("tool_job", { outcome: "ok", ms: Date.now() - startedAt.current, lane: "device", dur_s: Math.round(duration), fmt: (fileRef.current?.name.split(".").pop() ?? "").toLowerCase() });
        worker.terminate();
        workerRef.current = null;
      } else if (m.type === "error") {
        setPhase("error");
        setError((ui.errFailed) + (m.message ? ` (${m.message})` : "."));
        track("task_error", { reason: String(m.message ?? "failed").slice(0, 40) });
        track("tool_job", { outcome: "error", reason: String(m.message ?? "failed").slice(0, 40), ms: Date.now() - startedAt.current, lane: "device", dur_s: Math.round(duration) });
        worker.terminate();
        workerRef.current = null;
      }
    };
    worker.onerror = (event) => {
      setPhase("error");
      setError(ui.errFailed + " (" + String((event as ErrorEvent)?.message ?? "worker failed to start") + ")");
      worker.terminate();
      workerRef.current = null;
    };
    worker.postMessage({ type: "transcribe", audio: mono, sampleRate: decoded.sampleRate }, [
      mono.buffer,
    ]);
  }, [ui, videoUrl]);

  const onPick = (file: File | null | undefined) => {
    if (!file) return;
    fileRef.current = file;
    void runJob(file);
  };

  // Sample clip: fetched from our own /runtime/ only after the visitor asks,
  // with its progress shown on the same bar as a real job.
  const loadSample = useCallback(async () => {
    setError(null);
    setLimitHit(false);
    setPhase("reading");
    setProgress(0);
    setElapsed(0);
    setEstimate(30);
    startedAt.current = Date.now();
    setFileName("Sintel trailer — Blender Foundation (CC BY)");
    const ac = new AbortController();
    sampleAbort.current = ac;
    try {
      const res = await fetch("/runtime/sample/sintel-trailer-1080p.mp4", { signal: ac.signal });
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const file = new File([blob], "sintel-trailer-1080p.mp4", { type: "video/mp4" });
      fileRef.current = file;
      await runJob(file);
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      setPhase("error");
      setError((ui.errFailed ?? "The sample clip could not be loaded.") + " (" + String(err?.message ?? err) + ")");
    }
  }, [runJob, ui]);

  const reset = () => {
    workerRef.current?.terminate();
    sampleAbort.current?.abort();
    setPhase("empty");
    setRestoredDraft(false);
    setPills([]);
    setError(null);
    setLimitHit(false);
    setProgress(0);
    setPlaying(false);
    setFileName(null);
    setHasVideo(false);
  };

  // ── preview playback ───────────────────────────────────────────────────
  const drawLoop = useCallback(() => {
    const canvas = canvasRef.current;
    const video = videoElRef.current;
    if (!canvas || !video) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const step = () => {
      const { w, h } = dims;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      // Cover-fit the source frame into the canvas (crop, never squash).
      const vw = video.videoWidth || w;
      const vh = video.videoHeight || h;
      const scale = Math.max(w / vw, h / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      ctx.fillStyle = "#0c0609";
      ctx.fillRect(0, 0, w, h);
      if (video.readyState >= 2) {
        try {
          ctx.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh);
        } catch {}
      }
      drawCaption(ctx, w, h, pillAt(pills, video.currentTime), style, video.currentTime);
      if (!video.paused) rafRef.current = requestAnimationFrame(step);
    };
    cancelAnimationFrame(rafRef.current ?? 0);
    rafRef.current = requestAnimationFrame(step);
  }, [dims, pills, style]);

  useEffect(() => {
    if (phase === "done" && hasVideo) drawLoop();
    return () => cancelAnimationFrame(rafRef.current ?? 0);
  }, [phase, hasVideo, drawLoop]);

  const togglePlay = () => {
    const video = videoElRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => setPlaying(false));
      setPlaying(true);
      drawLoop();
    } else {
      video.pause();
      setPlaying(false);
    }
  };

  const seek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoElRef.current;
    if (!video || !video.duration) return;
    video.currentTime = (Number(e.target.value) / 100) * video.duration;
    if (video.paused) drawLoop();
  };

  // ── editing ────────────────────────────────────────────────────────────
  const saveEdit = (pill: CaptionPill) => {
    setPills((prev) => prev.map((p) => (p.id === pill.id ? replacePillText(p, editText) : p)));
    setEditingId(null);
  };

  // ── downloads ──────────────────────────────────────────────────────────
  const download = (name: string, text: string) => {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const baseName = (fileName ?? "captions").replace(/\.[^.]+$/, "").slice(0, 60) || "captions";

  // ── burned-in 720p MP4 export ──────────────────────────────────────────
  const renderMp4 = useCallback(async () => {
    const file = fileRef.current;
    if (!file) return;
    setRendering(true);
    setError(null);
    setExportInfo(null);
    try {
      const mb = await import("mediabunny");
      const { Output, Mp4OutputFormat, BufferTarget, VideoSampleSource, AudioBufferSource, VideoSampleSink, VideoSample, Input, BlobSource, ALL_FORMATS, Quality } =
        mb as any;
      const d = dims;
      const canvas = document.createElement("canvas");
      canvas.width = d.w;
      canvas.height = d.h;
      const ctx = canvas.getContext("2d")!;

      const output = new Output({
        format: new Mp4OutputFormat({ fastStart: "in-memory" }),
        target: new BufferTarget(),
      });
      const quality = new Quality("high"); // 720p tier: high quality preset
      const videoSource = new VideoSampleSource({
        codec: "avc",
        quality,
      });
      // Audio is optional: a clip with no audio track still exports, video only.
      let audioSource: any = null;
      let buf48: AudioBuffer | null = null;
      try {
        const bytes = await file.arrayBuffer();
        const dec = new AudioContext({ sampleRate: 48000 });
        buf48 = await dec.decodeAudioData(bytes);
        await dec.close();
        // Pick a codec this browser can actually encode: AAC where available
        // (Safari, Chrome with proprietary codecs), opus elsewhere. None → video-only.
        const codec = await mb.getFirstEncodableAudioCodec?.(["aac", "opus"], {
          numberOfChannels: Math.min(2, buf48.numberOfChannels),
          sampleRate: buf48.sampleRate,
        });
        audioSource = codec ? new AudioBufferSource({ codec, quality }) : null;
      } catch {
        audioSource = null;
        buf48 = null;
      }
      output.addVideoTrack(videoSource, { frameRate: 24 });
      if (audioSource) output.addAudioTrack(audioSource);
      await output.start();

      const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
      const track = await input.getPrimaryVideoTrack();
      if (!track) throw new Error("no video track");
      const sink = new VideoSampleSink(track);

      for await (const sample of sink.samples()) {
        // Cover-fit the source frame, then burn the caption in.
        const vw = sample.displayWidth;
        const vh = sample.displayHeight;
        const scale = Math.max(d.w / vw, d.h / vh);
        const dw = vw * scale;
        const dh = vh * scale;
        ctx.fillStyle = "#0c0609";
        ctx.fillRect(0, 0, d.w, d.h);
        sample.draw(ctx, (d.w - dw) / 2, (d.h - dh) / 2, dw, dh);
        drawCaption(ctx, d.w, d.h, pillAt(pills, sample.timestamp), style, sample.timestamp);
        const framed = new VideoSample(canvas, {
          timestamp: sample.timestamp,
          duration: sample.duration,
        });
        await videoSource.add(framed);
        framed.close();
        await output.waitForTimestamp?.(sample.timestamp + (sample.duration ?? 0));
        sample.close();
      }
      if (audioSource && buf48) await audioSource.add(buf48);
      await videoSource.close();
      if (audioSource) await audioSource.close();
      await output.finalize();
      const buffer = output.target.buffer;
      const blob = new Blob([buffer], { type: "video/mp4" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${baseName}-captioned-720p.mp4`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 8000);
      setExportInfo(`${ui.mp4Ready} · ${(blob.size / 1048576).toFixed(1)} MB · ${a.download}`);
    } catch {
      setError(ui.errExport);
    } finally {
      setRendering(false);
    }
  }, [baseName, dims, pills, style, ui]);

  // ── derived ────────────────────────────────────────────────────────────
  const working = phase === "reading" || phase === "model" || phase === "transcribing";
  const ready = phase === "empty" && !!fileRef.current;
  const stages: Stage[] = [
    { label: ui.stageRead ?? "Reading your video", state: phase === "reading" ? "active" : phase === "empty" ? "todo" : "done" },
    { label: ui.stageModel ?? "Loading the speech model", state: phase === "model" ? "active" : phase === "transcribing" || phase === "done" ? "done" : "todo" },
    { label: ui.stageTranscribe ?? "Transcribing", state: phase === "transcribing" ? "active" : phase === "done" ? "done" : "todo" },
  ];
  const wordCount = pills.reduce((n, p) => n + p.words.length, 0);

  return (
      <>
    <div
      className="tool-card"
      data-state={phase === "done" ? "success" : working ? "working" : restoredDraft ? "draft" : phase}
      data-capability="caption-generator"
      data-operation="transcribe"
    >
      {/* Input + start: the one main path */}
      {phase !== "done" ? (
      <div
        className={`dropzone${dragOver ? " drag-over" : ""}`}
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
        onClick={() => inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,video/*"
          className="file-overlay-input"
          data-tool-input="video"
          onChange={(e) => onPick(e.target.files?.[0])}
          aria-label={ui.chooseFile ?? "Choose a video file"}
          tabIndex={-1}
        />
        <p className="dropzone-title">{restoredDraft ? (ui.dropzoneDraft ?? "Caption draft restored") : ui.dropzoneTitle ?? "Drop your video here"}</p>
        <p className="dropzone-sub">
          {fileName
            ? fileName
            : ui.dropzoneHint ?? "MP4, WebM or MOV with speech · up to 10 minutes · nothing is uploaded"}
        </p>
        <span className="dropzone-arrow" aria-hidden="true">↓</span>
        <button type="button" className="choose-btn" onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}>
          {ui.chooseFile ?? "Choose file"}
        </button>
      </div>
      ) : null}

      {phase !== "done" ? (
      <>
      <div className="style-row">
            <label className="style-label" htmlFor="style">{ui.styleLabel ?? "Caption style"}</label>
            <select
              id="style"
              name="style"
              data-tool-input="style"
              className="style-select"
              value={styleId}
              onChange={(e) => setStyleId(e.target.value)}
            >
              {CAPTION_STYLES.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </div>

      <div className="action-row">
        {working ? (
          <>
            <button type="button" className="primary-btn" data-jtbd-action="transcribe" aria-busy="true" onClick={(e) => e.preventDefault()}>
              {ui.primaryWorking ?? "Captioning your video…"}
            </button>
            <div className="progress-track" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100} aria-label={ui.progressLabel ?? "Captioning progress"}>
              <div className="progress-fill" style={{ width: `${Math.max(3, progress)}%` }} />
            </div>
            <div className="stage-chips" aria-hidden="true">
              {stages.map((s) => (
                <span key={s.label} className={`stage-chip stage-${s.state}`}>{s.label}</span>
              ))}
            </div>
            <p className="fine progress-time">
              {fmtClock(elapsed, false)}
              {estimate ? ` / ~${fmtClock(estimate, false)}` : ""}
            </p>
            {showWaitOffer ? (
              <div className="wait-offer" data-shipsite-wait-offer="waitlist">
                <p className="offer-title">Pro skips the wait</p>
                <p className="offer-copy">Pro transcription runs on our server and returns in minutes instead of the video&apos;s length. Pro is coming soon — not on sale yet.</p>
                <a className="offer-inline" href="/pricing/">{ui.offerBtn}</a>
              </div>
            ) : null}
          </>
        ) : (
          <button
            type="button"
            className="primary-btn"
            data-jtbd-action="transcribe"
            onClick={() => {
              if (!fileRef.current) {
                inputRef.current?.click();
              } else {
                void runJob(fileRef.current);
              }
            }}
          >
            {fileRef.current ? (ui.primaryReady ?? "Caption my video") : (ui.primaryWaiting ?? "Choose a video to caption")}
          </button>
        )}
      </div>
      </>
      ) : null}

      {phase === "done" ? (
        <div className="done-bar">
          <p className="done-bar-text">
            {pills.length} {ui.pillCount ?? "captions"} · {wordCount} {ui.wordCount ?? "words"} · style {styleId}
          </p>
          <button type="button" className="choose-btn" onClick={() => { reset(); inputRef.current?.click(); }}>
            {ui.primaryAgain ?? "Caption another video"}
          </button>
        </div>
      ) : null}

      {error ? (
        <p className="error-note" role="alert">
          {error}{" "}
          {limitHit ? (
            <a className="offer-inline" href="/pricing/">
              {ui.limitLink ?? "Pro handles videos up to 2 hours"}
            </a>
          ) : null}
        </p>
      ) : null}

      {(phase === "done" || (restoredDraft && pills.length > 0)) && (pills.length > 0 || noSpeech) ? (
        <div className="result-frame result-enter" data-state={phase === "done" ? "success" : "draft"} data-tool-output={phase === "done" ? "captions" : undefined}>
          <div className="result-head">
            <h3>{ui.resultTitle ?? "Your captions"}</h3>
            <p className="fine">
              {pills.length} {ui.pillCount ?? "captions"} · {wordCount} {ui.wordCount ?? "words"}
            </p>
          </div>

          {hasVideo ? (
            <div className="result-video-wrap">
              <canvas ref={canvasRef} width={dims.w} height={dims.h} className="result-canvas" aria-label={ui.previewLabel ?? "Caption preview"} role="img" />
              <video ref={videoElRef} src={videoUrl ?? undefined} muted playsInline preload="metadata" className="result-video" onEnded={() => setPlaying(false)} onError={() => { setVideoError(true); setPlaying(false); }} onCanPlay={() => setVideoError(false)} onLoadedData={() => setVideoError(false)} />
              <div className="play-row">
                <button type="button" className="play-btn" aria-label={playing ? (ui.pause ?? "Pause") : (ui.play ?? "Play")} aria-pressed={playing} disabled={videoError} title={videoError ? "Your browser can't play this preview format — captions and exports still work." : undefined} onClick={togglePlay}>
                  {playing ? "❚❚" : "▶"}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={0.1}
                  className="seek-range"
                  aria-label={ui.seekLabel ?? "Preview position"}
                  onChange={seek}
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
              <div className="aspect-switch" role="radiogroup" aria-label={ui.aspectLabel ?? "Canvas shape"}>
                {ASPECTS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    role="radio"
                    className={`chip${aspect === a.id ? " selected" : ""}`}
                    aria-checked={aspect === a.id}
                    onClick={() => setAspect(a.id)}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="fine">
              {ui.draftNoVideo ?? "Draft restored. Choose the video again to preview and render the burned-in MP4."}
            </p>
          )}


          <div className="pill-strip" role="region" aria-label={ui.pillStripLabel ?? "Caption list"}>
            {noSpeech ? (
              <p className="fine no-speech" role="status">
                {ui.noSpeech
                  ? `${ui.noSpeech} Clip length ${fmtClock(clipSeconds)}.`
                  : `No speech detected in this clip (length ${fmtClock(clipSeconds)}). You can still export the caption files — they will be empty.`}
              </p>
            ) : null}
            {pills.map((p) => (
              <div className="pill" key={p.id}>
                <span className="pill-time">{fmtClock(p.start)}</span>
                {editingId === p.id ? (
                  <div className="pill-edit">
                    <textarea
                      className="pill-edit-input"
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      rows={2}
                      aria-label={ui.editLabel ?? "Edit caption text"}
                    />
                    <div className="pill-edit-btns">
                      <button type="button" className="pill-edit-btn" onClick={() => saveEdit(p)}>
                        {ui.saveEdit ?? "Save"}
                      </button>
                      <button type="button" className="pill-edit-btn" onClick={() => setEditingId(null)}>
                        {ui.cancelEdit ?? "Cancel"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="pill-line">
                      {p.words.map((w, i) => (
                        <span key={i} className="pill-word">{w.w} </span>
                      ))}
                    </p>
                    <button
                      type="button"
                      className="pill-edit-btn"
                      onClick={() => {
                        setEditingId(p.id);
                        setEditText(pillText(p));
                      }}
                    >
                      {ui.editWord ?? "Edit"}
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>

          <div className="export-row">
            <div className="export-btns">
              <button type="button" className="export-btn" disabled={rendering || !hasVideo} title={hasVideo ? undefined : (ui.draftNoVideo ?? "Choose the video again to render the burned-in MP4.")} onClick={() => void renderMp4()}>
                {rendering ? (ui.rendering ?? "Rendering…") : ui.downloadMp4}
              </button>
              <button type="button" className="dl" onClick={() => download(`${baseName}.srt`, toSRT(pills))}>
                {ui.downloadSrt}
              </button>
              <button type="button" className="dl" onClick={() => download(`${baseName}.vtt`, toVTT(pills))}>
                {ui.downloadVtt}
              </button>
              <button type="button" className="dl" onClick={() => download(`${baseName}.txt`, toTXT(pills))}>
                {ui.downloadTxt}
              </button>
            </div>
            {exportInfo ? (
              <p className="export-done" role="status">{exportInfo}</p>
            ) : null}
          </div>
          <div className="offer-card" data-shipsite-paywall="result" data-shipsite-moment="result" data-shipsite-cta="1080p-upgrade" data-shipsite-offer="pro">
              <p className="offer-title">{ui.upsell1080}</p>
              <p className="offer-body">
                {ui.upsell1080Desc}
              </p>
              <a className="offer-btn" data-shipsite-cta="1080p-upgrade" href="/pricing/">
                {ui.offerBtn}
              </a>
              <p className="offer-terms">{ui.offerTerms}</p>
            </div>
        </div>
      ) : null}

      <div className="tool-foot">
        <button type="button" className="sample-btn" data-shipsite-example="caption-generator" onClick={() => void loadSample()}>
          {ui.sampleButton ?? "Try the sample clip"}
        </button>
        <p className="fine sample-credit" data-shipsite-example-credit="caption-generator">
          <a href="https://durian.blender.org/" target="_blank" rel="noopener noreferrer">&ldquo;Sintel&rdquo; trailer</a> by Blender Foundation, CC BY 3.0
        </p>
      </div>
      </div>
    </>
  );
}
