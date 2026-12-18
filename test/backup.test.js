import test from "node:test";
import assert from "node:assert/strict";
import { backupCounts, mergeBackup, shouldRemind } from "../src/backup.js";

const day = 86400000, now = Date.parse("2026-10-12T10:00:00Z");
const ago = days => new Date(now - days * day).toISOString();
const deck = { id: "local", name: "One" };
const word = { id: "a", deckId: deck.id, front: "point", back: "a small dot", srs: { firstLearnedAt: ago(5) } };
const manual = { source: "manual", streak: 1 };
const library = () => ({
  decks: [deck], cards: [word], reviews: [{ id: "r", cardId: "a", deckId: "local", reviewedAt: ago(1) }],
  preferences: { dailyGoal: 6, bookmarkedCardIds: ["a"], selectedDeckIds: ["local"], trickyWords: { a: manual },
    archivedDeckIds: [], pinnedDeckIds: [] }
});
const uid = () => "unique";
test("Backup reminders wait for 25 answers since export and respect a week off", () => {
  const events = Array.from({ length: 25 }, () => ({ reviewedAt: ago(1) }));
  assert.equal(shouldRemind(events.slice(1), null, null, now), false);
  assert.equal(shouldRemind(events, null, null, now), true);
  assert.equal(shouldRemind(events, ago(8), null, now), true);
  assert.equal(shouldRemind(events, ago(2), null, now), false);
  assert.equal(shouldRemind(events, null, ago(6), now), false);
  assert.equal(shouldRemind(events, null, ago(7), now), true);
  events[0].reviewedAt = ago(9);
  assert.equal(shouldRemind(events, ago(8), null, now), false);
});

test("Merging an older backup preserves the local card, history, settings and personal lists", () => {
  const current = library(), incoming = structuredClone(current);
  incoming.cards[0].back = "earlier definition";
  incoming.cards[0].srs.firstLearnedAt = null;
  incoming.preferences.dailyGoal = 20;
  incoming.preferences.bookmarkedCardIds = [];
  incoming.preferences.trickyWords = {};
  incoming.reviews = [];
  assert.deepEqual(mergeBackup(current, incoming, uid), current);
});

test("A reinstalled deck skips exact matches and keeps a distinct meaning with its own progress", () => {
  const current = library(), incoming = library();
  incoming.decks = [{ id: "other", name: " ONE " }];
  incoming.cards = [{ ...word, id: "copy", deckId: "other" },
    { ...word, id: "b", deckId: "other", back: "a purpose" }];
  incoming.reviews = [{ id: "r", deckId: "other", cardId: "b" }];
  incoming.preferences = { ...incoming.preferences, selectedDeckIds: ["other"], bookmarkedCardIds: ["copy", "b"], trickyWords: { b: manual } };
  const merged = mergeBackup(current, incoming, uid);
  assert.deepEqual(backupCounts(merged), { decks: 1, words: 2, learned: 2, reviews: 2, bookmarks: 2 });
  assert.deepEqual(merged.reviews[1], { id: "unique", deckId: "local", cardId: "b" });
  assert.deepEqual(merged.preferences.trickyWords, { a: manual, b: manual });
  assert.deepEqual(mergeBackup(merged, incoming, uid), merged);
  assert.deepEqual(current, library());
});

test("Deck and card metadata survive adding a new archive, including colliding card IDs", () => {
  const incoming = library();
  incoming.decks = [{ id: "book", name: "Two", icon: "sprig", speakingPrompts: [{ text: "Describe it" }] }];
  incoming.cards = [{ ...word, deckId: "book", back: "a sharp tip" }];
  incoming.reviews = [{ id: "s", deckId: "book", cardId: "a" }];
  incoming.preferences = { ...incoming.preferences, selectedDeckIds: [], archivedDeckIds: ["book"], pinnedDeckIds: ["book"] };
  const merged = mergeBackup(library(), incoming, uid);
  assert.deepEqual(merged.decks[1], incoming.decks[0]);
  assert.equal(merged.cards[1].id, "unique");
  assert.equal(merged.reviews[1].cardId, "unique");
  assert.deepEqual(merged.preferences.archivedDeckIds, ["book"]);
  assert.deepEqual(merged.preferences.pinnedDeckIds, ["book"]);
  assert.deepEqual(merged.preferences.bookmarkedCardIds, ["a", "unique"]);
  assert.deepEqual(merged.preferences.trickyWords.unique, manual);
  assert.deepEqual(mergeBackup(merged, incoming, uid), merged);
});

test("Shared decks keep publisher bindings and edited words when local IDs differ", () => {
  const current = library(), incoming = library();
  const subscription = { key: "publisher", revision: 1, bindings: [["first", "a", ["first", "meaning"]]] };
  current.decks = [{ ...deck, subscription }];
  incoming.decks = [{ id: "other", name: "Renamed", subscription: { ...subscription, revision: 2,
    bindings: [["first", "b", ["first", "updated"]], ["second", "c", ["new", "word"]]] } }];
  incoming.cards = [{ ...word, id: "b", deckId: "other", back: "updated" }, { ...word, id: "c", deckId: "other", front: "new" }];
  incoming.reviews = [];
  const merged = mergeBackup(current, incoming, uid);
  assert.deepEqual(merged.cards.map(c => c.id), ["a", "c"]);
  assert.deepEqual(merged.decks[0].subscription.bindings.map(pair => pair[1]), ["a", "c"]);
  assert.equal(merged.decks[0].subscription.revision, 1);
  assert.deepEqual(mergeBackup(merged, incoming, uid), merged);
});

test("Speaking history follows recovered words across ID collisions without replacing local progress", () => {
  const current = library(), incoming = library(), day = "2026-10-10";
  current.preferences.spokenWords = [{ cardId: "a", day }];
  incoming.decks = [{ id: "book", name: "Two" }];
  incoming.cards = [{ ...word, deckId: "book" }];
  incoming.reviews = [];
  incoming.preferences.spokenWords = [{ cardId: "a", day }, { deckId: "book", word: "take a walk", day }];
  const merged = mergeBackup(current, incoming, uid);
  assert.deepEqual(merged.preferences.spokenWords, [
    { cardId: "a", day }, { cardId: "unique", day }, { deckId: "book", word: "take a walk", day }
  ]);
  assert.deepEqual(mergeBackup(merged, incoming, uid), merged);
});
