const pending = new Map();
let worker = null;
let nextRequestId = 1;

function rejectAll(error) {
  for (const request of pending.values()) request.reject(error);
  pending.clear();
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
    else if (message.type === "error") request.reject(new Error(message.error || "Speech generation failed."));
  });
  worker.addEventListener("error", event => {
    rejectAll(new Error(event.message || "The pronunciation worker could not be started."));
  });
  worker.addEventListener("messageerror", () => {
    rejectAll(new Error("The pronunciation response could not be read."));
  });
  return worker;
}

window.stillSpeech = {
  async synthesize(text, voice, onProgress) {
    if ("serviceWorker" in navigator) await navigator.serviceWorker.ready;
    const engine = getWorker();
    return new Promise((resolve, reject) => {
      const id = nextRequestId++;
      pending.set(id, { resolve, reject, onProgress });
      engine.postMessage({ type: "synthesize", id, text, voice });
    });
  }
};
