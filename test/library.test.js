import test from "node:test";
import assert from "node:assert/strict";
import { filterLibraryCards, groupLibraryDecks, matchingDecks } from "../src/library.js";

const cards = [
  { id: "1", deckId: "a", front: "take root", back: "to become established", status: "new" },
  { id: "2", deckId: "a", front: "run", collocations: "~ a company", status: "due" },
  { id: "3", deckId: "b", front: "run", context: "She can ___ fast.", status: "known" },
  { id: "4", deckId: "b", front: "walk", status: "new" }
];
const bookmarks = new Set(["1", "3", "2"]);
function find(filters, saved = bookmarks) {
  return filterLibraryCards(cards, { query: "", ...filters }, saved, card => card.status).map(card => card.id);
}

test("Bookmarks include saved words across decks regardless of review status", () => {
  assert.deepEqual(find({ bookmarked: true }), ["1", "2", "3"]);
  assert.deepEqual(find({ bookmarked: true }, new Set()), []);
  assert.deepEqual(find({ bookmarked: false }), ["1", "2", "3", "4"]);
});

test("Bookmarks combine with status, deck, word, definition, collocation and example filters", () => {
  assert.deepEqual(find({ bookmarked: true, status: "new" }), ["1"]);
  assert.deepEqual(find({ bookmarked: true, query: " run ", category: "b" }), ["3"]);
  assert.deepEqual(find({ bookmarked: true, query: "run", status: "due" }), ["2"]);
  assert.deepEqual(find({ bookmarked: true, query: "COMPANY" }), ["2"]);
  assert.deepEqual(find({ bookmarked: true, query: "established" }), ["1"]);
  assert.deepEqual(find({ bookmarked: true, query: "fast" }), ["3"]);
  assert.deepEqual(find({ bookmarked: true, query: "walk" }), []);
});

test("Deck sorting leaves study order alone and keeps pins above the sorted decks", () => {
  const decks = [
    { id: "a", name: "First" }, { id: "b", name: "April" },
    { id: "c", name: "December" }, { id: "d", name: "Empty" }
  ];
  const words = ["a","b","b","b","c","c"].map((deckId, i) => ({
    deckId, srs: { firstLearnedAt: [0,1,2,4].includes(i) ? "2026-01-01" : null }
  }));
  function order(sort, pins = []) {
    return groupLibraryDecks(decks, words, pins, () => false, sort)
      .flatMap(group => group.items.map(row => row.deck.id));
  }
  assert.deepEqual(order("added"), ["d","c","b","a"]);
  assert.deepEqual(order("name"), ["b","c","d","a"]);
  assert.deepEqual(order("progress"), ["a","b","c","d"]);
  assert.deepEqual(order("progress", ["c"]), ["c","a","b","d"]);
  assert.deepEqual(decks.map(deck => deck.id), ["a","b","c","d"]);
  assert.deepEqual(matchingDecks(decks, " DECem "), [decks[2]]);
});

test("Deck title searches also work inside the bookmark filter", () => {
  const matching = new Set(["b"]);
  assert.deepEqual(filterLibraryCards(cards, {query:"December", bookmarked:true}, bookmarks, card=>card.status, matching), [cards[2]]);
});
