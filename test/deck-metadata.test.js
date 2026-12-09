import assert from "node:assert/strict";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { DECK_ICONS, deckMetadata, mergePublishedDeckMetadata, normalizeDeckIcon } from "../src/deck-metadata.js";
import { deckSharingMetadata, decodeDeckLink, publishDeckLink } from "../src/deck-link.js";
import { exportBackup, exportDeck, importBackup, importDeck } from "../src/transfer.js";

const timestamp = "2026-01-15T10:00:00.000Z";
const prompts = [{ text: "When did you have to take the long view?\nExplain your choices.", words: "take the long view\nplay it safe" }];
const deck = { id: "deck-1", name: "Expressions", createdAt: timestamp, updatedAt: timestamp, icon: "quill", speakingPrompts: prompts };
const cards = [{ id: "card-1", front: "take the long view", back: "Think about the future." }];

test("Deck metadata validates icons and normalizes optional words on usable prompts", () => {
  assert.equal(Object.keys(DECK_ICONS).length, 30);
  assert.equal(normalizeDeckIcon("toString"), "");
  assert.equal(normalizeDeckIcon("../../secret"), "");
  assert.deepEqual(deckMetadata({
    icon: "quill",
    speakingPrompts: [null, { text: " " }, { text: "  " + prompts[0].text, words: prompts[0].words.replace("\n","\r\n") + "\nplay it safe" }]
  }), { icon: "quill", speakingPrompts: prompts });
});

test("Signed version 4 links carry icons and speaking prompts, and reject tampering", async () => {
  const first = await publishDeckLink(deck, cards);
  assert.match(first.payload, /^[gj]4\./);
  const shared = await decodeDeckLink(first.payload);
  assert.deepEqual(deckMetadata(shared), deckMetadata(deck));
  const subscription = deckSharingMetadata({ subscription: { ...shared.source, name: deck.name, bindings: [], ...deckMetadata(shared) } }).subscription;
  assert.deepEqual(deckMetadata(subscription), deckMetadata(deck));
  const bytes = Buffer.from(first.payload.slice(3), "base64url");
  const body = JSON.parse((first.payload.startsWith("g") ? gunzipSync(bytes) : bytes).toString());
  body[4].speakingPrompts[0].text = "Changed prompt.";
  await assert.rejects(decodeDeckLink("j4." + Buffer.from(JSON.stringify(body)).toString("base64url")), /damaged/);

  const next = await publishDeckLink({ name: deck.name, publication: first.publication }, cards);
  assert.match(next.payload, /^[gj]2\./);
  const revised = await decodeDeckLink(next.payload);
  assert.ok(revised.source.revision > shared.source.revision);
  assert.deepEqual(mergePublishedDeckMetadata({ ...deck, subscription }, revised), {});
});

test("Shared updates take publisher changes and keep local overrides or removals", () => {
  const subscription = deckMetadata(deck);
  const shared = { icon: "sprig", speakingPrompts: [{ text: "A new prompt.", words: "" }] };
  assert.deepEqual(mergePublishedDeckMetadata({ ...deck, subscription }, shared), shared);
  assert.deepEqual(mergePublishedDeckMetadata({ icon: "teacup", subscription }, shared), { icon: "teacup" });
  assert.deepEqual(mergePublishedDeckMetadata({ ...deck, icon: undefined, subscription }, shared),
    { speakingPrompts: shared.speakingPrompts });
});

for (const format of ["txt", "tsv"]) {
  test(`${format.toUpperCase()} preserves deck icons and multiline speaking prompts`, () => {
    assert.deepEqual(importDeck(exportDeck(deck, [], [], format)).decks, [deck]);
    const backup = { decks: [deck], cards: [], reviews: [], preferences: {} };
    assert.deepEqual(importBackup(exportBackup(backup, format)).decks, [deck]);
  });
}
