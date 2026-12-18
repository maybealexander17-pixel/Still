// The renderer replaces both faces on every flip. Pick up the visible angle
// before replacement so a second tap can reverse a turn in progress.
export function prepareFlip(previous, flipped) {
  const target = flipped ? 180 : 0;
  let start = 180 - target;
  if (previous && typeof DOMMatrixReadOnly === "function") {
    const transform = getComputedStyle(previous.querySelector(".flashcard-inner")).transform;
    const matrix = new DOMMatrixReadOnly(transform === "none" ? undefined : transform);
    start = Math.atan2(Math.abs(matrix.m13), matrix.m11) * 180 / Math.PI;
  }
  const distance = Math.abs(target - start);
  if (distance < 0.5) return;
  queueMicrotask(() => {
    const card = document.querySelector("#flashcard");
    if (!card || card.dataset.cardId !== previous?.dataset.cardId || card.classList.contains("is-flipped") !== flipped) return;
    // Counter the perspective enlargement of the near edge as it turns.
    // The correction depends on the angle so it also works when reversing.
    const duration = Math.max(90, 260 * distance / 180);
    const frames = [0, .25, .5, .75, 1].map(t => {
      const angle = start + (target - start) * t;
      const scale = 1 - .12 * Math.sin(angle * Math.PI / 180);
      return {transform: `rotateY(${angle}deg) scale(${scale})`};
    });
    const timing = {duration, easing:"cubic-bezier(.36,.04,.22,1)"};
    card.querySelector(".flashcard-inner").animate?.(frames, timing);
    // WebKit can paint a mirrored back face through a scrollable card.
    // Switch faces exactly when the sheet passes edge-on, including reversals.
    const edge = (90 - start) / (target - start);
    if (edge > 0 && edge < 1) {
      for (const face of card.querySelectorAll(".flash-face")) {
        const incoming = face.getAttribute("aria-hidden") === "false";
        const before = incoming ? "hidden" : "visible";
        const after = incoming ? "visible" : "hidden";
        face.animate?.([
          {visibility:before}, {visibility:before, offset:edge},
          {visibility:after, offset:edge}, {visibility:after}
        ], timing);
      }
    }
    const tools = card.parentElement.querySelector(".card-tools");
    tools.animate?.([
      {opacity:1}, {opacity:0, offset:.16}, {opacity:0, offset:.72}, {opacity:1}
    ], {duration});
    if (flipped) {
      card.querySelector(".answer-ink path")?.animate?.([
        {strokeDashoffset:1}, {strokeDashoffset:0}
      ], {delay:duration * .78, duration:260, fill:"backwards", easing:"ease-out"});
    }
  });
}

// Commit the rating immediately. Only the discarded sheet stays for the exit,
// with no live controls, focus or duplicated IDs.
export function dealCard(outgoing, swiped = false) {
  const paper = document.querySelector(".card-paper");
  if (!paper?.animate || !outgoing || outgoing === paper) return;
  paper.animate([
    {transform:"translateY(8px) scale(.964)", opacity:0},
    {transform:"translateY(-1.5px) scale(1.002)", opacity:1, offset:.7},
    {transform:"translateY(0) scale(1)", opacity:1}
  ], {delay:swiped ? 0 : 75, fill:"backwards", duration:220, easing:"cubic-bezier(.25,.68,.35,1)"});
  if (swiped) return;
  outgoing.inert = true;
  outgoing.setAttribute("aria-hidden", "true");
  outgoing.querySelectorAll("[id]").forEach(node => node.removeAttribute("id"));
  outgoing.classList.add("leaving");
  paper.after(outgoing);
  const exit = outgoing.animate([
    {transform:"translateY(0)", opacity:1},
    {transform:"translateY(-18px) rotate(-1.5deg) scale(.98)", opacity:0}
  ], {duration:115, easing:"ease-out"});
  exit.onfinish = exit.oncancel = () => outgoing.remove();
}

export function installCardSwipes({canSwipe, motionEnabled, ratingForSwipe, onSwipe}) {
  let drag = null, suppressClick = null;
  document.addEventListener("click", event => {
    if (suppressClick && event.detail && event.target.closest("#flashcard") === suppressClick) {
      event.preventDefault();
      event.stopImmediatePropagation();
      suppressClick = null;
    }
  }, true);
  document.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = null;
    const card = event.target.closest("#flashcard");
    if (!card || !canSwipe()) return;
    const paper = card.closest(".card-paper");
    if (paper.classList.contains("departing")) return;
    drag = {
      card, paper, id:event.pointerId, x:event.clientX, y:event.clientY,
      threshold:Math.min(90, card.clientWidth * .22),
      motion:motionEnabled(), active:false
    };
  });
  function clearPreview(paper) {
    delete paper.dataset.swipeRating;
    paper.style.removeProperty("--swipe-strength");
  }
  function preview(g, dx) {
    const rating = dx === 0 ? null : ratingForSwipe(Math.sign(dx));
    if (!rating) {
      if (g.paper.dataset.swipeRating) clearPreview(g.paper);
      return;
    }
    // Make short drags visible early, with full color at the release threshold.
    const strength = Math.sqrt(Math.min(1, Math.abs(dx) / g.threshold));
    if (g.paper.dataset.swipeRating !== rating) g.paper.dataset.swipeRating = rating;
    g.paper.style.setProperty("--swipe-strength", String(strength));
    return rating;
  }
  document.addEventListener("pointermove", event => {
    const g = drag;
    if (!g || g.id !== event.pointerId || !g.card.isConnected) return;
    const dx = event.clientX - g.x;
    if (!g.active) {
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(event.clientY - g.y)*1.15) return;
      g.active = true;
      g.card.setPointerCapture?.(g.id);
      g.paper.getAnimations?.().forEach(animation => animation.cancel());
    }
    if (g.motion) {
      g.paper.style.transform = `translateX(${dx}px) rotate(${Math.max(-7, Math.min(7, dx*.024))}deg)`;
    }
    preview(g, dx);
  });
  function release(event) {
    const g = drag;
    if (!g || g.id !== event.pointerId) return;
    drag = null;
    if (!g.card.isConnected) return;
    // A quick flick may finish beyond the last pointermove, or skip it entirely.
    const dx = event.clientX - g.x;
    const accepted = event.type === "pointerup" && Math.abs(dx) >= g.threshold;
    if (!g.active && (!accepted || Math.abs(dx) < Math.abs(event.clientY - g.y)*1.15)) return;
    suppressClick = g.card;
    const direction = Math.sign(dx);
    const start = g.paper.style.transform || "none";
    g.paper.style.transform = "";
    const rating = accepted ? preview(g, dx) : null;
    if (accepted) g.paper.classList.add("departing");
    else clearPreview(g.paper);
    function finish(cancelled = false) {
      if (!accepted) return;
      if (!cancelled && g.card.isConnected && canSwipe()) onSwipe(direction, rating);
      clearPreview(g.paper);
      g.paper.classList.remove("departing");
    }
    if (!g.motion || !g.paper.animate) return finish();
    const exitX = direction * Math.max(window.innerWidth, Math.abs(dx));
    const end = accepted ? `translateX(${exitX}px) rotate(${direction*9}deg)` : "none";
    const motion = g.paper.animate([
      {transform:start, opacity:1}, {transform:end, opacity:accepted ? 0 : 1}
    ], {duration:170, easing:accepted ? "ease-in" : "ease-out"});
    motion.finished.then(() => finish(), () => finish(true));
  }
  document.addEventListener("pointerup", release);
  document.addEventListener("pointercancel", release);
}
