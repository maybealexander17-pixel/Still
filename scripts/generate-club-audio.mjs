import { createCipheriv, randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { KokoroTTS } from "kokoro-js";
import { parseClubArchive } from "../src/club-archive.js";

const [, , archive] = process.argv;
const token = process.env.STILL_CLUB_TOKEN || "";
if (!archive || !/^[\w-]{43}$/.test(token)) {
  throw new Error("Provide an archive path and set STILL_CLUB_TOKEN to the existing club link token.");
}
const words = [...new Set(parseClubArchive(await readFile(archive, "utf8"))
  .flatMap(deck => deck.cards.map(card => card.front)))];
const convert = promisify(execFile);
const engine = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8" });
const temp = await mkdtemp(join(tmpdir(), "still-club-audio-"));
const output = new URL("../public/archives/", import.meta.url);
await mkdir(output, { recursive: true });
try {
  for (const [locale, voice] of [["en-US", "af_heart"], ["en-GB", "bf_emma"]]) {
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
      }
    }));
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", Buffer.from(token, "base64url"), iv);
    const encrypted = Buffer.concat([iv, cipher.update(JSON.stringify(clips)), cipher.final(), cipher.getAuthTag()]);
    await writeFile(new URL("speaking-club-audio-" + locale + ".bin", output), encrypted);
    console.log(locale + ": " + words.length + " clips, " + encrypted.length + " bytes");
  }
} finally {
  await rm(temp, { recursive: true, force: true });
}
