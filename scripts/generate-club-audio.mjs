import { createCipheriv, randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { AutoModel, AutoTokenizer } from "@huggingface/transformers";
import { KokoroTTS } from "kokoro-js";
import { clubAudioShard } from "../src/club-audio.js";
import { parseClubArchive } from "../src/club-archive.js";

const [, , archive, requestedLocale] = process.argv;
const voices = new Map([["en-US", "af_heart"], ["en-GB", "bf_emma"]]);
const token = process.env.STILL_CLUB_TOKEN || "";
if (!archive || !/^[\w-]{43}$/.test(token) || (requestedLocale && !voices.has(requestedLocale))) {
  throw new Error("Provide an archive path, optionally en-US or en-GB, and set STILL_CLUB_TOKEN to the existing club link token.");
}
const words = [...new Set(parseClubArchive(await readFile(archive, "utf8"))
  .flatMap(deck => deck.cards.map(card => card.front)))];
const convert = promisify(execFile);
const modelId = "onnx-community/Kokoro-82M-v1.0-ONNX";
const [model, tokenizer] = await Promise.all([
  AutoModel.from_pretrained(modelId, { dtype: "q8", session_options: { intraOpNumThreads: 1, interOpNumThreads: 1 } }),
  AutoTokenizer.from_pretrained(modelId)
]);
const engine = new KokoroTTS(model, tokenizer);
const temp = await mkdtemp(join(tmpdir(), "still-club-audio-"));
const output = new URL("../public/archives/", import.meta.url);
await mkdir(output, { recursive: true });
try {
  for (const [locale, voice] of voices) {
    if (requestedLocale && locale !== requestedLocale) continue;
    const clips = Object.create(null);
    const queue = words.entries();
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (const [index, word] of queue) {
        const path = join(temp, index + ".m4a");
        const source = join(temp, index + ".wav");
        const spoken = word.replace(/\bsth\b/gi, "something").replace(/\bsb\b/gi, "somebody");
        const audio = await engine.generate(spoken, { voice });
        await writeFile(source, Buffer.from(await audio.toBlob().arrayBuffer()));
        await convert("afconvert", ["-f", "m4af", "-d", "aac@24000", "-c", "1", "-b", "24000", source, path], { timeout: 15000 });
        await rm(source);
        clips[word] = (await readFile(path)).toString("base64");
        await rm(path);
        if ((index + 1) % 100 === 0) console.log(locale + ": rendered clip " + (index + 1));
      }
    }));
    const shards = Map.groupBy(Object.entries(clips), ([word]) => clubAudioShard(word));
    let bytes = 0;
    for (const [shard, entries] of shards) {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", Buffer.from(token, "base64url"), iv);
      const encrypted = Buffer.concat([iv, cipher.update(JSON.stringify(Object.fromEntries(entries))), cipher.final(), cipher.getAuthTag()]);
      await writeFile(new URL("speaking-club-audio-" + locale + "-" + shard + ".bin", output), encrypted);
      bytes += encrypted.length;
    }
    console.log(locale + ": " + words.length + " clips, " + bytes + " bytes");
  }
} finally {
  await rm(temp, { recursive: true, force: true });
}
