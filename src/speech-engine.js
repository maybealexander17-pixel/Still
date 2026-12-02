const pending = new Map();
let worker = null;
let nextRequestId = 1;

function cancellationError() {
  return new DOMException("Pronunciation was cancelled.", "AbortError");
}

function rejectAll(error) {
  for (const request of pending.values()) {
    clearTimeout(request.timer);
    request.reject(error);
  }
  pending.clear();
}

function disposeWorker(error) {
  const current = worker;
  worker = null;
  current?.terminate();
  rejectAll(error);
}

function getWorker() {
  if (worker) return worker;
  const engine = new Worker(new URL("./speech-worker.js", import.meta.url), { type: "module" });
  worker = engine;
  engine.addEventListener("message", event => {
    const message = event.data || {};
    const request = pending.get(message.id);
    if (!request) return;
    if (message.type === "progress") {
      request.onProgress?.(message.status, message.progress);
      return;
    }
    pending.delete(message.id);
    clearTimeout(request.timer);
    if (message.type === "result" && message.blob instanceof Blob) request.resolve(message.blob);
    else if (message.type === "ready") request.resolve();
    else request.reject(new Error(message.error || "Speech generation failed."));
  });
  engine.addEventListener("error", event => {
    if (worker !== engine) return;
    disposeWorker(new Error(event.message || "The pronunciation worker could not be started."));
  });
  engine.addEventListener("messageerror", () => {
    if (worker !== engine) return;
    disposeWorker(new Error("The pronunciation response could not be read."));
  });
  return engine;
}

let warmPromise;
const warmListeners = new Set();

function request(type, text, voice, onProgress, timeout) {
  const engine = getWorker();
  return new Promise((resolve, reject) => {
    const id = nextRequestId++;
    const timer = setTimeout(() => disposeWorker(new Error(
      type === "warm" ? "The offline voice download took too long." : "Generating pronunciation took too long."
    )), timeout);
    pending.set(id, { resolve, reject, onProgress, timer });
    engine.postMessage({ type, id, text, voice });
  });
}

async function cacheKey(text, voice) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(voice + "\n" + text));
  const hex = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
  return new URL("./pronunciations/kokoro-q8-v1/" + hex, location.href);
}

let downloadController = null;

function cacheRuntime(signal) {
  if (!import.meta.env.PROD || !navigator.serviceWorker) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const abort = () => finish(cancellationError());
    const timeout = setTimeout(() => finish(new Error("The pronunciation runtime download took too long.")), 45000);
    signal.addEventListener("abort", abort, { once: true });
    function finish(error) {
      clearTimeout(timeout);
      channel.port1.close();
      signal.removeEventListener("abort", abort);
      if (error) reject(error);
      else resolve();
    }
    channel.port1.onmessage = event => finish(event.data.error ? new Error(event.data.error) : null);
    navigator.serviceWorker.ready.then(registration => {
      if (signal.aborted) return;
      registration.active.postMessage({ type: "CACHE_SPEECH_RUNTIME" }, [channel.port2]);
    }).catch(finish);
  });
}

window.stillSpeech = {
  async synthesize(text, voice, onProgress, isCurrent) {
    let cache, key;
    try {
      cache = await caches.open("still-pronunciation-v1");
      key = await cacheKey(text, voice);
      const cached = await cache.match(key);
      if (cached) return cached.blob();
    } catch { /* Playback is available when browser storage is disabled. */ }
    if (warmPromise) await warmPromise;
    if (!isCurrent()) throw cancellationError();
    const blob = await request("synthesize", text, voice, onProgress, 20000);
    if (cache && key) {
      void (async () => {
        await cache.put(key, new Response(blob));
        const entries = await cache.keys();
        await Promise.all(entries.slice(0, Math.max(0, entries.length - 256)).map(entry => cache.delete(entry)));
      })().catch(() => {});
    }
    return blob;
  },
  async download(onProgress) {
    const controller = new AbortController();
    downloadController = controller;
    try {
      await cacheRuntime(controller.signal);
      if (controller.signal.aborted) throw cancellationError();
      await this.warm(onProgress);
    } finally {
      if (downloadController === controller) downloadController = null;
    }
  },
  warm(onProgress) {
    if (onProgress) warmListeners.add(onProgress);
    if (!warmPromise) {
      const report = (status, progress) => {
        for (const listener of warmListeners) listener(status, progress);
      };
      warmPromise = request("warm", null, null, report, 180000).finally(() => {
        warmPromise = null;
        warmListeners.clear();
      });
    }
    return warmPromise;
  },
  cancel() {
    downloadController?.abort();
    disposeWorker(cancellationError());
  }
};
