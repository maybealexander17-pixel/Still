// Only keep a counter for words with a recent miss or a manual mark.
// A typed mistake and a difficult rating on the same card are one attempt.
export function afterAttempt(previous, { rating, answerKind, scheduled = false }) {
  const miss = rating === "Again" || rating === "Hard" || ["typo", "almost", "incorrect"].includes(answerKind);
  if (miss) {
    return { source: previous?.source === "manual" ? "manual" : previous ? "repeated" : "pending", streak: 0 };
  }
  if (!previous || !scheduled || !["Good", "Easy"].includes(rating)) return previous;
  return previous.streak === 1 ? undefined : { ...previous, streak: 1 };
}

export function isTricky(entry) {
  return entry?.source === "repeated" || entry?.source === "manual";
}

export function setEntry(words, id, entry) {
  if (entry) return { ...words, [id]: entry };
  const next = { ...words };
  delete next[id];
  return next;
}

export function markTricky(words, id, marked) {
  if (isTricky(words[id]) === marked) return words;
  return setEntry(words, id, marked ? { source: "manual", streak: 0 } : undefined);
}

export function trickyCards(cards, { trickyWords, archivedDeckIds }) {
  const archived = new Set(archivedDeckIds);
  return cards.filter(card => !archived.has(card.deckId) && isTricky(trickyWords[card.id]));
}

export function resetTrickyWords(words, ids, deleting = false) {
  const result = { ...words };
  for (const id of ids) {
    if (!deleting && words[id]?.source === "manual") result[id] = { source: "manual", streak: 0 };
    else delete result[id];
  }
  return result;
}

export function normalizeTrickyWords(saved, reviews, cardIds) {
  // An empty collection is intentional. Never resurrect a dismissed word on reload.
  const entries = new Map();
  if (saved && typeof saved === "object" && !Array.isArray(saved)) {
    for (const [id, entry] of Object.entries(saved)) {
      if (!cardIds.has(id) || !["pending", "repeated", "manual"].includes(entry?.source)) continue;
      entries.set(id, { source: entry.source, streak: entry.streak === 1 ? 1 : 0 });
    }
  } else {
    // Older backups only recorded ratings. Use the preceding due date to exclude early reviews.
    const due = new Map();
    for (const review of [...reviews].sort((a, b) => a.reviewedAt.localeCompare(b.reviewedAt))) {
      const { cardId, rating, activity, reviewedAt, nextDueAt } = review;
      if (!cardIds.has(cardId)) continue;
      const scheduled = activity === "review" && (!due.has(cardId) || reviewedAt >= due.get(cardId));
      const next = afterAttempt(entries.get(cardId), { rating, scheduled });
      if (next) entries.set(cardId, next);
      else entries.delete(cardId);
      due.set(cardId, nextDueAt);
    }
  }
  return Object.fromEntries(entries);
}
