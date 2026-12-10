import assert from "node:assert/strict";
import test from "node:test";
import { deckSharingMetadata, decodeDeckLink, publishDeckLink } from "../src/deck-link.js";
import { normalizePublishedSlug, publishedDeckPayload, publishedDeckSlugFromUrl, suggestPublishedSlug } from "../src/published-decks.js";
import { exportBackup, importBackup } from "../src/transfer.js";

const base = new URL("https://example.test/Still/");

test("Short deck paths and fragments must belong to this Still site", () => {
  assert.equal(suggestPublishedSlug("Café & Culture!"), "cafe-culture");
  assert.equal(normalizePublishedSlug("a".repeat(65)), "");
  for (const address of ["d/cafe/", "d/cafe", "#d=cafe"]) {
    assert.equal(publishedDeckSlugFromUrl(new URL(address, base), base), "cafe");
  }
  for (const address of ["d/%2e%2e/cafe/", "d/cafe/other", "d/bad--name", "/Other/d/cafe/", "https://other.test/Still/d/cafe/"]) {
    assert.equal(publishedDeckSlugFromUrl(new URL(address, base), base), "");
  }
});

test("Published files preserve the signed revision and exclude progress and private keys", async () => {
  const deck = { name: "Café", icon: "teacup", speakingPrompts: [{ text: "Describe your favorite café.", words: "" }] };
  const cards = [{ id: "card-1", front: "blend", back: "A mixture.", dueAt: "PRIVATE", srs: { repetitions: 7 } }];
  const first = await publishDeckLink(deck, cards);
  const payload = publishedDeckPayload(first.payload + "\n");
  const shared = await decodeDeckLink(payload);
  assert.equal(shared.source.key, first.publication.key);
  assert.deepEqual(shared.speakingPrompts, deck.speakingPrompts);
  assert.equal(shared.cards[0].srs, undefined);
  assert.equal(shared.cards[0].dueAt, undefined);
  assert.equal(shared.source.privateKey, undefined);
  assert.throws(() => publishedDeckPayload("j1.aaaa"), /damaged/);

  const saved = { ...deck, id: "deck-1", publication: { ...first.publication, shortSlug: "cafe" } };
  const restored = importBackup(exportBackup({ decks: [saved], cards: [], reviews: [] }, "txt")).decks[0];
  assert.equal(deckSharingMetadata(restored).publication.shortSlug, "cafe");
  const updated = await publishDeckLink(restored, [{ ...cards[0], back: "A new definition." }]);
  assert.equal(updated.publication.shortSlug, "cafe");
  assert.equal(updated.publication.key, first.publication.key);
  assert.ok(updated.publication.revision > first.publication.revision);
});
