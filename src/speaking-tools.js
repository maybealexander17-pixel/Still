const time = seconds => Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");

export function mountSpeakingTools(container, options) {
  const available = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  container.innerHTML = `
    <div class="speaking-timer">
      <span class="speaking-clock" role="timer">Timer</span>
      <div class="speaking-length" role="group" aria-label="Speaking timer">
        ${[0, 30, 60].map(s => `<button type="button" data-seconds="${s}">${s ? s + "s" : "Off"}</button>`).join("")}
      </div>
      <button type="button" class="button" data-timer>Start</button>
    </div>
    <div class="speaking-audio">
      <button type="button" class="button" data-record>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3"/></svg>
        <span>Record</span>
      </button>
      <audio controls playsinline preload="metadata" class="hidden" aria-label="Your recording"></audio>
      <button type="button" class="button hidden" data-discard>Delete</button>
      <p class="speaking-kicker"><span role="status"></span><span data-elapsed aria-hidden="true"></span></p>
    </div>`;
  const get = selector => container.querySelector(selector);
  const clock = get(".speaking-clock"), timer = get("[data-timer]");
  const record = get("[data-record]"), discard = get("[data-discard]");
  const audio = get("audio"), note = get("[role=status]"), elapsed = get("[data-elapsed]");
  const lengths = container.querySelectorAll("[data-seconds]");
  let interval, deadline = 0, started = 0, request, recorder, url;
  let disposed = false;

  function update() {
    const running = !!deadline, busy = !!(recorder || request);
    for (const button of lengths) {
      button.disabled = running || busy;
      button.setAttribute("aria-pressed", Number(button.dataset.seconds) === options.seconds);
    }
    clock.textContent = options.seconds ? time(options.seconds) : "Timer";
    timer.classList.toggle("hidden", busy);
    timer.disabled = !options.seconds;
    timer.textContent = running ? "Stop" : "Start";
    record.classList.toggle("hidden", !available || !!url);
    record.classList.toggle("button-primary", !!recorder);
    record.classList.toggle("is-recording", !!recorder);
    record.setAttribute("aria-label", request ? "Cancel microphone request" : recorder ? "Stop recording" : "Record answer");
    record.querySelector("span").textContent = request ? "Cancel" : recorder ? "Stop" : "Record";
    discard.classList.toggle("hidden", !url);
    audio.classList.toggle("hidden", !url);
    elapsed.textContent = "";
    note.textContent = !available ? "Recording is unavailable here. You can still practice aloud."
      : request ? "Waiting for microphone access…"
      : recorder ? "Recording" : url ? "Leaving this prompt clears the recording."
      : options.seconds ? "Recording starts the timer. Audio stays on this device."
      : "Audio stays on this device for this prompt only.";
  }

  function tick() {
    const now = performance.now();
    if (deadline && now >= deadline) {
      stop("Time’s up.");
      clock.textContent = "0:00";
      return;
    }
    if (deadline) clock.textContent = time(Math.ceil((deadline - now) / 1000));
    if (recorder) elapsed.textContent = " · " + time(Math.floor((now - started) / 1000));
  }

  function start() {
    audio.pause();
    if (!deadline && options.seconds) deadline = performance.now() + options.seconds * 1000;
    clearInterval(interval);
    interval = setInterval(tick, 200);
    update();
    tick();
  }

  function stop(message) {
    request = null;
    clearInterval(interval);
    deadline = 0;
    if (recorder) {
      record.disabled = true;
      if (recorder.state !== "inactive") recorder.stop();
      recorder.stream.getTracks().forEach(track => track.stop());
    }
    update();
    if (message) note.textContent = message;
  }

  async function capture() {
    const pending = {};
    request = pending;
    audio.pause();
    update();
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // A late permission grant must never turn on a mic after Cancel or Back.
      if (request !== pending || disposed) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      const media = new MediaRecorder(stream);
      const chunks = [];
      let failed = false;
      media.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      media.onerror = () => { failed = true; if (recorder === media) stop(); };
      media.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        if (disposed || recorder !== media) return;
        const timedOut = clock.textContent === "0:00";
        recorder = null;
        record.disabled = false;
        stop();
        if (failed || !chunks.length) {
          note.textContent = "No audio was captured. Try recording again.";
          return;
        }
        url = URL.createObjectURL(new Blob(chunks, { type: media.mimeType || chunks[0].type }));
        audio.src = url;
        update();
        if (timedOut) {
          clock.textContent = "0:00";
          note.textContent = "Time’s up. Play your answer or delete it to try again.";
        }
      };
      media.start();
      request = null;
      recorder = media;
      started = performance.now();
      start();
    } catch (error) {
      stream?.getTracks().forEach(track => track.stop());
      if (disposed || request !== pending) return;
      request = null;
      update();
      note.textContent = error.name === "NotAllowedError"
        ? "Microphone access is off. Allow it in your browser settings or practice without recording."
        : "Couldn’t start the microphone. You can still practice aloud.";
    }
  }

  function clearAudio() {
    if (!url) return;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    URL.revokeObjectURL(url);
    url = null;
  }

  for (const button of lengths) button.onclick = () => {
    options.seconds = Number(button.dataset.seconds);
    update();
  };
  timer.onclick = () => deadline ? stop() : start();
  record.onclick = () => recorder || request ? stop() : capture();
  discard.onclick = () => { clearAudio(); stop(); record.focus(); };
  audio.onerror = () => {
    if (url) note.textContent = "Playback isn’t available. Delete this take to record again.";
  };
  function hide() {
    audio.pause();
    if (request || recorder || deadline) stop();
  }
  const visibility = () => { if (document.hidden) hide(); };
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("pagehide", hide);
  update();
  return () => {
    disposed = true;
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("pagehide", hide);
    hide();
    clearAudio();
  };
}
