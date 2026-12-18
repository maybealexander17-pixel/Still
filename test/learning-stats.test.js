import test from "node:test";
import assert from "node:assert/strict";
import {
  studyHistory, progressReport, chartData, dateKey, weekStart, rangeStart, streakStats,
  normalizeSpokenWords, speakingCues, toggleSpokenWord, removeSpokenWords
} from "../src/learning-stats.js";

// Sunday at the end of a week that crosses a year boundary.
const today = new Date(2027, 0, 3, 21), monday = weekStart(today);
function review(cardId, daysAgo, rating = "Good", hour = 9) {
  const time = new Date(2027, 0, 3 - daysAgo, hour);
  return { cardId, rating, activity: "review", reviewedAt: time.toISOString() };
}
function learn(id, ago, rating = "Good") {
  return { ...review(id, ago, rating, 1), activity: "learn", learned: rating === "Good" };
}
const report = events => progressReport(studyHistory(events, today), [], monday);

test("Weekly recap separates learning, distinct words, first attempts and total reviews", () => {
  assert.equal(monday, "2026-12-28");
  assert.equal(weekStart(new Date(2027, 0, 4)), "2027-01-04");
  const events = [
    review("a", 0), learn("b", 6), review("a", 1, "Again"), review("a", 7),
    review("c", 1, "Easy"), learn("d", 0, "Again"), learn("b", 6),
    review("b", 6, "Hard"), review("b", 6, "Good", 10), review("e", -1)
  ];
  const original = structuredClone(events);
  assert.deepEqual(report(events), {
    learned: 1, reviewed: 3, reviews: 5, recalled: 1, retained: [], declining: [], active: []
  });
  assert.deepEqual(events, original);
  assert.equal(report([learn("a", 0)]).reviewed, 0);
});

test("Retention requires a successful latest review after a gap of seven calendar days", () => {
  const result = report([
    learn("retained", 7), review("retained", 0, "Easy", 0),
    review("short", 6), review("short", 0, "Good", 23),
    review("unknown", 0), review("failed", 12), review("failed", 0, "Hard"),
    review("lapsed", 20), review("lapsed", 5), review("lapsed", 1, "Again"),
    review("retry", 12), review("retry", 0, "Again"), review("retry", 0, "Good", 10)
  ]);
  assert.deepEqual(result.retained, ["retained"]);
});

test("Getting harder needs previous success, then two difficult first tries on different days", () => {
  const events = [
    review("slip", 14), review("slip", 8, "Hard"), review("slip", 2, "Again"), review("slip", 2, "Good", 11),
    review("oneDay", 9), review("oneDay", 2, "Hard"), review("oneDay", 2, "Again", 12),
    review("always", 2, "Again"), review("always", 0, "Hard"),
    review("past", 20), review("past", 14, "Hard"), review("past", 7, "Hard")
  ];
  assert.deepEqual(report(events).declining, ["slip"]);
  assert.deepEqual(report([...events, review("slip", 0)]).declining, []);
});

test("Local midnight, early morning and late evening count toward the correct day and period", () => {
  const history = studyHistory([
    review("a", 0, "Easy", 0), review("b", 1, "Hard", 23), learn("c", 6),
    review("c", 6), review("d", 7, "Good", 15), review("e", 30), review("f", 90), learn("g", 370)
  ], today);
  const week = chartData(history, "7");
  assert.deepEqual(week.map(day => day.reviewCount), [1, 0, 0, 0, 0, 1, 1]);
  assert.equal(week[0].newCount, 1);
  for (const [range, count] of [["7", 3], ["30", 4], ["90", 5], ["all", 6]]) {
    const data = chartData(history, range);
    assert.equal(data.reduce((total, item) => total + item.reviewCount, 0), count);
    assert.equal(progressReport(history, [], rangeStart(range, today)).reviews, count);
  }
  assert.equal(chartData(studyHistory([], today), "all").length, 7);
});

test("Daily goals and streaks count distinct learned words and allow an unfinished today", () => {
  const events = [learn("a", 3), learn("b", 2), learn("c", 1), learn("c", 1), review("a", 0)];
  assert.deepEqual(streakStats(studyHistory(events, today), 1), { current: 3, best: 3 });
  assert.deepEqual(streakStats(studyHistory(events, today), 2), { current: 0, best: 0 });
  assert.deepEqual(streakStats(studyHistory(events.slice(0, 2), today), 1), { current: 0, best: 2 });
  assert.deepEqual(streakStats(studyHistory([], today), 1), { current: 0, best: 0 });
});

test("Cues match within decks, preserve custom phrases and follow mixed-session card IDs", () => {
  const cards = [{ id: "a", deckId: "x", front: "can’t wait" }, { id: "b", deckId: "y", front: "can't wait" }];
  const cues = speakingCues(cards, "x", "Can't wait\nSomething else");
  assert.deepEqual(cues.map(cue => cue.entry), [{ cardId: "a" }, { deckId: "x", word: "Something else" }]);
  assert.equal(speakingCues(cards, null, "can't wait", ["b"])[0].entry.cardId, "b");
});

test("Active vocabulary is self-reported, reversible per day, deduplicated and resettable", () => {
  const a = { cardId: "a" }, b = { deckId: "x", word: "take a chance" };
  const old = [{ ...a, day: "2026-12-20" }, { ...b, day: monday }];
  const marked = toggleSpokenWord(old, a, dateKey(today));
  const history = studyHistory([], today);
  assert.equal(progressReport(history, old, monday).active.length, 1);
  assert.equal(progressReport(history, marked, monday).active.length, 2);
  assert.equal(progressReport(history, marked, "").active.length, 2);
  assert.deepEqual(toggleSpokenWord(marked, a, dateKey(today)), old);
  assert.deepEqual(removeSpokenWords(marked, new Set(["a"])), [old[1]]);
  assert.deepEqual(removeSpokenWords(marked, new Set(["a"]), "x"), []);
  const saved = [null, { cardId: "missing", day: monday }, { ...a, day: "bad" }, ...marked, ...marked];
  assert.deepEqual(normalizeSpokenWords(saved, new Set(["a"]), new Set(["x"])), marked);
  assert.deepEqual(normalizeSpokenWords(undefined, new Set(), new Set()), []);
});
