const pending = new Map();
let worker = null;
let nextRequestId = 1;
let generation = 0;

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
  worker = new Worker(new URL("./speech-worker.js", import.meta.url), { type: "module" });
  worker.addEventListener("message", event => {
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
  worker.addEventListener("error", event => {
    disposeWorker(new Error(event.message || "The pronunciation worker could not be started."));
  });
  worker.addEventListener("messageerror", () => {
    disposeWorker(new Error("The pronunciation response could not be read."));
  });
  return worker;
}

window.stillSpeech = {
  async synthesize(text, voice, onProgress) {
    const requestGeneration = generation;
    if ("serviceWorker" in navigator) await navigator.serviceWorker.ready;
    if (requestGeneration !== generation) throw cancellationError();
    const engine = getWorker();
    return new Promise((resolve, reject) => {
      const id = nextRequestId++;
      pending.set(id, { resolve, reject, onProgress });
      engine.postMessage({ type: "synthesize", id, text, voice });
    });
  },
  cancel() {
    generation++;
    disposeWorker(cancellationError());
  }
};
