import assert from "node:assert/strict";
import test from "node:test";
import {
  afterAttempt, isTricky, markTricky, normalizeTrickyWords, resetTrickyWords, setEntry, trickyCards
} from "../src/tricky-words.js";

const good = { rating: "Good", scheduled: true };
const easy = { rating: "Easy", scheduled: true };
const manual = { source: "manual", streak: 0 };
const missed = { source: "repeated", streak: 0 };

test("Two difficult attempts qualify, including repeated learning misses and accepted typos", () => {
  for (const attempt of [{ rating: "Again" }, { rating: "Hard" }, { ...good, answerKind: "typo" },
    { answerKind: "almost" }, { answerKind: "incorrect" }, { rating: "Hard", answerKind: "incorrect" }]) {
    const once = afterAttempt(undefined, attempt);
    assert.equal(isTricky(once), false);
    assert.deepEqual(afterAttempt(once, attempt), missed);
  }
  assert.equal(afterAttempt(undefined, good), undefined);
});

test("Only two consecutive clean, due reviews clear a word or a pending miss", () => {
  for (const entry of [manual, missed, { source: "pending", streak: 0 }]) {
    const once = afterAttempt(entry, good);
    assert.equal(once.streak, 1);
    assert.equal(afterAttempt(once, { rating: "Easy", scheduled: false }), once);
    assert.equal(afterAttempt(once, { answerKind: "correct" }), once);
    assert.equal(afterAttempt(once, easy), undefined);
    for (const miss of [{ rating: "Again" }, { rating: "Hard" }, { ...good, answerKind: "typo" }]) {
      const failed = afterAttempt(once, miss);
      assert.equal(failed.streak, 0);
      assert.ok(isTricky(afterAttempt(failed, easy)));
    }
  }
});

test("Existing ratings seed the list in time order, without counting early reviews or reviving dismissals", () => {
  const events = [
    ["Again", "learn"], ["Again", "learn"], ["Good", "learn"], ["Easy", "review"], ["Good", "review"]
  ].map(([rating, activity], index) => ({
    cardId: "a", rating, activity, reviewedAt: String(index), nextDueAt: String(index === 2 ? 4 : index + 1)
  })).reverse();
  const ids = new Set(["a"]);
  const initial = normalizeTrickyWords(undefined, events, ids);
  assert.deepEqual(initial, { a: { ...missed, streak: 1 } });
  assert.equal(events[0].reviewedAt, "4");
  assert.deepEqual(normalizeTrickyWords(markTricky(initial, "a", false), events, ids), {});
});

test("Manual marking, undo and reset leave unrelated words alone", () => {
  const initial = { a: { ...missed, streak: 1 } };
  const marked = markTricky(initial, "b", true);
  assert.equal(markTricky(marked, "a", true), marked);
  const successful = setEntry(marked, "a", afterAttempt(marked.a, good));
  assert.deepEqual(successful, { b: manual });
  assert.deepEqual(setEntry(successful, "a", marked.a), marked);
  assert.deepEqual(resetTrickyWords(marked, ["a", "b"]), { b: manual });
  assert.deepEqual(resetTrickyWords(marked, ["b"], true), initial);
  assert.deepEqual(markTricky(marked, "b", false), initial);
});

test("The list skips archived decks and ignores bookmarks and active deck selection", () => {
  const cards = [{ id: "a", deckId: "one" }, { id: "b", deckId: "two" }, { id: "c", deckId: "two" }];
  const prefs = { archivedDeckIds: ["one"], selectedDeckIds: [], bookmarkedCardIds: ["c"], trickyWords: { a: missed, b: manual } };
  assert.deepEqual(trickyCards(cards, prefs), [cards[1]]);
  assert.deepEqual(trickyCards(cards, { ...prefs, archivedDeckIds: [] }), cards.slice(0, 2));
});

test("Loading rejects stale and invalid entries and treats unusual card IDs as plain data", () => {
  const saved = { removed: manual, invalid: {}, ["__proto__"]: { ...missed, streak: 20 } };
  const words = normalizeTrickyWords(saved, [], new Set(["invalid", "__proto__"]));
  assert.deepEqual(words, { ["__proto__"]: missed });
  assert.deepEqual(markTricky(words, "__proto__", false), {});
});
