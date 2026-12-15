// Group only the displayed rows. Deck order also controls the study queue.
export function groupLibraryDecks(decks, cards, pinnedIds, dueForReview) {
  const library = new Map(decks.map(deck => [
    deck.id, { deck, total: 0, learned: 0, due: 0, lastPractice: 0 }
  ]));
  for (const card of cards) {
    const item = library.get(card.deckId);
    if (!item) continue;
    item.total++;
    if (card.srs.firstLearnedAt) item.learned++;
    if (dueForReview(card)) item.due++;
    const date = card.srs.lastReviewedAt || card.srs.firstLearnedAt;
    if (date) item.lastPractice = Math.max(item.lastPractice, Date.parse(date));
  }

  const pinned = pinnedIds.map(id => library.get(id)).filter(Boolean);
  for (const item of pinned) library.delete(item.deck.id);
  const recent = [...library.values()]
    .filter(item => item.lastPractice)
    .sort((a, b) => b.lastPractice - a.lastPractice)
    .slice(0, 3);
  for (const item of recent) library.delete(item.deck.id);

  return [
    { title: "Pinned", items: pinned },
    { title: "Recently practiced", items: recent },
    { title: pinned.length || recent.length ? "Other decks" : "", items: [...library.values()] }
  ].filter(group => group.items.length);
}
