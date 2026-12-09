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

test("Published links retain their source, advance only on changes, and reject tampering", async () => {
  const { publishDeckLink } = await import("../src/deck-link.js");
  const { gunzipSync } = await import("node:zlib");
  const deck = { name: "Published words" };
  const cards = [{ id: "card-1", front: "word", back: "definition" }];
  const first = await publishDeckLink(deck, cards);
  const same = await publishDeckLink({ ...deck, publication: first.publication }, cards);
  assert.deepEqual(same.publication, first.publication);
  const next = await publishDeckLink({ ...deck, publication: first.publication }, [{ ...cards[0], back: "updated" }]);
  assert.equal(next.publication.key, first.publication.key);
  assert.ok(next.publication.revision > first.publication.revision);
  const result = await decodeDeckLink(next.payload);
  assert.equal(result.cards[0].id, cards[0].id);
  assert.equal(result.cards[0].back, "updated");
  const bytes = Buffer.from(next.payload.slice(3), "base64url");
  const body = JSON.parse((next.payload.startsWith("g") ? gunzipSync(bytes) : bytes).toString());
  body[1][0][2] = "altered definition";
  await assert.rejects(decodeDeckLink("j2." + Buffer.from(JSON.stringify(body)).toString("base64url")), /damaged/);
});

test("An update changes publisher fields and keeps local edits and moved cards", async () => {
  const { deckBinding, planDeckUpdate } = await import("../src/deck-link.js");
  const original = [
    { id: "source-1", front: "first", back: "some meaning" },
    { id: "source-2", front: "second", back: "a meaning" },
    { id: "source-3", front: "third", back: "old meaning" },
    { id: "source-4", front: "moved", back: "a meaning" }
  ];
  const deck = { subscription: { bindings: original.map((card, index) => deckBinding(card, "local-" + (index + 1))) } };
  const local = [
    { ...original[0], id: "local-1", context: "my example", collocations: "", srs: { repetitions: 7 } },
    { ...original[1], id: "local-2", context: "", collocations: "" },
    { ...original[2], id: "local-3", context: "", collocations: "", back: "my definition" }
  ];
  const shared = { cards: [
    { ...original[0], back: "new meaning", context: "publisher example", collocations: "" },
    { ...original[3], context: "", collocations: "" },
    { id: "source-5", front: "new", back: "new meaning", context: "", collocations: "" }
  ] };
  const plan = planDeckUpdate(deck, local, shared);
  assert.deepEqual([...plan.removed], ["local-2"]);
  assert.deepEqual([...plan.matched], [["local-1", { back: "new meaning" }]]);
  assert.deepEqual(plan.added.map(card => card.id), ["source-5"]);
  assert.deepEqual(plan.bindings.map(binding => binding[1]), ["local-1", "local-4"]);
});

test("Published links sign the source URL and maintain alternative answers across updates", async () => {
  const { deckBinding, deckSharingMetadata, planDeckUpdate, publishDeckLink } = await import("../src/deck-link.js");
  const { gunzipSync } = await import("node:zlib");
  const deck = { name: "Published words", sourceUrl: "https://example.com/article" };
  const card = { id: "card-1", front: "make headway", back: "Make progress.", alternatives: "make progress" };
  const first = await publishDeckLink(deck, [card]);
  assert.match(first.payload, /^[gj]3\./);
  const shared = await decodeDeckLink(first.payload);
  assert.equal(shared.sourceUrl, deck.sourceUrl);
  assert.equal(shared.cards[0].alternatives, card.alternatives);

  const local = { ...shared.cards[0], id: "local-1" };
  const subscription = deckSharingMetadata({ subscription: {
    ...shared.source, name: deck.name, sourceUrl: shared.sourceUrl, bindings: [deckBinding(shared.cards[0], local.id)]
  } }).subscription;
  assert.equal(subscription.sourceUrl, deck.sourceUrl);

  const revised = await publishDeckLink({ ...deck, publication: first.publication }, [{ ...card, alternatives: "gain ground" }]);
  assert.equal(revised.publication.key, first.publication.key);
  assert.ok(revised.publication.revision > first.publication.revision);
  const update = await decodeDeckLink(revised.payload);
  assert.deepEqual(planDeckUpdate({ subscription }, [local], update).matched.get(local.id), { alternatives: "gain ground" });
  assert.equal(planDeckUpdate({ subscription }, [{ ...local, alternatives: "personal answer" }], update).matched.size, 0);

  const bytes = Buffer.from(revised.payload.slice(3), "base64url");
  const body = JSON.parse((revised.payload.startsWith("g") ? gunzipSync(bytes) : bytes).toString());
  body[3] = "https://example.com/other";
  await assert.rejects(decodeDeckLink("j3." + Buffer.from(JSON.stringify(body)).toString("base64url")), /damaged/);
});
