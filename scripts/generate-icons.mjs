import { mkdir, readFile } from "node:fs/promises";
import sharp from "sharp";

const source = await readFile(new URL("../public/icons/icon.svg", import.meta.url));
const output = new URL("../public/icons/", import.meta.url);
await mkdir(output, { recursive: true });

for (const [name, size] of [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["icon-maskable-512.png", 512],
  ["apple-touch-icon.png", 180]
]) {
  await sharp(source, { density: 300 }).resize(size, size).png().toFile(new URL(name, output).pathname);
}

console.log("Generated 192 px, 512 px, maskable, and Apple touch icons.");
