import { normalizeAlternatives } from "./answer-grading.js";
import { deckMetadata } from "./deck-metadata.js";
import { normalizePublishedSlug } from "./published-decks.js";

const MAX_LINK_LENGTH = 256 * 1024;
const MAX_DECK_BYTES = 1024 * 1024;

export function normalizeSourceUrl(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 2000) return "";
  try {
    const url = new URL(value.trim());
    return (url.protocol === "http:" || url.protocol === "https:") && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

function cardContent(card, expanded) {
  const values = [card.front, card.back, card.context || "", card.collocations || ""];
  if (expanded) values.push(normalizeAlternatives(card.alternatives));
  while (values.length > 2 && values.at(-1) === "") values.pop();
  return values;
}

export function deckContent(name, cards) {
  return JSON.stringify([name, cards.map(card => cardContent(card, true))]);
}

function toBase64(bytes) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

async function readDeckText(stream) {
  const reader = stream.getReader(), decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0, text = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) return text + decoder.decode();
      size += value.byteLength;
      if (size > MAX_DECK_BYTES) throw new Error("This shared deck is too large to open.");
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel();
  }
}

function tooBigToShare() {
  return new Error("This deck is too large for a link. Export it as a TXT or TSV file to share it.");
}

export async function encodeDeckLink(name, cards) {
  if (!cards.length) throw new Error("Add at least one word before sharing this deck.");
  const text = JSON.stringify([name, cards.map(card => cardContent(card, false))]);
  return encodePayload(text, 1);
}

async function encodePayload(text, version) {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > MAX_DECK_BYTES) throw tooBigToShare();

  let payload = `j${version}.` + toBase64(bytes);
  if (typeof CompressionStream === "function") {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
    const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
    if (compressed.length < bytes.length) payload = `g${version}.` + toBase64(compressed);
  }
  if (payload.length > MAX_LINK_LENGTH) throw tooBigToShare();
  return payload;
}

const keyAlgorithm = { name: "ECDSA", namedCurve: "P-256" };
const signAlgorithm = { name: "ECDSA", hash: "SHA-256" };
const utf8 = text => new TextEncoder().encode(text);
const fromBase64 = text => Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), character => character.charCodeAt(0));
const validKey = key => typeof key === "string" && /^[A-Za-z0-9_-]{87}$/.test(key);
const validRevision = revision => Number.isSafeInteger(revision) && revision > 0;
const validCardId = id => typeof id === "string" && id.length > 0 && id.length <= 512;

export function deckSharingMetadata(deck) {
  const { publication, subscription } = deck;
  const sharing = {};
  if (publication && validKey(publication.key) && validRevision(publication.revision) &&
      typeof publication.privateKey === "string" && /^[A-Za-z0-9_-]{80,220}$/.test(publication.privateKey) &&
      typeof publication.digest === "string" && /^[A-Za-z0-9_-]{43}$/.test(publication.digest)) {
    const shortSlug = normalizePublishedSlug(publication.shortSlug);
    sharing.publication = {
      key: publication.key, privateKey: publication.privateKey, revision: publication.revision, digest: publication.digest,
      ...(shortSlug ? { shortSlug } : {})
    };
  }
  if (subscription && validKey(subscription.key) && validRevision(subscription.revision) && typeof subscription.name === "string" &&
      Array.isArray(subscription.bindings) && subscription.bindings.every(pair =>
        Array.isArray(pair) && pair.length === 3 && validCardId(pair[0]) && validCardId(pair[1]) &&
        Array.isArray(pair[2]) && pair[2].length >= 2 && pair[2].length <= 5 && pair[2].every(value => typeof value === "string")) &&
      new Set(subscription.bindings.map(pair => pair[0])).size === subscription.bindings.length &&
      new Set(subscription.bindings.map(pair => pair[1])).size === subscription.bindings.length) {
    const sourceUrl = normalizeSourceUrl(subscription.sourceUrl);
    sharing.subscription = {
      key: subscription.key, revision: subscription.revision, name: subscription.name, bindings: subscription.bindings,
      ...(sourceUrl ? { sourceUrl } : {}), ...deckMetadata(subscription)
    };
  }
  return sharing;
}

export async function publishDeckLink(deck, cards) {
  if (!cards.length && !deck.publication) throw new Error("Add at least one word before sharing this deck.");
  const sourceUrl = normalizeSourceUrl(deck.sourceUrl);
  const details = deckMetadata(deck);
  const hasDetails = Object.keys(details).length > 0;
  const expanded = hasDetails || Boolean(sourceUrl) || cards.some(card => normalizeAlternatives(card.alternatives));
  const rows = cards.map(card => [card.id, ...cardContent(card, expanded)]);
  const extra = hasDetails ? [sourceUrl, details] : expanded ? [sourceUrl] : [];
  const content = JSON.stringify([deck.name, rows, ...extra]);
  const digest = toBase64(new Uint8Array(await crypto.subtle.digest("SHA-256", utf8(content))));
  let publication = deck.publication;
  let privateKey;
  if (publication) {
    privateKey = await crypto.subtle.importKey("pkcs8", fromBase64(publication.privateKey), keyAlgorithm, false, ["sign"]);
    if (digest !== publication.digest) publication = { ...publication, revision: Math.max(Date.now(), publication.revision + 1), digest };
  } else {
    const keys = await crypto.subtle.generateKey(keyAlgorithm, true, ["sign", "verify"]);
    privateKey = keys.privateKey;
    publication = {
      key: toBase64(new Uint8Array(await crypto.subtle.exportKey("raw", keys.publicKey))),
      privateKey: toBase64(new Uint8Array(await crypto.subtle.exportKey("pkcs8", privateKey))),
      revision: Date.now(),
      digest
    };
  }
  const metadata = [publication.key, publication.revision];
  const body = [deck.name, rows, metadata, ...extra];
  const signature = toBase64(new Uint8Array(await crypto.subtle.sign(signAlgorithm, privateKey, utf8(JSON.stringify(body)))));
  return { payload: await encodePayload(JSON.stringify([...body, signature]), hasDetails ? 4 : expanded ? 3 : 2), publication };
}

function parseCard(row, versioned, expanded) {
  if (!Array.isArray(row) || row.some(value => typeof value !== "string")) throw new Error();
  const id = versioned ? row[0] : null, fields = versioned ? row.slice(1) : row;
  if ((versioned && !validCardId(id)) || fields.length < 2 || fields.length > (expanded ? 5 : 4)) throw new Error();
  const [front, back, context = "", collocations = "", alternatives = ""] = fields;
  if (!front.trim() || !back.trim()) throw new Error();
  return { ...(versioned ? { id } : {}), front: front.trim(), back: back.trim(), context, collocations, ...(alternatives ? { alternatives: normalizeAlternatives(alternatives) } : {}) };
}

export async function decodeDeckLink(payload) {
  if (payload.length > MAX_LINK_LENGTH) throw new Error("This shared deck link is too large.");
  const match = /^([gj])([1234])\.([A-Za-z0-9_-]+)$/.exec(payload);
  if (!match) throw new Error("This deck link is incomplete or uses an unsupported format.");
  const version = Number(match[2]), compressed = match[1] === "g", versioned = version >= 2, expanded = version >= 3;
  if (compressed && typeof DecompressionStream !== "function") {
    throw new Error("This browser cannot open compressed deck links. Try an up-to-date browser or ask for a TXT export.");
  }
  try {
    const input = new Blob([fromBase64(match[3])]).stream();
    const text = await readDeckText(compressed ? input.pipeThrough(new DecompressionStream("gzip")) : input);
    const data = JSON.parse(text);
    if (!Array.isArray(data) || data.length !== (versioned ? version + 2 : 2)) throw new Error();
    const [name, rows, metadata] = data;
    const signature = data.at(-1), sourceUrl = expanded ? normalizeSourceUrl(data[3]) : "";
    if (expanded && (typeof data[3] !== "string" || (data[3] && !sourceUrl))) throw new Error();
    if (typeof name !== "string" || !name.trim() || !Array.isArray(rows) || (!versioned && !rows.length)) throw new Error();
    const cards = rows.map(row => parseCard(row, versioned, expanded));
    if (!versioned) return { name: name.trim(), cards };
    if (!Array.isArray(metadata) || metadata.length !== 2 || typeof signature !== "string" ||
        new Set(cards.map(card => card.id)).size !== cards.length) throw new Error();
    const [key, revision] = metadata;
    if (!validKey(key) || !validRevision(revision)) throw new Error();
    const publicKey = await crypto.subtle.importKey("raw", fromBase64(key), keyAlgorithm, false, ["verify"]);
    if (!await crypto.subtle.verify(signAlgorithm, publicKey, fromBase64(signature), utf8(JSON.stringify(data.slice(0, -1))))) {
      throw new Error();
    }
    const details = version >= 4 ? deckMetadata(data[4]) : {};
    return { name: name.trim(), cards, source: { key, revision }, ...(sourceUrl ? { sourceUrl } : {}), ...details };
  } catch {
    throw new Error("This deck link is damaged or could not be opened.");
  }
}

export function deckBinding(sourceCard, localId) {
  return [sourceCard.id, localId, cardContent(sourceCard, true)];
}

export function planDeckUpdate(deck, localCards, shared) {
  const localById = new Map(localCards.map(card => [card.id, card]));
  const bindings = new Map(deck.subscription.bindings.map(([sourceId, localId, content]) => [sourceId, { localId, content }]));
  const remoteIds = new Set(shared.cards.map(card => card.id));
  const removed = new Set();
  for (const [sourceId, { localId, content }] of bindings) {
    const local = localById.get(localId);
    // Keep a removed card as a personal copy if the learner edited it.
    if (!remoteIds.has(sourceId) && local && JSON.stringify(cardContent(local, true)) === JSON.stringify(content)) removed.add(localId);
  }
  const matched = new Map(), added = [], retainedBindings = [];
  const fields = ["front", "back", "context", "collocations", "alternatives"];
  for (const card of shared.cards) {
    const binding = bindings.get(card.id);
    if (!binding) { added.push(card); continue; }
    retainedBindings.push(deckBinding(card, binding.localId));
    const local = localById.get(binding.localId);
    if (!local) continue;
    const changes = {};
    for (const [index, field] of fields.entries()) {
      if ((local[field] || "") === (binding.content[index] || "") && local[field] !== card[field]) changes[field] = card[field];
    }
    if (Object.keys(changes).length) matched.set(local.id, changes);
  }
  return { removed, matched, added, bindings: retainedBindings };
}
