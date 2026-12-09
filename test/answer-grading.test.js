import assert from "node:assert/strict";
import test from "node:test";
import { gradeAnswer, isAcceptedAnswer, normalizeAlternatives } from "../src/answer-grading.js";

const card = { front: "come up with", alternatives: "think of\ncome up with an idea" };

test("Typed answers accept common word forms, minor typos and explicit alternatives", () => {
  for (const answer of ["  TO COME UP WITH!  ", "coming up with", "think of", "come up with an idea"]) {
    assert.deepEqual(gradeAnswer(answer, card), { kind: "correct" });
  }
  assert.deepEqual(gradeAnswer("come up wiht", card), { kind: "typo" });
  assert.deepEqual(gradeAnswer("acommodation", { front: "accommodation" }), { kind: "typo" });
  assert.ok(isAcceptedAnswer(gradeAnswer("think of", card)));
  assert.equal(normalizeAlternatives(" think of \r\n\r\n think of\r\n devise"), "think of\ndevise");
});

test("Typed answers identify a missing word and reject wrong particles and unrelated guesses", () => {
  const missing = gradeAnswer("come up", card);
  assert.deepEqual(missing, { kind: "almost", missing: "with" });
  assert.equal(isAcceptedAnswer(missing), false);
  assert.deepEqual(gradeAnswer("give", { front: "give in" }), { kind: "almost", missing: "in" });
  assert.deepEqual(gradeAnswer("give on", { front: "give in" }), { kind: "incorrect" });
  assert.deepEqual(gradeAnswer("turn on", { front: "turn off" }), { kind: "incorrect" });
  assert.deepEqual(gradeAnswer("car", { front: "care" }), { kind: "incorrect" });
  assert.deepEqual(gradeAnswer("   ", card), { kind: "incorrect" });
});
