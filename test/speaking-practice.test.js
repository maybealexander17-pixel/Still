import test from "node:test";
import assert from "node:assert/strict";
import { speakingRounds, hiddenPrompt, speakingAssessment } from "../src/speaking-practice.js";

const card = (id, front, deckId = "deck") => ({ id, deckId, front, back: "An expression" });
const cards = [
  card("1", "go cold turkey"), card("2", "an uphill struggle"),
  card("3", "a leap of faith"), card("4", "play it by ear")
];

test("Deck practice works without teacher prompts and never mutates the library", () => {
  const copy = structuredClone(cards);
  const rounds = speakingRounds(cards, { id: "deck" }, { random: () => 0 });
  assert.deepEqual(cards, copy);
  assert.deepEqual(Object.keys(rounds), ["personal", "connect", "respond"]);
  assert.deepEqual(rounds.personal.map(p => p.cues), rounds.respond.map(p => p.cues));
  assert.notEqual(rounds.personal[0].text, rounds.respond[0].text);
  assert.equal(rounds.personal[0].cues.length, 1);
  assert.deepEqual(speakingRounds([], null), {});
});

test("Recap prioritizes missed words, keeps IDs across decks and offers relevant situations", () => {
  const pool = [cards[0], card("other", "GO   COLD turkey", "another"), card("b", "on the fence", "another"), cards[2]];
  const rounds = speakingRounds(pool, null, { recap: true });
  assert.deepEqual(rounds.connect[0].cues.map(c => c.entry.cardId), ["1", "b", "3"]);
  assert.match(rounds.personal[0].text, /habit/);
  assert.match(rounds.respond[0].text, /screen time/);
  assert.match(rounds.respond[1].text, /job abroad/);
});

test("Stories use two or three distinct words, with a special single-word exercise", () => {
  const single = speakingRounds([cards[0]], null).connect;
  assert.match(single[0].text, /second word/);
  for (let count = 2; count <= 15; count++) {
    const pool = Array.from({ length: count }, (_, i) => card("c" + i, "word " + i));
    const { connect } = speakingRounds(pool, null);
    assert.ok(connect.every(p => [2, 3].includes(p.cues.length)));
    assert.equal(new Set(connect.flatMap(p => p.cues.map(c => c.word))).size, count);
  }
});

test("A teacher prompt preserves deck cues outside the recap, unlinked expressions and empty cue lists", () => {
  const original = { text: "Have you taken a leap of faith? Tell us about it.", words: "a leap of faith\ncustom target" };
  const deck = { cards, id: "deck", speakingPrompts: [original, { text: "Tell a story." }] };
  const { custom } = speakingRounds([cards[1]], deck, { recap: true });
  assert.deepEqual(custom[0].cues.map(c => c.entry), [{ cardId: "3" }, { deckId: "deck", word: "custom target" }]);
  assert.equal(hiddenPrompt(custom[0]), "Have you taken _____? Tell us about it.");
  assert.equal(custom[0].text, original.text);
  assert.deepEqual(custom[1].cues, []);
  assert.deepEqual(Object.keys(speakingRounds([], deck)), ["custom"]);
});

test("Hiding words masks repeated and overlapping targets, including literal punctuation", () => {
  const prompt = { text: "C++? TAKE NOTE. Take notes. Take it.", cues: ["take", "take note", "C++"].map(word => ({ word })) };
  assert.equal(hiddenPrompt(prompt), "_____? _____. _____ notes. _____ it.");
});

test("Self-check can correct an answer without erasing a previous prompt's success", () => {
  assert.deepEqual(speakingAssessment(null, "used", false, false), { rating: "used", used: true });
  assert.deepEqual(speakingAssessment("used", "missed", true, false), { rating: "missed", used: false });
  assert.deepEqual(speakingAssessment(null, "missed", true, true), { rating: "missed", used: true });
  assert.deepEqual(speakingAssessment("used", "used", true, true), { rating: null, used: true });
  assert.deepEqual(speakingAssessment("missed", "toggle", true, true), { rating: "used", used: true });
  assert.deepEqual(speakingAssessment("used", "toggle", true, false), { rating: null, used: false });
});
