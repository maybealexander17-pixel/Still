// Use the learner's calendar day even across offset changes and short DST days.
export function dateKey(value) {
  const d = value instanceof Date ? value : new Date(value);
  return [String(d.getFullYear()).padStart(4, "0"), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}

export function addDays(value, count) {
  const d = new Date(value);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + count);
  return d;
}

const dayNumber = key => Date.parse(key + "T00:00:00Z") / 86400000;
export const weekStart = today => dateKey(addDays(today, -((today.getDay() + 6) % 7)));
export const rangeStart = (range, today) => range === "all" ? "" : dateKey(addDays(today, 1 - Number(range)));
export const retentionDays = 7;

export function studyHistory(reviews, today = new Date()) {
  const end = dateKey(today), days = new Map(), byWord = new Map();
  // Backups can append older reviews. Never reorder the app's review log.
  const sorted = [...reviews].sort((a, b) => a.reviewedAt < b.reviewedAt ? -1 : a.reviewedAt > b.reviewedAt ? 1 : 0);
  for (const event of sorted) {
    const { cardId, activity, rating, learned } = event;
    const day = dateKey(event.reviewedAt);
    if (day > end) continue;
    if (!days.has(day)) days.set(day, { learned: new Set(), reviews: 0 });
    const counts = days.get(day);
    if (learned) counts.learned.add(cardId);
    if (!byWord.has(cardId)) byWord.set(cardId, { firstAttempts: [], difficultDays: 0 });
    const record = byWord.get(cardId);
    if (activity === "review") {
      counts.reviews++;
      const recalled = rating === "Good" || rating === "Easy";
      const gap = record.previous ? dayNumber(day) - dayNumber(record.previous) : 0;
      record.retained = recalled && gap >= retentionDays;
      // Retries still count as reviews, but only the first rating of each day
      // can establish a baseline or change a word's recall trend.
      if (record.firstAttempts.at(-1)?.day !== day) {
        record.firstAttempts.push({ day, recalled });
        if (recalled) {
          record.hadSuccess = true;
          record.difficultDays = 0;
        } else if (record.hadSuccess) record.difficultDays++;
      }
    }
    record.previous = day;
  }
  return { today, end, days, byWord };
}

export function progressReport(history, spoken, start) {
  const learned = new Set(), retained = [], declining = [], active = new Map();
  let reviewed = 0, recalled = 0, reviews = 0;
  for (const [day, counts] of history.days) {
    if (day < start) continue;
    for (const id of counts.learned) learned.add(id);
    reviews += counts.reviews;
  }
  for (const [id, record] of history.byWord) {
    const last = record.firstAttempts.at(-1);
    if (!last || last.day < start) continue;
    reviewed++;
    // One first attempt per word in the chosen period, regardless of retries.
    if (record.firstAttempts.find(attempt => attempt.day >= start).recalled) recalled++;
    // The baseline may be outside the period, but the latest review must be in it.
    if (record.retained) retained.push(id);
    if (record.difficultDays >= 2) declining.push(id);
  }
  for (const entry of spoken) {
    if (entry.day >= start && entry.day <= history.end) active.set(spokenKey(entry), entry);
  }
  return { learned: learned.size, reviewed, reviews, recalled, retained, declining, active: [...active.values()] };
}

export function streakStats(history, goal) {
  let best = 0, run = 0, last;
  for (const [day, counts] of history.days) {
    if (counts.learned.size < goal) continue;
    const number = dayNumber(day);
    run = number === last + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    last = number;
  }
  return { current: dayNumber(history.end) - last <= 1 ? run : 0, best };
}

export function chartData(history, range) {
  const { today, days, end } = history;
  const first = rangeStart(range, today) || days.keys().next().value || dateKey(addDays(today, -6));
  const span = dayNumber(end) - dayNumber(first) + 1;
  const monthly = span > 120, daily = span <= 31;
  let date = new Date(first + "T12:00:00");
  if (monthly) date.setDate(1);
  const items = [...days], buckets = [];
  let i = 0;
  while (i < items.length && items[i][0] < first) i++;
  while (dateKey(date) <= end) {
    const next = monthly ? new Date(date.getFullYear(), date.getMonth() + 1, 1, 12) : addDays(date, daily ? 1 : 7);
    const until = dateKey(next);
    let newCount = 0, reviewCount = 0;
    while (i < items.length && items[i][0] < until) {
      const counts = items[i++][1];
      newCount += counts.learned.size;
      reviewCount += counts.reviews;
    }
    const label = date.toLocaleDateString("en", monthly ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" });
    const short = daily ? date.toLocaleDateString("en", { weekday: "short" }) : monthly ? date.toLocaleDateString("en", { month: "short" }) : label;
    buckets.push({ label, short, newCount, reviewCount });
    date = next;
  }
  return buckets;
}

const term = value => value.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase().replaceAll("’", "'");
export const spokenKey = entry => entry.cardId ? JSON.stringify([entry.cardId]) : JSON.stringify([entry.deckId, term(entry.word)]);

// Prompts can include hand-written cues with no corresponding flashcard.
export function speakingCues(cards, deckId, words, sessionIds) {
  const byTerm = new Map();
  for (const card of cards) {
    if (card.deckId === deckId) byTerm.set(term(card.front), card.id);
  }
  return words.split("\n").filter(Boolean).map((word, i) => {
    const cardId = sessionIds?.[i] || byTerm.get(term(word));
    return { word, entry: cardId ? { cardId } : { deckId, word } };
  });
}

export function normalizeSpokenWords(saved, cardIds, deckIds) {
  const entries = new Map();
  if (!Array.isArray(saved)) return [];
  for (const row of saved) {
    const day = row?.day;
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(dayNumber(day))) continue;
    if (new Date(day).toISOString().slice(0, 10) !== day) continue;
    let entry;
    if (cardIds.has(row.cardId)) entry = { cardId: row.cardId, day };
    else if (deckIds.has(row.deckId) && typeof row.word === "string" && row.word.trim()) {
      entry = { deckId: row.deckId, word: row.word.trim(), day };
    } else continue;
    entries.set(day + spokenKey(entry), entry);
  }
  return [...entries.values()];
}

export function toggleSpokenWord(saved, entry, day) {
  const key = spokenKey(entry);
  const rest = saved.filter(item => item.day !== day || spokenKey(item) !== key);
  return rest.length === saved.length ? [...saved, { ...entry, day }] : rest;
}

export function removeSpokenWords(saved, ids, deckId) {
  return saved.filter(item => item.cardId ? !ids.has(item.cardId) : item.deckId !== deckId);
}
