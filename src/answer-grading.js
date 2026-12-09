const particles = new Set("about across after against along around as at away back before by down for from in into off on onto out over through to under up with without".split(" "));

export function normalizeAlternatives(value) {
  return typeof value === "string"
    ? [...new Set(value.split(/\r?\n/).map(line => line.trim()).filter(Boolean))].join("\n")
    : "";
}

function words(value) {
  return value.toLowerCase().normalize("NFC").replace(/[’‘]/g, "'").replace(/[^\p{L}\p{M}\p{N}']+/gu, " ")
    .trim().replace(/^to\s+/, "").split(" ").filter(Boolean);
}

function wordForms(word) {
  const forms = new Set([word]);
  if (word.length <= 3 || particles.has(word)) return forms;
  if (/(ies|ied)$/.test(word)) forms.add(word.slice(0, -3) + "y");
  if (/(ing|ed)$/.test(word)) {
    const base = word.replace(/(ing|ed)$/, "");
    forms.add(base);
    forms.add(base + "e");
    if (/(.)\1$/.test(base)) forms.add(base.slice(0, -1));
  }
  if (word.endsWith("es")) forms.add(word.slice(0, -2));
  if (word.endsWith("s")) forms.add(word.slice(0, -1));
  return forms;
}

function adjacentSwap(answer, target) {
  if (answer.length !== target.length) return false;
  let first = 0;
  while (first < target.length && answer[first] === target[first]) first++;
  return first + 1 < target.length &&
    target.slice(0, first) + target[first + 1] + target[first] + target.slice(first + 2) === answer;
}

function editDistance(a, b) {
  let previousPrevious, previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + Number(a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        current[j] = Math.min(current[j], previousPrevious[j - 2] + 1);
      }
    }
    previousPrevious = previous;
    previous = current;
  }
  return previous[b.length];
}

function wordScore(answer, target) {
  if (answer === target) return 0;
  if (!particles.has(target) && !particles.has(answer)) {
    const acceptableForms = wordForms(target);
    if ([...wordForms(answer)].some(form => acceptableForms.has(form))) return 0;
  }
  if (particles.has(answer)) return Infinity;
  if (adjacentSwap(answer, target)) return 1;
  const limit = particles.has(target) || target.length < 5 ? 0 : target.length >= 12 ? 2 : 1;
  if (!limit || Math.abs(answer.length - target.length) > limit) return Infinity;
  const distance = editDistance(answer, target);
  return distance <= limit ? distance : Infinity;
}

function matches(answer, expected) {
  const allowance = expected.join("").length >= 12 ? 2 : 1;
  const distance = expected.reduce((sum, word, index) => sum + wordScore(answer[index], word), 0);
  return distance <= allowance ? (distance === 0 ? "correct" : "typo") : null;
}

function missingWord(answer, expected) {
  if (answer.length !== expected.length - 1) return null;
  for (const [index, word] of expected.entries()) {
    if (answer.length === 1 && (particles.has(answer[0]) || !particles.has(word))) continue;
    if (matches(answer, expected.filter((_, position) => position !== index))) return word;
  }
  return null;
}

export function gradeAnswer(answer, card) {
  const recalled = words(answer);
  if (!recalled.length) return { kind: "incorrect" };
  const expectedAnswers = [card.front, ...normalizeAlternatives(card.alternatives).split("\n")].map(words).filter(parts => parts.length);
  let nearest = null, partial = null;
  for (const expected of expectedAnswers) {
    if (expected.length === recalled.length) {
      const match = matches(recalled, expected);
      if (match === "correct") return { kind: match };
      if (match === "typo") nearest = { kind: match };
    } else {
      const missing = missingWord(recalled, expected);
      if (missing && !partial) partial = { kind: "almost", missing };
    }
  }
  return nearest || partial || { kind: "incorrect" };
}

export function isAcceptedAnswer(result) {
  return result?.kind === "correct" || result?.kind === "typo";
}
