const MAX_LINK_LENGTH = 256 * 1024;
const MAX_DECK_BYTES = 1024 * 1024;

function cardContent(card) {
  const values = [card.front, card.back, card.context || "", card.collocations || ""];
  while (values.length > 2 && values.at(-1) === "") values.pop();
  return values;
}

export function deckContent(name, cards) {
  return JSON.stringify([name, cards.map(cardContent)]);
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
  const text = deckContent(name, cards);
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > MAX_DECK_BYTES) throw tooBigToShare();

  let payload = "j1." + toBase64(bytes);
  if (typeof CompressionStream === "function") {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
    const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
    if (compressed.length < bytes.length) payload = "g1." + toBase64(compressed);
  }
  if (payload.length > MAX_LINK_LENGTH) throw tooBigToShare();
  return payload;
}

export async function decodeDeckLink(payload) {
  if (payload.length > MAX_LINK_LENGTH) throw new Error("This shared deck link is too large.");
  const match = /^(g1|j1)\.([A-Za-z0-9_-]+)$/.exec(payload);
  if (!match) throw new Error("This deck link is incomplete or uses an unsupported format.");
  if (match[1] === "g1" && typeof DecompressionStream !== "function") {
    throw new Error("This browser cannot open compressed deck links. Try an up-to-date browser or ask for a TXT export.");
  }
  try {
    const bytes = Uint8Array.from(atob(match[2].replaceAll("-", "+").replaceAll("_", "/")), character => character.charCodeAt(0));
    const input = new Blob([bytes]).stream();
    const text = await readDeckText(match[1] === "g1" ? input.pipeThrough(new DecompressionStream("gzip")) : input);
    const data = JSON.parse(text);
    if (!Array.isArray(data) || data.length !== 2) throw new Error();
    const [name, rows] = data;
    if (typeof name !== "string" || !name.trim() || !Array.isArray(rows) || !rows.length) throw new Error();
    const cards = rows.map(row => {
      if (!Array.isArray(row) || row.length < 2 || row.length > 4 || row.some(value => typeof value !== "string")) throw new Error();
      const [front, back, context = "", collocations = ""] = row;
      if (!front.trim() || !back.trim()) throw new Error();
      return { front: front.trim(), back: back.trim(), context, collocations };
    });
    return { name: name.trim(), cards };
  } catch {
    throw new Error("This deck link is damaged or could not be opened.");
  }
}
