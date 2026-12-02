const header = "Still Club Archive 1\n";
const maxSize = 2 * 1024 * 1024;
const filename = "./archives/speaking-club-2026-12.bin";

export function isClubArchive(text) {
  return text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").startsWith(header);
}

export function parseClubArchive(text) {
  if (text.length > maxSize || !isClubArchive(text)) throw new Error("This is not a valid Still club archive.");
  const decks = JSON.parse(text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").slice(header.length));
  const nonempty = value => typeof value === "string" && value.trim();
  if (!Array.isArray(decks) || !decks.length || decks.some(deck => !deck || !nonempty(deck.id) || !nonempty(deck.name) ||
      !Array.isArray(deck.cards) || !deck.cards.length || (deck.aliases!==undefined && (!Array.isArray(deck.aliases)||!deck.aliases.every(nonempty))) ||
      deck.cards.some(card => !card || !nonempty(card.id) || !nonempty(card.front) || !nonempty(card.back) ||
        typeof card.context !== "string" || typeof card.collocations !== "string")) ||
      new Set(decks.map(deck => deck.id)).size !== decks.length ||
      new Set(decks.flatMap(deck => deck.cards.map(card=>card.id))).size !== decks.reduce((total,deck)=>total+deck.cards.length,0)) {
    throw new Error("The club archive contains an invalid category or card.");
  }
  return decks;
}

export async function fetchClubArchive(token, base) {
  if (!/^[\w-]{43}$/.test(token)) throw new Error("This club archive link is incomplete.");
  const response = await fetch(new URL(filename, base));
  if (!response.ok) throw new Error("The club archive could not be downloaded.");
  const buffer = new Uint8Array(await response.arrayBuffer());
  if (buffer.length<29 || buffer.length>maxSize) throw new Error("The club archive could not be opened.");
  const bytes = Uint8Array.from(atob(token.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["decrypt"]);
  const text = await crypto.subtle.decrypt({name:"AES-GCM",iv:buffer.subarray(0,12)},key,buffer.subarray(12));
  return new TextDecoder("utf-8",{fatal:true}).decode(text);
}
