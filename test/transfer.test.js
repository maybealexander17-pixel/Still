import assert from "node:assert/strict";
import test from "node:test";
import { exportBackup, exportDeck, importBackup, importDeck } from "../src/transfer.js";

const timestamp = "2026-01-15T10:00:00.000Z";
const deck = { id: "deck-1", name: "Expressions", createdAt: timestamp, updatedAt: timestamp };
const preferences = {
  dailyGoal: 8,
  flipAnimation: false,
  shuffleCards: false,
  streakNotifications: true,
  reviewNotifications: true,
  pinnedDeckIds: [deck.id],
  selectedDeckIds: [deck.id]
};
const card = {
  id: "card-1",
  deckId: deck.id,
  front: "to work out",
  back: "to end successfully",
  context: "It worked out.\n\n  Another example:\nCard",
  collocations: 'everything worked out\n"work out well"',
  createdAt: timestamp,
  updatedAt: timestamp,
  dueAt: timestamp,
  srs: {
    easeFactor: 2.5,
    repetitions: 0,
    intervalDays: 0,
    lapses: 0,
    status: "learning",
    learningAttempts: 1,
    lastReviewedAt: timestamp,
    firstLearnedAt: null
  }
};
const review = {
  id: "review-1",
  deckId: deck.id,
  cardId: card.id,
  rating: "Again",
  reviewedAt: timestamp,
  nextDueAt: timestamp,
  activity: "learn",
  learned: false,
  mode: "learn"
};
const state = { schemaVersion: 1, decks: [deck], cards: [card], reviews: [review], preferences };

for (const format of ["txt", "tsv"]) {
  test(`${format.toUpperCase()} preserves multiline cards, learning attempts and settings`, () => {
    assert.deepEqual(importBackup(exportBackup(state, format)), state);
  });

  test(`${format.toUpperCase()} loads backups with zero cards`, () => {
    const empty = { ...state, cards: [], reviews: [] };
    assert.deepEqual(importBackup(exportBackup(empty, format)), empty);
    const settingsOnly = { ...empty, decks: [], preferences: { ...preferences, selectedDeckIds: [] } };
    assert.deepEqual(importBackup(exportBackup(settingsOnly, format)), settingsOnly);
  });

  test(`${format.toUpperCase()} keeps sorted learning and already-known cards`, () => {
    const pending = { ...card, srs: { ...card.srs, introducedAt: timestamp, learningAttempts: 0, lastReviewedAt: null } };
    const known = { ...pending, id: "card-2", dueAt: null, srs: { ...pending.srs, status: "excluded" } };
    const sorted = { ...state, cards: [pending, known], reviews: [] };
    assert.deepEqual(importBackup(exportBackup(sorted, format)), sorted);
    assert.deepEqual(importDeck(exportDeck(deck, [known], [], format)).cards, [known]);
  });

  test(`${format.toUpperCase()} deck exports use deck import`, () => {
    const file = exportDeck(deck, [card], [review], format);
    assert.throws(() => importBackup(file), /Use Import deck/);
    assert.deepEqual(importDeck(file).cards, [card]);
    assert.deepEqual(importDeck(exportDeck(deck, [], [], format)).decks, [deck]);
  });

  test(`${format.toUpperCase()} keeps source links and alternative answers in decks and backups`, () => {
    const withSource = { ...deck, sourceUrl: "https://example.com/story" };
    const withAlternatives = { ...card, alternatives: "work itself out\nend well" };
    const library = { ...state, decks: [withSource], cards: [withAlternatives] };
    assert.deepEqual(importBackup(exportBackup(library, format)), library);
    const imported = importDeck(exportDeck(withSource, [withAlternatives], [review], format));
    assert.deepEqual(imported.decks, [withSource]);
    assert.deepEqual(imported.cards, [withAlternatives]);
  });
}

test("Legacy exports distinguish a missing first-learned field from an explicit blank", () => {
  const file = exportBackup(state, "txt").replace("First learned at: \n", "");
  const restored = importBackup(file);
  assert.equal(restored.cards[0].srs.firstLearnedAt, undefined);
  assert.equal(restored.cards[0].srs.lastReviewedAt, timestamp);
});

test("Rejects a TSV backup without structured records", () => {
  assert.throws(() => importBackup("# Still Backup 1\nword\tdefinition\n"), /record type/);
});

test("Full backups keep deck sharing metadata and individual exports omit it", () => {
  const sharing = {
    publication: { key: "public", privateKey: "private", revision: 1, digest: "digest" },
    subscription: { key: "source", revision: 2, name: "Source deck", bindings: [["remote", "local", ["word", "definition"]]] }
  };
  const deck = { id: "deck-1", name: "Shared", createdAt: "2026-03-08T12:00:00.000Z", updatedAt: "2026-03-08T12:00:00.000Z" };
  const shared = { ...deck, ...sharing };
  const data = { decks: [shared], cards: [], reviews: [], preferences: {} };
  for (const format of ["txt", "tsv"]) {
    assert.deepEqual(importBackup(exportBackup(data, format)).decks, [shared]);
    assert.deepEqual(importDeck(exportDeck(shared, [], [], format)).decks, [deck]);
  }
});

for (const format of ["txt", "tsv"]) {
  test(`${format.toUpperCase()} keeps personal bookmarks in full backups only`, () => {
    const saved = { ...card, id: "saved,card" };
    const library = { ...state, cards: [card, saved],
      preferences: { ...preferences, bookmarkedCardIds: [saved.id, "removed"] } };
    const restored = importBackup(exportBackup(library, format));
    assert.deepEqual(restored.preferences.bookmarkedCardIds, [saved.id]);
    assert.deepEqual(restored.cards, library.cards);
    assert.deepEqual(restored.reviews, library.reviews);
    assert.doesNotMatch(exportDeck(deck, library.cards, library.reviews, format), /bookmarkedCardIds/);
  });
}

for (const format of ["txt", "tsv"]) {
  test(`${format.toUpperCase()} keeps archive membership and deck sorting private to full backups`, () => {
    const library = { ...state, preferences: { ...preferences, archivedDeckIds: [deck.id], deckSort: "progress" } };
    assert.deepEqual(importBackup(exportBackup(library, format)), library);
    assert.doesNotMatch(exportDeck(deck, [card], [review], format), /archivedDeckIds|deckSort/);
  });
}

for (const format of ["txt", "tsv"]) {
  test(`${format.toUpperCase()} keeps Tricky words and partial streaks in full backups only`, () => {
    const saved = { ...card, id: "saved,card" };
    const trickyWords = { [saved.id]: { source: "manual", streak: 1 }, [card.id]: { source: "pending", streak: 0 } };
    const library = { ...state, cards: [card, saved],
      preferences: { ...preferences, trickyWords: { ...trickyWords, removed: { source: "repeated", streak: 0 } } } };
    const restored = importBackup(exportBackup(library, format));
    assert.deepEqual(restored.preferences.trickyWords, trickyWords);
    assert.deepEqual(restored.reviews, library.reviews);
    assert.doesNotMatch(exportDeck(deck, library.cards, library.reviews, format), /trickyWords|manual|pending/);
  });
}

test("Speaking marks round-trip in personal backups only, dropping stale references", () => {
  const day = "2026-12-01";
  const spokenWords = [{ day, cardId: card.id }, { day, deckId: deck.id, word: 'a "private" phrase' }];
  const library = { ...state, preferences: { ...preferences, spokenWords: [...spokenWords, { day, cardId: "lost" }] } };
  for (const format of ["txt", "tsv"]) {
    assert.deepEqual(importBackup(exportBackup(library, format)).preferences.spokenWords, spokenWords);
    assert.doesNotMatch(exportDeck(deck, [card], [review], format), /spokenWords|private/);
  }
});

test("Personal backups preserve the winter palette and the snow switch, including off", () => {
  for (const format of ["txt", "tsv"]) {
    for (const snowfall of [true, false]) {
      const library = { ...state, preferences: { ...preferences, theme: "carol", snowfall } };
      assert.deepEqual(importBackup(exportBackup(library, format)).preferences, library.preferences);
      assert.doesNotMatch(exportDeck(deck, [card], [review], format), /snowfall|carol/);
    }
  }
});
