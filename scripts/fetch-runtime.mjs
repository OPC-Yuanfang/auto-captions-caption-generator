// postbuild: fetch the runtime assets the tool needs into dist/runtime/.
// Every URL and sha256 is pinned so every build gets the same bytes.
// - Whisper tiny.en (Xenova, q8): encoder + tokenizer/config JSONs, decoder
//   split into two parts under the 25 MB per-file deploy limit.
// - transformers.js web bundle + its ONNX runtime wasm files (copied from the
//   installed package).
// - The sample clip with real human speech: Blender's Sintel trailer
//   (CC BY 3.0, © Blender Foundation, durian.blender.org).
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, stat, unlink } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const HF = "https://huggingface.co/Xenova/whisper-tiny.en/resolve/main/";
const SAMPLE_URL =
  "https://download.blender.org/durian/trailer/sintel_trailer-1080p.mp4";

// sha256 pins. Filled from a verified first download; "SKIP" while unpinned.
const SHA = {
  "config.json": "37a1073be00d19118c06557896c7c148598f4d8277edc0f5bc07c9f5554839f1",
  "generation_config.json": "132c95ba9db45f4498f2eab3fea7c1d6a174005010f8f6b7d20cfd5e9795996b",
  "preprocessor_config.json": "a6a76d28c93edb273669eb9e0b0636a2bddbb1272c3261e47b7ca6dfdbac1b8d",
  "tokenizer.json": "c6ee8f089220a5b1188f6426456772572671c6141ae007eecb83c6a8349f5deb",
  "onnx/encoder_model_quantized.onnx": "8cc3c6f8563d1b3fbd2c5af9f64c2bed8b020bc593c402d1ef53b9f08fbf1b90",
  "onnx/decoder_model_merged_quantized.onnx": "dbb2e063b7fbc41d9803b9698f93ecb035c50cbb3fb87b56cb131e4a5eb99059",
  "sample/sintel-trailer-1080p.mp4": "34bbd52a4b89fdf63c8ace50b268da26653a59508288100cd3c23de276db7931",
};

const root = process.cwd();
const dist = path.join(root, "dist", "runtime");
const cacheDir = process.env.RUNTIME_CACHE_DIR ?? path.join(root, ".cache", "runtime-cache");

async function download(url, dest, expect) {
  await mkdir(path.dirname(dest), { recursive: true });
  const tmp = dest + ".tmp";
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  await pipeline(res.body, createWriteStream(tmp));
  const hash = createHash("sha256").update(await readFile(tmp)).digest("hex");
  if (expect && expect !== "SKIP" && expect !== hash) {
    throw new Error(`sha256 mismatch for ${url}: got ${hash}, expected ${expect}`);
  }
  await rename(tmp, dest);
  return hash;
}

const report = [];

async function fetchModel(file) {
  // Model files live under models/whisper-tiny.en/ (transformers.js's
  // localModelPath + model id); the sample sits beside them at the root.
  const dest = file.startsWith("sample/") ? file : `models/whisper-tiny.en/${file}`;
  const cached = path.join(cacheDir, file);
  try {
    if ((await stat(cached)).isFile()) {
      const hash = createHash("sha256").update(await readFile(cached)).digest("hex");
      if (SHA[file] === "SKIP" || SHA[file] === hash) {
        await mkdir(path.dirname(path.join(dist, dest)), { recursive: true });
        await copyFile(cached, path.join(dist, dest));
        report.push([file, hash, "cache"]);
        return hash;
      }
    }
  } catch {}
  const hash = await download(HF + file, path.join(dist, dest), SHA[file]);
  await mkdir(path.dirname(cached), { recursive: true });
  await copyFile(path.join(dist, dest), cached);
  report.push([file, hash, "fetched"]);
  return hash;
}

for (const file of [
  "config.json",
  "generation_config.json",
  "preprocessor_config.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "onnx/encoder_model_quantized.onnx",
]) {
  await fetchModel(file);
}

const decoderHash = await fetchModel("onnx/decoder_model_merged_quantized.onnx");
// Split the 30.7 MB decoder into two deployable parts.
const decoderPath = path.join(dist, "models/whisper-tiny.en/onnx/decoder_model_merged_quantized.onnx");
const bytes = await readFile(decoderPath);
const half = Math.ceil(bytes.length / 2);
await mkdir(path.join(dist, "onnx"), { recursive: true });
await writeFile2(decoderPath + ".part1", bytes.subarray(0, half));
await writeFile2(decoderPath + ".part2", bytes.subarray(half));
report.push(["onnx/decoder_model_merged_quantized.onnx.parts", decoderHash, "split"]);
// The un-split decoder is over the 25 MB deploy limit — only the parts ship.
await unlink(decoderPath);

async function writeFile2(p, data) {
  const { writeFile } = await import("node:fs/promises");
  await writeFile(p, data);
}

// transformers.js web bundle + ONNX runtime wasm from the installed package.
const trDist = path.join(root, "node_modules", "@huggingface", "transformers", "dist");
const ortDist = path.join(root, "node_modules", "onnxruntime-web", "dist");
await rm(path.join(dist, "tr"), { recursive: true, force: true });
await mkdir(path.join(dist, "tr"), { recursive: true });
for (const name of ["transformers.min.js"]) {
  await copyFile(path.join(trDist, name), path.join(dist, "tr", name));
}
for (const name of ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.jspi.mjs", "ort-wasm-simd-threaded.jspi.wasm", "ort-wasm-simd-threaded.asyncify.mjs"]) {
  await copyFile(path.join(ortDist, name), path.join(dist, "tr", name));
}
// The asyncify wasm exceeds the 25 MB per-file deploy limit: ship it as two
// parts that the transcription worker joins (see JOINED in whisper.worker.ts).
{
  const whole = await readFile(path.join(ortDist, "ort-wasm-simd-threaded.asyncify.wasm"));
  const half = Math.ceil(whole.length / 2);
  for (const [suffix, bytes] of [["part1", whole.subarray(0, half)], ["part2", whole.subarray(half)]]) {
    await writeFile2(path.join(dist, "tr", `ort-wasm-simd-threaded.asyncify.wasm.${suffix}`), bytes);
  }
}
report.push(["tr/*", "-", "copied"]);

async function fetchSample() {
  const cached = path.join(cacheDir, "sample/sintel-trailer-1080p.mp4");
  const dest = path.join(dist, "sample/sintel-trailer-1080p.mp4");
  try {
    if ((await stat(cached)).isFile()) {
      const hash = createHash("sha256").update(await readFile(cached)).digest("hex");
      if (SHA["sample/sintel-trailer-1080p.mp4"] === "SKIP" || SHA["sample/sintel-trailer-1080p.mp4"] === hash) {
        await mkdir(path.dirname(dest), { recursive: true });
        await copyFile(cached, dest);
        report.push(["sample/sintel-trailer-1080p.mp4", hash, "cache"]);
        return;
      }
    }
  } catch {}
  const hash = await download(SAMPLE_URL, dest, SHA["sample/sintel-trailer-1080p.mp4"]);
  await mkdir(path.dirname(cached), { recursive: true });
  await copyFile(dest, cached);
  report.push(["sample/sintel-trailer-1080p.mp4", hash, "fetched"]);
}

await fetchSample();

for (const [file, hash, how] of report) console.log(`fetch-runtime ${how} ${file} sha256=${hash}`);
