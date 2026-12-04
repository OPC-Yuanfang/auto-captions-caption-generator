// The transcription worker. It loads the Whisper tiny.en model from this
// site's own /runtime/ origin (never a third-party host) and runs the whole
// job off the main thread, posting stage and progress messages back.

/// <reference lib="webworker" />
export {};

const scope = self as unknown as DedicatedWorkerGlobalScope;

const MODEL_DIR = "/runtime/models/whisper-tiny.en/";
const RUNTIME_DIR = "/runtime/tr/";

// The quantized decoder is 30.7 MB, over the 25 MB static-asset limit, so the
// build splits it into two parts under the model directory. transformers.js
// fetches the model file by URL, so intercept that one fetch here and join the
// parts back into a single byte stream.
const realFetch = scope.fetch.bind(scope);
scope.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = typeof input === "string" ? input : input instanceof Request ? input.url : String(input);
  // Files larger than the deploy's per-file limit ship as .part1/.part2 and
  // are joined here, in the worker, before the model sees them.
  const JOINED = [
    "decoder_model_merged_quantized.onnx",
    "ort-wasm-simd-threaded.asyncify.wasm",
  ];
  if (JOINED.some((name) => url.endsWith(name))) {
    const [a, b] = await Promise.all([
      realFetch(url + ".part1", init),
      realFetch(url + ".part2", init),
    ]);
    if (!a.ok || !b.ok) throw new Error(`decoder parts failed: ${a.status}/${b.status}`);
    const left = new Uint8Array(await a.arrayBuffer());
    const right = new Uint8Array(await b.arrayBuffer());
    const joined = new Uint8Array(left.length + right.length);
    joined.set(left, 0);
    joined.set(right, left.length);
    return new Response(joined, { status: 200 });
  }
  return realFetch(input as RequestInfo, init);
};

type InMsg = { type: "transcribe"; audio: Float32Array; sampleRate: number };
type OutMsg =
  | { type: "stage"; stage: "model"; pct: number; file?: string }
  | { type: "progress"; done: number; total: number }
  | { type: "done"; words: { w: string; s: number; e: number }[] }
  | { type: "error"; message: string };

scope.onmessage = async (event: MessageEvent<InMsg>) => {
  const msg = event.data;
  if (msg.type !== "transcribe") return;
  const post = (m: OutMsg) => scope.postMessage(m);
  try {
    // Turbopack must leave this as a runtime import: the module only exists
    // under dist/runtime after the build.
    const tf = (await import(/* turbopackIgnore: true */ RUNTIME_DIR + "transformers.min.js")) as any;
    const env = tf.env;
    env.allowLocalModels = true;
    env.allowRemoteModels = false;
    env.localModelPath = MODEL_DIR.replace(/[^/]*\/$/, "");
    if (env.backends?.onnx?.wasm) env.backends.onnx.wasm.wasmPaths = RUNTIME_DIR;

    const transcriber = await tf.pipeline("automatic-speech-recognition", "whisper-tiny.en", {
      device: "wasm",
      dtype: { encoder_model: "q8", decoder_model_merged: "q8" },
      progress_callback: (p: any) => {
        if (p?.status === "progress" && typeof p.progress === "number") {
          post({ type: "stage", stage: "model", pct: p.progress, file: p.file });
        }
      },
    });

    const duration = msg.audio.length / msg.sampleRate;
    const total = Math.max(1, Math.ceil(duration / 25));

    let run;
    try {
      run = await transcriber(msg.audio, {
        chunk_length_s: 30,
        stride_length_s: 5,
        return_timestamps: "word",
        chunk_callback: () => post({ type: "progress", done: Math.min(total, doneChunks() + 1), total }),
        callback_function: () => {}, // keep streaming behaviour predictable
      });
    } catch {
      // Word timestamps need alignment heads; fall back to segment timing and
      // spread each segment's words across it.
      run = await transcriber(msg.audio, {
        chunk_length_s: 30,
        stride_length_s: 5,
        return_timestamps: true,
        chunk_callback: () => post({ type: "progress", done: Math.min(total, doneChunks() + 1), total }),
      });
    }
    let done = 0;
    function doneChunks() {
      return done++;
    }

    const words: { w: string; s: number; e: number }[] = [];
    const chunks: any[] = (run as any)?.chunks ?? [];
    if (chunks.length && Array.isArray(chunks[0]?.timestamp)) {
      for (const c of chunks) {
        const text = String(c.text ?? "").trim();
        if (!text) continue;
        const [s, e] = c.timestamp;
        words.push({ w: text, s: s ?? 0, e: e ?? (s ?? 0) + 0.4 });
      }
    } else {
      const text = String((run as any)?.text ?? "").trim();
      if (text) {
        const parts = text.split(/\s+/);
        const span = Math.max(0.5, duration * 0.9);
        let t = 0.2;
        for (const w of parts) {
          const d = span / parts.length;
          words.push({ w, s: t, e: t + d });
          t += d;
        }
      }
    }
    post({ type: "done", words });
  } catch (err: any) {
    post({ type: "error", message: String(err?.message ?? err) + (err?.stack ? " :: " + String(err.stack).slice(0, 400) : "") });
  }
};
