const normalize = text => (text || "").normalize("NFC").trim().replace(/\s+/gu, " ");
const term = text => normalize(text).toLowerCase().replaceAll("’", "'");

// Only offer to skip full matches. A shared spelling can have a different
// meaning, usage, accepted answer or example, even within the same deck.
export function contentKey(card) {
  return JSON.stringify([card.front, card.back, card.collocations, card.context, card.alternatives].map(normalize));
}

export function inspectDeckImport(library, incoming) {
  const names = new Map(library.decks.map(deck => [term(deck.name), deck.name]));
  const known = new Set(library.cards.map(card => term(card.front)));
  const identical = new Set(library.cards.map(contentKey));
  const repeated = new Map();
  const skipIds = new Set();
  for (const card of incoming.cards) {
    const word = term(card.front);
    if (known.has(word)) repeated.set(word, card.front);
    known.add(word);
    const key = contentKey(card);
    if (identical.has(key)) skipIds.add(card.id);
    identical.add(key);
  }
  return {
    existingName: names.get(term(incoming.decks[0].name)),
    repeated: [...repeated.values()],
    skipIds
  };
}

export function omitCards(incoming, skipIds) {
  return {
    cards: incoming.cards.filter(card => !skipIds.has(card.id)),
    reviews: incoming.reviews.filter(review => !skipIds.has(review.cardId))
  };
}
