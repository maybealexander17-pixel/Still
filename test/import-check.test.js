import test from "node:test";
import assert from "node:assert/strict";
import { inspectDeckImport, omitCards } from "../src/import-check.js";
import { sampleDeck } from "../src/sample-deck.js";
import { recallContent } from "../src/study-clues.js";

const card = { front: "take off", back: "To leave the ground.", context: "The plane will _____ soon." };
const existing = { decks: [{ name: "Flight" }], cards: [card] };

test("Repeat import warnings distinguish identical cards from new meanings and examples", () => {
  const incoming = {
    decks: [{ name: "  FLIGHT  " }],
    cards: [
      { ...card, id: "1", front: "take    off" },
      { ...card, id: "2", back: "To become popular." },
      { ...card, id: "3", context: "Can we _____ now?" },
      { ...card, id: "4", alternatives: "lift off" },
      { ...card, id: "5", collocations: "~ on time" }
    ],
    reviews: [{cardId:"1"}, {cardId:"2"}]
  };
  const { existingName, repeated, skipIds } = inspectDeckImport(existing, incoming);
  assert.equal(existingName, "Flight");
  assert.deepEqual(repeated, ["take off"]);
  assert.deepEqual([...skipIds], ["1"]);
  assert.deepEqual(omitCards(incoming, skipIds), { cards: incoming.cards.slice(1), reviews: [{cardId:"2"}] });
  assert.equal(incoming.cards.length, 5);
});

test("The first copy of a repeated word in one file is kept", () => {
  const {skipIds} = inspectDeckImport({ decks: [], cards: [] }, {
    decks: [{name:"Test"}], cards: [{...card,id:"1"}, {...card,id:"2"}]
  });
  assert.deepEqual([...skipIds], ["2"]);
});

test("The five sample expressions have complete examples and speaking cues", () => {
  assert.equal(sampleDeck.cards.length, 5);
  for (const word of sampleDeck.cards) {
    const content = recallContent(word);
    assert.ok(content.hint.includes("_____"));
    assert.equal(content.answer.word, word.front);
    assert.ok(content.collocations.length);
  }
  for (const prompt of sampleDeck.speakingPrompts) {
    for (const word of prompt.words.split("\n")) assert.ok(sampleDeck.cards.some(card => card.front === word));
  }
});
