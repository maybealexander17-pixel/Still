export const DECK_ICONS = Object.freeze({
  "open-book": "Open book",
  newspaper: "Newspaper",
  letter: "Letter",
  quill: "Quill",
  typewriter: "Typewriter",
  bookmark: "Bookmark",
  "pocket-watch": "Pocket watch",
  key: "Key",
  "desk-lamp": "Desk lamp",
  teacup: "Teacup",
  briefcase: "Briefcase",
  lightbulb: "Lightbulb",
  compass: "Compass",
  globe: "Globe",
  mountain: "Mountain",
  sprig: "Sprig",
  moon: "Moon",
  sailboat: "Sailboat",
  theatre: "Theatre masks",
  radio: "Radio",
  gramophone: "Gramophone",
  "film-camera": "Film camera",
  microphone: "Microphone",
  conversation: "Conversation",
  bicycle: "Bicycle",
  train: "Train",
  magnifier: "Magnifier",
  bookshelf: "Bookshelf",
  hourglass: "Hourglass",
  museum: "Museum"
});

export function normalizeDeckIcon(value) {
  return typeof value === "string" && Object.hasOwn(DECK_ICONS, value) ? value : "";
}

export const MAX_SPEAKING_PROMPTS = 24;
export const MAX_PROMPT_LENGTH = 700;
export const MAX_PROMPT_WORDS_LENGTH = 1000;

export function normalizeSpeakingPrompts(value) {
  if (!Array.isArray(value)) return [];
  const prompts = [];
  for (const prompt of value) {
    if (typeof prompt?.text !== "string" || !prompt.text.trim()) continue;
    const text = prompt.text.trim().slice(0, MAX_PROMPT_LENGTH);
    const words = typeof prompt.words === "string"
      ? [...new Set(prompt.words.slice(0, MAX_PROMPT_WORDS_LENGTH).split(/\r?\n/).map(line => line.trim()).filter(Boolean))].join("\n")
      : "";
    prompts.push({ text, words });
    if (prompts.length === MAX_SPEAKING_PROMPTS) break;
  }
  return prompts;
}

export function deckMetadata(deck) {
  const icon = normalizeDeckIcon(deck?.icon);
  const speakingPrompts = normalizeSpeakingPrompts(deck?.speakingPrompts);
  return { ...(icon ? { icon } : {}), ...(speakingPrompts.length ? { speakingPrompts } : {}) };
}

export function mergePublishedDeckMetadata(deck, shared) {
  const local = deckMetadata(deck);
  const previous = deckMetadata(deck.subscription);
  const next = deckMetadata(shared);
  for (const field of ["icon", "speakingPrompts"]) {
    if (JSON.stringify(local[field]) === JSON.stringify(previous[field])) continue;
    if (Object.hasOwn(local, field)) next[field] = local[field];
    else delete next[field];
  }
  return next;
}
