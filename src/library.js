// Group only the displayed rows. Deck order also controls the study queue.
export const deckSorts = {
  recent: "Recently practiced",
  added: "Newest first",
  name: "A–Z",
  progress: "Most learned (%)"
};

export function groupLibraryDecks(decks, cards, pinnedIds, dueForReview, sort = "recent") {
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
  if (sort !== "recent") {
    // The local deck array is in installation order, even for an old file imported today.
    const items = [...library.values()];
    const progress = item => item.learned / (item.total || 1);
    if (sort === "added") items.reverse();
    if (sort === "name") items.sort((a, b) => a.deck.name.localeCompare(b.deck.name, undefined, { numeric: true, sensitivity: "base" }));
    if (sort === "progress") items.sort((a, b) => progress(b) - progress(a));
    return [{ title: "Pinned", items: pinned }, { title: deckSorts[sort], items }].filter(group => group.items.length);
  }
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

// A bookmark is personal and independent of a card's learning status.
export function matchingDecks(decks, query) {
  const search = query.trim().toLowerCase();
  return decks.filter(deck => deck.name.toLowerCase().includes(search));
}

export function filterLibraryCards(cards, filters, bookmarks, statusOf, matchingDeckIds) {
  const { category, status, query, bookmarked } = filters;
  const search = query.trim().toLowerCase();
  return cards.filter(card =>
    (!bookmarked || bookmarks.has(card.id)) &&
    (!category || card.deckId === category) &&
    (!status || statusOf(card) === status) &&
    (!search || matchingDeckIds?.has(card.deckId) || [card.front, card.back, card.context, card.collocations].join(" ").toLowerCase().includes(search))
  );
}
