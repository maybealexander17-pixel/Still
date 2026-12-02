import { KokoroTTS, env } from "kokoro-js";

env.wasmPaths = {
  mjs: new URL("../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.mjs", import.meta.url).href,
  wasm: new URL("../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm", import.meta.url).href
};

const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
const VOICES = {
  "en-US": "af_heart",
  "en-GB": "bf_emma"
};

let enginePromise = null;
let voicesReady = false;
let activeRequestId = null;
let queue = Promise.resolve();

function getEngine() {
  if (!enginePromise) {
    enginePromise = KokoroTTS.from_pretrained(MODEL_ID, {
      dtype: "q8",
      device: "wasm",
      progress_callback: progress => {
        if (activeRequestId === null) return;
        self.postMessage({
          type: "progress",
          id: activeRequestId,
          status: progress.status === "done" ? "loading-complete" : "loading",
          file: progress.file || "",
          progress: Number.isFinite(progress.progress) ? progress.progress : null
        });
      }
    }).catch(error => {
      enginePromise = null;
      throw error;
    });
  }
  return enginePromise;
}

async function run(id, text, voice) {
  activeRequestId = id;
  try {
    const engine = await getEngine();
    if (!text) {
      if (!voicesReady) {
        for (const voice of Object.values(VOICES)) await engine.generate("Ready.", { voice });
        voicesReady = true;
      }
      self.postMessage({ type: "ready", id });
      return;
    }
    self.postMessage({ type: "progress", id, status: "generating" });
    const audio = await engine.generate(text, { voice: VOICES[voice] || VOICES["en-US"] });
    self.postMessage({ type: "result", id, blob: audio.toBlob() });
  } catch (error) {
    self.postMessage({ type: "error", id, error: error?.message || "Speech generation failed." });
  } finally {
    activeRequestId = null;
  }
}

self.addEventListener("message", event => {
  const { type, id, text, voice } = event.data || {};
  if (!["synthesize", "warm"].includes(type) || typeof id !== "number") return;
  queue = queue.then(() => run(id, text, voice));
});
