import assert from "node:assert/strict";
import test from "node:test";
import { migrateClubSpeakingPrompts, withClubSpeakingPrompts } from "../src/club-speaking-prompts.js";
import { exportBackup, importBackup } from "../src/transfer.js";

const stamp = "2026-12-01T10:00:00.000Z";
const deck = { id: "builtin-touch-grass", name: "How to Touch Grass", createdAt: stamp, updatedAt: stamp };
const cards = ["a leap of faith", "reap the benefits", "catch on", "land on sth"].map(front => ({ deckId: deck.id, front }));

test("The club deck gets two prompts built from its vocabulary", () => {
  const updated = withClubSpeakingPrompts(deck, cards);
  assert.equal(updated.speakingPrompts.length, 2);
  assert.deepEqual(updated.speakingPrompts.flatMap(prompt => prompt.words.split("\n")), cards.map(card => card.front));
  assert.deepEqual(withClubSpeakingPrompts({ ...deck, id: "old-import" }, cards).speakingPrompts, updated.speakingPrompts);
  assert.equal(withClubSpeakingPrompts(deck, cards.slice(1)), deck);
});

test("Migration keeps learner progress and existing prompts, and does not add a deck", () => {
  const personal = { ...deck, id: "old-import", speakingPrompts: [{ text: "My prompt.", words: "" }] };
  const other = { ...deck, id: "unrelated", name: "My vocabulary" };
  const reviews = [{ cardId: "studied" }];
  const state = { decks: [{ ...deck, name: "My renamed club deck" }, personal, other], cards, reviews, preferences: {} };
  const updated = migrateClubSpeakingPrompts(state);
  assert.equal(updated.decks.length, state.decks.length);
  assert.equal(updated.decks[0].speakingPrompts.length, 2);
  assert.equal(updated.decks[1], personal);
  assert.equal(updated.decks[2], other);
  assert.equal(updated.cards, cards);
  assert.equal(updated.reviews, reviews);
  assert.deepEqual(migrateClubSpeakingPrompts({ ...state, decks: [] }).decks, []);
});

test("Once the default is seen, removing it survives reloads and backup restores", () => {
  const original = migrateClubSpeakingPrompts({ decks: [deck], cards, reviews: [], preferences: {} });
  const removed = { ...original, decks: [deck] };
  assert.equal(migrateClubSpeakingPrompts(removed), removed);
  for (const format of ["txt", "tsv"]) {
    const restored = importBackup(exportBackup({ ...removed, cards: [] }, format));
    assert.equal(restored.preferences.clubSpeakingPromptsVersion, removed.preferences.clubSpeakingPromptsVersion);
    assert.deepEqual(migrateClubSpeakingPrompts(restored).decks, [deck]);
  }
});
