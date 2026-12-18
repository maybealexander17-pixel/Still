import { normalizeAlternatives } from "./answer-grading.js";
import { normalizeSourceUrl } from "./deck-link.js";
import { deckMetadata } from "./deck-metadata.js";
import { normalizeSpokenWords } from "./learning-stats.js";

const NOW = () => new Date().toISOString();
const uid = () => globalThis.crypto?.randomUUID?.() || `still-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const FIELDS = [
  "still_version", "record_type", "id", "deck_id", "card_id", "name", "word",
  "definition", "example", "collocations", "created_at", "updated_at", "due_at",
  "ease_factor", "repetitions", "interval_days", "lapses", "state", "learning_attempts", "last_reviewed_at",
  "first_learned_at", "rating", "reviewed_at", "next_due_at", "activity",
  "learned", "mode", "value", "introduced_at", "sharing", "alternatives", "source_url", "icon", "speaking_prompts"
];

const LABELS = {
  id: "id", deck: "deck_id", deck_id: "deck_id", card: "card_id", card_id: "card_id",
  name: "name", word: "word", front: "word", definition: "definition", back: "definition",
  example: "example", context: "example", collocations: "collocations",
  created: "created_at", created_at: "created_at", updated: "updated_at", updated_at: "updated_at",
  due: "due_at", due_at: "due_at", ease: "ease_factor", ease_factor: "ease_factor",
  repetitions: "repetitions", interval: "interval_days", interval_days: "interval_days",
  lapses: "lapses", state: "state", learning_attempts: "learning_attempts", last_reviewed: "last_reviewed_at", last_reviewed_at: "last_reviewed_at",
  first_learned: "first_learned_at", first_learned_at: "first_learned_at",
  rating: "rating", reviewed: "reviewed_at", reviewed_at: "reviewed_at",
  next_due: "next_due_at", next_due_at: "next_due_at", activity: "activity",
  learned: "learned", mode: "mode", value: "value", introduced_at: "introduced_at", sharing: "sharing", alternatives: "alternatives", source_url: "source_url",
  icon: "icon", speaking_prompts: "speaking_prompts"
};

function textField(label, value) {
  const text = value === null || value === undefined ? "" : String(value);
  const lines = text.split("\n");
  return `${label}: ${lines.shift()}${lines.map(line => `\n  ${line}`).join("")}`;
}

function deckRecords(deck, cards, reviews) {
  return [
    { type: "deck", id: deck.id, name: deck.name, createdAt: deck.createdAt, updatedAt: deck.updatedAt, sourceUrl: deck.sourceUrl, ...deckMetadata(deck) },
    ...cards.map(card => ({ type: "card", ...card })),
    ...reviews.map(review => ({ type: "review", ...review }))
  ];
}

function backupRecords(state) {
  return [
    ...state.decks.map(deck => ({
      type: "deck", ...deck,
      sharing: deck.publication || deck.subscription ? JSON.stringify({ publication: deck.publication, subscription: deck.subscription }) : ""
    })),
    ...state.cards.map(card => ({ type: "card", ...card })),
    ...state.reviews.map(review => ({ type: "review", ...review })),
    ...Object.entries(state.preferences || {}).map(([name, value]) => ({
      type: "preference", name,
      value: ["bookmarkedCardIds", "archivedDeckIds", "trickyWords", "spokenWords"].includes(name) ? JSON.stringify(value) : Array.isArray(value) ? value.join(",") : value
    }))
  ];
}

function recordLines(record) {
  const lines = [];
  if (record.type === "deck") {
    lines.push(textField("ID", record.id), textField("Name", record.name),
      textField("Created", record.createdAt), textField("Updated", record.updatedAt));
    if (record.sharing) lines.push(textField("Sharing", record.sharing));
    if (record.sourceUrl) lines.push(textField("Source URL", record.sourceUrl));
    if (record.icon) lines.push(textField("Icon", record.icon));
    if (record.speakingPrompts?.length) lines.push(textField("Speaking prompts", JSON.stringify(record.speakingPrompts)));
  } else if (record.type === "card") {
    const srs = record.srs || {};
    lines.push(textField("ID", record.id), textField("Deck ID", record.deckId),
      textField("Word", record.front), textField("Definition", record.back),
      textField("Example", record.context), textField("Collocations", record.collocations),
      textField("Created", record.createdAt), textField("Updated", record.updatedAt),
      textField("Due", record.dueAt), textField("Ease factor", srs.easeFactor),
      textField("Repetitions", srs.repetitions), textField("Interval days", srs.intervalDays),
      textField("Lapses", srs.lapses), textField("State", srs.status),
      textField("Learning attempts", srs.learningAttempts), textField("Last reviewed at", srs.lastReviewedAt),
      textField("First learned at", srs.firstLearnedAt));
    if (record.alternatives) lines.push(textField("Alternatives", record.alternatives));
    if (srs.introducedAt) lines.push(textField("Introduced at", srs.introducedAt));
  } else if (record.type === "review") {
    lines.push(textField("ID", record.id), textField("Deck ID", record.deckId),
      textField("Card ID", record.cardId), textField("Rating", record.rating),
      textField("Reviewed at", record.reviewedAt), textField("Next due at", record.nextDueAt),
      textField("Activity", record.activity), textField("Learned", record.learned),
      textField("Mode", record.mode));
  } else {
    lines.push(textField("Name", record.name), textField("Value", record.value));
  }
  return lines.join("\n");
}

function toText(records, backup) {
  let output = backup ? "Still Backup 1" : "Still Deck 1";
  let previousType = null;
  for (const record of records) {
    const heading = record.type === "deck" && !backup && !previousType
      ? `Deck: ${record.name || "Imported deck"}`
      : record.type[0].toUpperCase() + record.type.slice(1);
    output += `\n\n${heading}`;
    const body = recordLines(record);
    if (heading.startsWith("Deck:")) {
      output += `\n${body.split("\n").filter(line => !line.startsWith("Name: ")).join("\n")}`;
    } else if (body) output += `\n${body}`;
    previousType = record.type;
  }
  return `${output}\n`;
}

function tsvEscape(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[\t\r\n"]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function rowFor(record) {
  const cardSRS = record.type === "card" ? record.srs || {} : {};
  const values = {
    still_version: 1, record_type: record.type, id: record.id,
    deck_id: record.deckId || record.deck_id, card_id: record.cardId,
    name: record.name, word: record.front, definition: record.back,
    example: record.context, collocations: record.collocations,
    created_at: record.createdAt, updated_at: record.updatedAt, due_at: record.dueAt,
    ease_factor: cardSRS.easeFactor, repetitions: cardSRS.repetitions,
    interval_days: cardSRS.intervalDays, lapses: cardSRS.lapses,
    state: cardSRS.status, learning_attempts: cardSRS.learningAttempts,
    last_reviewed_at: cardSRS.lastReviewedAt, first_learned_at: cardSRS.firstLearnedAt,
    rating: record.rating, reviewed_at: record.reviewedAt, next_due_at: record.nextDueAt, introduced_at: cardSRS.introducedAt,
    activity: record.activity, learned: record.learned, mode: record.mode, value: record.value, sharing: record.sharing, alternatives: record.alternatives, source_url: record.sourceUrl,
    icon: record.icon, speaking_prompts: record.speakingPrompts?.length ? JSON.stringify(record.speakingPrompts) : ""
  };
  return FIELDS.map(field => tsvEscape(values[field])).join("\t");
}

function toTSV(records, backup) {
  return `# ${backup ? "Still Backup 1" : "Still Deck 1"}\n${FIELDS.join("\t")}\n${records.map(rowFor).join("\n")}\n`;
}

function parseTextRecords(text) {
  const records = [];
  let current = null;
  let currentField = null;
  const flush = () => { if (current) records.push(current); current = null; currentField = null; };
  const start = type => { flush(); current = { type }; };
  const lines = text.replace(/^\uFEFF/, "").replaceAll("\r\n", "\n").replaceAll("\r", "\n").split("\n");
  lines.forEach((line, index) => {
    if (current && currentField && (line.startsWith("  ") || /^\s+\S/.test(line))) {
      current[currentField] += `\n${line.startsWith("  ") ? line.slice(2) : line.trimStart()}`;
      return;
    }
    if (!line.trim() || /^Still (Deck|Backup) 1\s*$/.test(line.trim())) return;
    if (/^(Deck|Card|Review|Preference)$/.test(line.trim())) {
      start(line.trim().toLowerCase());
      return;
    }
    const match = line.match(/^([A-Za-z][A-Za-z ]*):\s?(.*)$/);
    if (!match) throw new Error(`TXT line ${index + 1} is not a recognized field.`);
    const label = match[1].trim().toLowerCase();
    if (label === "deck") {
      start("deck");
      current.name = match[2];
      currentField = "name";
      return;
    }
    if (label === "word" && (!current || current.type !== "card" || current.word !== undefined)) start("card");
    if (!current) throw new Error(`TXT line ${index + 1} appears before a deck or card.`);
    const key = label.replaceAll(" ", "_");
    const field = LABELS[key] || LABELS[label];
    if (!field) throw new Error(`TXT line ${index + 1} uses the unknown field “${match[1]}”.`);
    current[field] = match[2];
    currentField = field;
  });
  flush();
  return records;
}

function parseTSVRows(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field === "") quoted = true;
    else if (char === "\t") { row.push(field); field = ""; }
    else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some(value => value !== "")) rows.push(row);
      row = [];
    } else field += char;
  }
  if (quoted) throw new Error("The TSV file contains an unclosed quoted field.");
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function parseTSVRecords(text, backup = false) {
  const rows = parseTSVRows(text);
  let deckName = "Imported deck";
  while (rows.length && rows[0][0]?.startsWith("#")) {
    const comment = rows.shift()[0];
    if (comment.startsWith("# Deck:")) deckName = comment.slice(7).trim() || deckName;
  }
  if (!rows.length) throw new Error("The TSV file is empty.");
  const headers = rows.shift().map(header => header.trim().toLowerCase());
  if (headers.includes("record_type")) {
    return rows.map((row, index) => {
      if (row.length > headers.length) throw new Error(`TSV row ${index + 2} has too many columns.`);
      const record = {};
      headers.forEach((header, i) => { if (FIELDS.includes(header) && i < row.length) record[header] = row[i]; });
      record.type = record.record_type;
      delete record.record_type;
      return record;
    });
  }
  if (backup) throw new Error("The TSV backup is missing its record type column.");
  const records = [{ type: "deck", name: deckName }];
  rows.forEach((row, index) => {
    const card = { type: "card" };
    headers.forEach((header, i) => {
      const field = LABELS[header] || LABELS[header.replaceAll(" ", "_")];
      if (field) card[field] = row[i] || "";
    });
    if (!card.word || !card.definition) throw new Error(`TSV card row ${index + 2} needs both a word and a definition.`);
    records.push(card);
  });
  return records;
}

function recordsToState(records, singleDeck) {
  const decks = records.filter(record => record.type === "deck");
  const cards = records.filter(record => record.type === "card");
  const reviews = records.filter(record => record.type === "review");
  const preferences = {};
  if (singleDeck && decks.length !== 1) throw new Error("A deck import must contain exactly one deck.");
  if (!singleDeck && !decks.length && (cards.length || reviews.length)) throw new Error("The backup is missing its decks.");
  if (cards.some(card => !card.word?.trim() || !card.definition?.trim())) throw new Error("Each card needs both a word and a definition.");
  const timestamp = NOW();
  const deckIdMap = new Map();
  const normalizedDecks = decks.map(deck => {
    const id = deck.id || uid();
    deckIdMap.set(deck.id || id, id);
    const sharing = !singleDeck && deck.sharing ? JSON.parse(deck.sharing) : {};
    const sourceUrl = normalizeSourceUrl(deck.source_url);
    const details = deckMetadata({ icon: deck.icon, speakingPrompts: deck.speaking_prompts ? JSON.parse(deck.speaking_prompts) : [] });
    return {
      id, name: (deck.name || "Imported deck").trim(), createdAt: deck.created_at || timestamp, updatedAt: deck.updated_at || timestamp,
      ...(sourceUrl ? { sourceUrl } : {}),
      ...details,
      ...(sharing?.publication ? { publication: sharing.publication } : {}),
      ...(sharing?.subscription ? { subscription: sharing.subscription } : {})
    };
  });
  const firstDeckId = normalizedDecks[0]?.id;
  const cardIdMap = new Map();
  const normalizedCards = cards.map(card => {
    const id = card.id || uid();
    cardIdMap.set(card.id || id, id);
    const deckId = deckIdMap.get(card.deck_id) || (singleDeck ? firstDeckId : card.deck_id);
    const alternatives = normalizeAlternatives(card.alternatives);
    return {
      id, deckId, front: (card.word || "").trim(), back: (card.definition || "").trim(),
      context: card.example || "", collocations: card.collocations || "",
      ...(alternatives ? { alternatives } : {}),
      createdAt: card.created_at || timestamp, updatedAt: card.updated_at || timestamp,
      dueAt: card.state === "excluded" ? null : card.due_at || timestamp,
      srs: {
        easeFactor: Number(card.ease_factor) || 2.5,
        repetitions: Number(card.repetitions) || 0,
        intervalDays: Number(card.interval_days) || 0,
        lapses: Number(card.lapses) || 0,
        status: card.state || undefined,
        learningAttempts: Number(card.learning_attempts) || 0,
        lastReviewedAt: card.last_reviewed_at || null,
        firstLearnedAt: card.first_learned_at === undefined ? undefined : card.first_learned_at || null,
        ...(card.introduced_at ? { introducedAt: card.introduced_at } : {})
      }
    };
  });
  const normalizedReviews = reviews.map(review => ({
    id: review.id || uid(), deckId: deckIdMap.get(review.deck_id) || review.deck_id,
    cardId: cardIdMap.get(review.card_id) || review.card_id,
    rating: review.rating, reviewedAt: review.reviewed_at || timestamp,
    nextDueAt: review.next_due_at || timestamp, activity: review.activity || "review",
    learned: review.learned === true || review.learned === "true", mode: review.mode || "mixed"
  }));
  records.filter(record => record.type === "preference").forEach(preference => {
    if (preference.name === "spokenWords") {
      const saved = JSON.parse(preference.value || "[]");
      if (!Array.isArray(saved)) throw new Error("Invalid speaking activity in backup.");
      preferences.spokenWords = normalizeSpokenWords(saved, cardIdMap, deckIdMap);
    } else if (preference.name === "trickyWords") {
      const words = JSON.parse(preference.value || "{}");
      if (!words || typeof words !== "object" || Array.isArray(words)) throw new Error("Invalid tricky words in backup.");
      preferences.trickyWords = Object.fromEntries(Object.entries(words)
        .filter(([id]) => cardIdMap.has(id)).map(([id, entry]) => [cardIdMap.get(id), entry]));
    } else if (["bookmarkedCardIds", "archivedDeckIds"].includes(preference.name)) {
      const ids = JSON.parse(preference.value || "[]");
      if (!Array.isArray(ids)) throw new Error("Invalid saved list in backup.");
      const map = preference.name === "archivedDeckIds" ? deckIdMap : cardIdMap;
      preferences[preference.name] = ids.filter(id => map.has(id)).map(id => map.get(id));
    } else if (["selectedDeckIds", "pinnedDeckIds", "installedBuiltinDeckIds"].includes(preference.name)) preferences[preference.name] = (preference.value || "").split(",").filter(Boolean);
    else if (["dailyGoal", "builtinReferenceVersion", "clubSpeakingPromptsVersion"].includes(preference.name)) preferences[preference.name] = Number(preference.value);
    else if (["flipAnimation", "shuffleCards", "reviewNotifications", "streakNotifications", "snowfall"].includes(preference.name)) preferences[preference.name] = preference.value === "true";
    else preferences[preference.name] = preference.value || null;
  });
  return { schemaVersion: 1, decks: normalizedDecks, cards: normalizedCards, reviews: normalizedReviews, preferences };
}

function parseRecords(text) {
  const firstLine = text.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0];
  if (firstLine.startsWith("#") || firstLine.includes("\t")) return parseTSVRecords(text);
  return parseTextRecords(text);
}

export function exportDeck(deck, cards, reviews, format) {
  const records = deckRecords(deck, cards, reviews);
  return format === "txt" ? toText(records, false) : toTSV(records, false);
}

export function exportBackup(state, format) {
  const records = backupRecords(state);
  return format === "txt" ? toText(records, true) : toTSV(records, true);
}

export function importDeck(text) {
  return recordsToState(parseRecords(text), true);
}

export function importBackup(text) {
  const firstLine = text.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0].trim();
  if (!/^(?:# )?Still Backup 1$/.test(firstLine)) {
    throw new Error("Choose a Still Backup 1 TXT or TSV file. Use Import deck for a single deck.");
  }
  const records = firstLine.startsWith("#") ? parseTSVRecords(text, true) : parseTextRecords(text);
  if (!records.length || records.some(record => !["deck", "card", "review", "preference"].includes(record.type))) {
    throw new Error("The backup does not contain valid Still records.");
  }
  return recordsToState(records, false);
}

if (typeof window !== "undefined") {
  window.stillTransfer = { exportDeck, exportBackup, importDeck, importBackup };
}
