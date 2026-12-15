import test from "node:test";
import assert from "node:assert/strict";
import { recallContent, contextGap, studyDefinition } from "../src/study-clues.js";

const card = {
  front:"a leap of faith", back:"A decision made without proof it will work.",
  context:"Moving abroad was _____.", collocations:"take ~\nrequire ~"
};

test("a definition, a separate gap and the completed example share one card", () => {
  const {clue, hint, answer, collocations} = recallContent(card);
  assert.equal(clue, card.back);
  assert.equal(hint, card.context);
  assert.deepEqual(answer, {before:"Moving abroad was ", word:card.front, after:"."});
  assert.equal(collocations, card.collocations);
  assert.equal(contextGap(card), card.context);
});

test("retries lead with a different clue and can hint with the definition", () => {
  const retry = recallContent(card, true);
  assert.equal(retry.clue, card.context);
  assert.equal(retry.hint, card.back);
  assert.deepEqual(retry.answer, recallContent(card).answer);
});

test("use a collocation when the example is missing, never a repeated hint", () => {
  const noExample = {...card,context:"No useful sentence here."};
  assert.equal(recallContent(noExample).hint, "take _____");
  assert.equal(recallContent(noExample).answer, null);
  const simple = {...noExample,collocations:""};
  assert.equal(recallContent(simple).hint, "");
  assert.equal(recallContent(simple,true).clue, card.back);
  assert.equal(recallContent({...simple,context:"take ~",back:"take _____"}).hint, "");
});

test("hide literal answers and accepted alternatives, restore the actual form", () => {
  const example = {front:"catch on", alternatives:"caught on", back:"Become popular. It caught on.",context:"The idea caught on overnight."};
  assert.equal(studyDefinition(example),"Become popular.");
  assert.equal(recallContent(example).hint,"The idea _____ overnight.");
  assert.equal(recallContent(example).answer.word,"caught on");
  const regular = {front:"move",back:"Change location.",context:"They moved away."};
  assert.equal(recallContent(regular).answer.word,"moved");
  assert.equal(contextGap(regular),"They _____ away.");
});

test("avoid attribution and pronunciation clues", () => {
  const example = {front:"frequent",back:"To visit regularly. Stress falls on the second syllable: fre-QUENT.",context:"From the article: _____. I _____ the library."};
  const result = recallContent(example);
  assert.equal(result.clue,"To visit regularly.");
  assert.equal(result.hint,"I _____ the library.");
});

test("preserve capitalization, avoid doubling articles and omit unsafe completions", () => {
  assert.equal(recallContent({...card,context:"_____ is risky."}).answer.word,"A leap of faith");
  assert.equal(recallContent({...card,context:"It was a _____."}).answer.word,"leap of faith");
  assert.equal(recallContent({...card,context:"_____ for one, _____ for all."}).answer,null);
  assert.equal(recallContent({...card,front:"pass sth off as"}).answer,null);
  assert.equal(recallContent({...card,front:"to move",context:"I want to ~."}).answer.word,"move");
});

test("archive corrections apply to an exact example, including copies, and never to edited sentences", () => {
  const source = {front:"take the plunge",back:"Do something risky.",context:"After months of comparing prices, she _____ and bought the skeleton."};
  assert.equal(recallContent(source).answer.word,"took the plunge");
  assert.equal(recallContent({...source,context:"We might _____."}).answer.word,"take the plunge");
  assert.equal(recallContent({...source,front:"decided"}).answer.word,"decided");
});

test("marked forms stay hidden in prompts and appear verbatim on reveal", () => {
  const example = {front:"take the plunge",back:"Decide to do something risky.",context:"She finally [[took the plunge]] and applied."};
  assert.equal(contextGap(example),"She finally _____ and applied.");
  const result = recallContent(example);
  assert.equal(result.hint,contextGap(example));
  assert.equal(result.answer.word,"took the plunge");
  assert.doesNotMatch(result.clue + result.hint, /plunge|\[|\]/);
});

test("review keeps the setup and follow-up around an example", () => {
  const context = "Nobody hands you an interview. You _____ until someone answers. Keep trying!";
  const result = recallContent({...card,front:"bang on doors",context});
  assert.equal(result.hint,context);
  assert.deepEqual(result.answer,{before:"Nobody hands you an interview. You ",word:"bang on doors",after:" until someone answers. Keep trying!"});
  assert.equal(recallContent({...card,context:"Think about it. _____ is risky."}).answer.word,"A leap of faith");
});

test("split phrases keep a readable gapped fallback on reveal", () => {
  const context = "Can you _____ the kids _____ after school?";
  const result = recallContent({...card,front:"pick sb up",context});
  assert.equal(result.answer,null);
  assert.equal(result.gap,context);
  assert.equal(result.hint,context);
});
