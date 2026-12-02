import assert from "node:assert/strict";
import test from "node:test";
import { encodeDeckLink, decodeDeckLink } from "../src/deck-link.js";

test("Deck links keep Unicode, multiline examples and collocations without private metadata", async () => {
  const name = "Клуб · vocab 📚";
  const cards = [{ front: "say hi", back: "ação", context: "She said hi.\nОн поздоровался.", collocations: "~ warmly" }];
  const link = await encodeDeckLink(name, cards.map(card => ({ ...card, dueAt: "PRIVATE", srs: { repetitions: 7 }, id: "SECRET" })));
  assert.match(link, /^(g1|j1)\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(await decodeDeckLink(link), { name, cards });
});

test("Repetitive decks use compression and retain empty optional fields", async () => {
  const cards = Array.from({ length: 20 }, (_, index) => ({ front: "word " + index, back: "a short shared definition", context: "", collocations: "" }));
  const link = await encodeDeckLink("Expressions", cards);
  assert.match(link, /^g1\./);
  assert.ok(link.length < 500);
  assert.deepEqual((await decodeDeckLink(link)).cards, cards);
});

test("Plain links work and malformed, empty and oversized decks fail", async () => {
  const plain = Buffer.from(JSON.stringify(["Deck", [["word", "definition"]]])).toString("base64url");
  assert.equal((await decodeDeckLink("j1." + plain)).cards[0].front, "word");
  await assert.rejects(encodeDeckLink("Empty", []), /at least one word/);
  await assert.rejects(decodeDeckLink("g1.invalid"), /damaged/);
  await assert.rejects(decodeDeckLink("j1." + "a".repeat(300000)), /too large/);
  await assert.rejects(encodeDeckLink("Large", [{ front: "word", back: "x".repeat(1100000) }]), /too large/);
});
