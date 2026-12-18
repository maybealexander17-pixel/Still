import { contentKey } from "./import-check.js";

const week = 7 * 86400000;
export const reminderAnswers = 25;

export function shouldRemind(reviews, exportedAt, dismissedAt, now = Date.now()) {
  const last = Date.parse(exportedAt) || 0;
  if (now - Math.max(last, Date.parse(dismissedAt) || 0) < week) return false;
  let answers = 0;
  for (const review of reviews) {
    if (Date.parse(review.reviewedAt) > last && ++answers >= reminderAnswers) return true;
  }
  return false;
}

const deckName = name => name.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase();
const sharingKey = deck => deck.subscription?.key || deck.publication?.key;

// A merge only adds material. A matching card keeps its local edits, schedule,
// personal flags and entire history. Replacement is the exact-restore option.
export function mergeBackup(current, incoming, newId) {
  const decks = [...current.decks], cards = [...current.cards], reviews = [...current.reviews];
  const localDecks = new Map(decks.map(deck => [deck.id, deck]));
  const linked = new Map(), named = new Map();
  for (const deck of decks) {
    const key = sharingKey(deck);
    if (key) linked.set(key, deck);
    else {
      const name = deckName(deck.name);
      named.set(name, named.has(name) ? null : deck);
    }
  }

  const targets = new Map(), addedDecks = new Set(), addedCards = new Map();
  const localCards = new Map(cards.map(card => [card.id, card]));
  const linkedMatches = new Set();
  for (const deck of incoming.decks) {
    const key = sharingKey(deck);
    const match = localDecks.get(deck.id) || (key ? linked.get(key) : named.get(deckName(deck.name)));
    targets.set(deck.id, match?.id || deck.id);
    if (!match) {
      decks.push(deck);
      addedDecks.add(deck.id);
    } else if (deck.subscription && match.subscription?.key === key) {
      // The publisher's word IDs survive separate installs and local edits.
      const existing = new Set(match.subscription.bindings.filter(([, id]) => localCards.has(id)).map(([id]) => id));
      for (const [sourceId, id] of deck.subscription.bindings) {
        if (existing.has(sourceId)) linkedMatches.add(id);
      }
    }
  }

  const content = new Map(decks.map(deck => [deck.id, new Set()]));
  for (const card of cards) content.get(card.deckId).add(contentKey(card));
  for (const card of incoming.cards) {
    const deckId = targets.get(card.deckId);
    const local = localCards.get(card.id);
    if (local?.deckId === deckId || linkedMatches.has(card.id)) continue;
    const known = content.get(deckId), key = contentKey(card);
    if (!addedDecks.has(deckId) && known.has(key)) continue;
    const id = local ? newId() : card.id;
    cards.push({ ...card, id, deckId });
    known.add(key);
    addedCards.set(card.id, id);
  }

  // Retain the current publisher version. Bind only the newly added words.
  const bindings = new Map();
  for (const deck of incoming.decks) {
    if (!deck.subscription) continue;
    const target = targets.get(deck.id);
    if (!addedDecks.has(target) && localDecks.get(target).subscription?.key !== deck.subscription.key) continue;
    if (!bindings.has(target)) bindings.set(target, new Map());
    for (const [source, id, fields] of deck.subscription.bindings) {
      if (addedCards.has(id)) bindings.get(target).set(source, [source, addedCards.get(id), fields]);
    }
  }
  for (const [index, deck] of decks.entries()) {
    const changes = bindings.get(deck.id);
    if (!changes?.size) continue;
    const pairs = new Map(deck.subscription.bindings.map(pair => [pair[0], pair]));
    for (const [source, pair] of changes) pairs.set(source, pair);
    decks[index] = { ...deck, subscription: { ...deck.subscription, bindings: [...pairs.values()] } };
  }

  const reviewIds = new Set(reviews.map(review => review.id));
  for (const review of incoming.reviews) {
    if (!addedCards.has(review.cardId)) continue;
    let id = review.id;
    while (reviewIds.has(id)) id = newId();
    reviewIds.add(id);
    reviews.push({ ...review, id, cardId: addedCards.get(review.cardId), deckId: targets.get(review.deckId) });
  }
  const preferences = { ...current.preferences };
  for (const key of ["selectedDeckIds", "archivedDeckIds", "pinnedDeckIds"]) {
    preferences[key] = [...new Set([...preferences[key], ...incoming.preferences[key].filter(id => addedDecks.has(id))])];
  }
  preferences.bookmarkedCardIds = [...preferences.bookmarkedCardIds,
    ...incoming.preferences.bookmarkedCardIds.filter(id => addedCards.has(id)).map(id => addedCards.get(id))];
  preferences.trickyWords = { ...preferences.trickyWords, ...Object.fromEntries(
    Object.entries(incoming.preferences.trickyWords).filter(([id]) => addedCards.has(id))
      .map(([id, entry]) => [addedCards.get(id), entry])
  ) };
  // Like reviews, restore speaking history only for newly recovered words or decks.
  if (incoming.preferences.spokenWords?.length) {
    const restored = incoming.preferences.spokenWords
      .filter(row => row.cardId ? addedCards.has(row.cardId) : addedDecks.has(row.deckId))
      .map(row => row.cardId ? { ...row, cardId: addedCards.get(row.cardId) } : row);
    preferences.spokenWords = [...(preferences.spokenWords || []), ...restored];
  }
  return { ...current, decks, cards, reviews, preferences };
}

export function backupCounts(data) {
  return {
    decks: data.decks.length,
    words: data.cards.length,
    learned: data.cards.filter(card => card.srs.firstLearnedAt).length,
    reviews: data.reviews.length,
    bookmarks: data.preferences.bookmarkedCardIds.length
  };
}
