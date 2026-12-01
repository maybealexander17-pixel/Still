const pending = new Map();
let worker = null;
let nextRequestId = 1;

function cancellationError() {
  return new DOMException("Pronunciation was cancelled.", "AbortError");
}

function rejectAll(error) {
  for (const request of pending.values()) request.reject(error);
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
    if (message.type === "result" && message.blob instanceof Blob) request.resolve(message.blob);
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

window.stillSpeech = {
  async synthesize(text, voice, onProgress) {
    const engine = getWorker();
    return new Promise((resolve, reject) => {
      const id = nextRequestId++;
      engine.postMessage({ type: "synthesize", id, text, voice });
      pending.set(id, { resolve, reject, onProgress });
    });
  },
  cancel() {
    disposeWorker(cancellationError());
  }
};
