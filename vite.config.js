import { defineConfig } from "vite";
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { decodeDeckLink } from "./src/deck-link.js";
import { normalizePublishedSlug, publishedDeckPayload } from "./src/published-decks.js";
import { calendarReminderPath, dailyReminderCalendar } from "./src/reminders.js";

function generateServiceWorker() {
  return {
    name: "still-service-worker",
    apply: "build",
    writeBundle(options, bundle) {
      const appAssets = Object.values(bundle)
        .filter(file => file.type === "chunk" && file.isEntry || file.type === "asset" && /\.(?:css|woff2|svg|webp)$/.test(file.fileName))
        .map(file => `./${file.fileName}`);
      const speechAssets = Object.keys(bundle)
        .filter(name => /^assets\/(?:speech-worker-.*\.js|ort-wasm-.*\.(?:wasm|mjs))$/.test(name))
        .map(name => `./${name}`);
      const template = readFileSync(new URL("./public/sw.js", import.meta.url), "utf8");
      const hash = createHash("sha256").update(template);
      for (const [fileName, file] of Object.entries(bundle).sort(([a], [b]) => a.localeCompare(b))) {
        hash.update(fileName);
        if (fileName.endsWith(".html")) hash.update(file.source);
      }
      for (const name of ["manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png"]) {
        hash.update(readFileSync(new URL(`./public/${name}`, import.meta.url)));
      }
      const archiveDir = new URL("./public/archives/", import.meta.url);
      for (const name of readdirSync(archiveDir).filter(name => /^speaking-club-audio-.*\.bin$/.test(name)).sort()) {
        hash.update(name);
        hash.update(readFileSync(new URL(name, archiveDir)));
      }
      const buildId = hash.digest("hex").slice(0, 16);
      const worker = template.replace("__STILL_BUILD_ID__", buildId)
        .replace("/*__STILL_APP_ASSETS__*/", appAssets.map(asset => `  "${asset}",`).join("\n"))
        .replace("/*__STILL_SPEECH_ASSETS__*/", speechAssets.map(asset => `  "${asset}",`).join("\n"));
      writeFileSync(new URL("./dist/sw.js", import.meta.url), worker);
    }
  };
}

function generatePublishedDeckPages() {
  const escape = value => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  return {
    name: "still-published-deck-pages",
    apply: "build",
    async writeBundle(options) {
      const source = new URL("./public/decks/", import.meta.url);
      for (const filename of readdirSync(source).filter(name => name.endsWith(".txt")).sort()) {
        const slug = normalizePublishedSlug(filename.slice(0, -4));
        if (!slug) throw new Error(`Invalid Still deck filename: ${filename}`);
        const deck = await decodeDeckLink(publishedDeckPayload(readFileSync(new URL(filename, source), "utf8")));
        const target = `../../#d=${slug}`, title = escape(deck.name), folder = resolve(options.dir, "d", slug);
        const description = `Practice ${deck.cards.length} vocabulary ${deck.cards.length === 1 ? "card" : "cards"} in Still.`;
        mkdirSync(folder, { recursive: true });
        writeFileSync(resolve(folder, "index.html"), `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · Still</title>
  <meta name="description" content="${description}">
  <meta property="og:title" content="${title} · Still">
  <meta property="og:description" content="${description}">
  <meta http-equiv="refresh" content="0;url=${target}">
</head>
<body><a href="${target}">Open ${title} in Still</a></body>
</html>
`);
      }
    }
  };
}

function generateReminderCalendars() {
  return {
    name: "still-reminder-calendars",
    apply: "build",
    writeBundle(options) {
      mkdirSync(resolve(options.dir, "reminders"), { recursive: true });
      for (let minute = 0; minute < 24 * 60; minute++) {
        const time = [Math.floor(minute / 60), minute % 60].map(value => String(value).padStart(2, "0")).join(":");
        writeFileSync(resolve(options.dir, calendarReminderPath(time)), dailyReminderCalendar(time));
      }
    }
  };
}

export default defineConfig({
  base: "./",
  plugins: [generateServiceWorker(), generatePublishedDeckPages(), generateReminderCalendars()],
  build: {
    rollupOptions: {
      output: {
        entryFileNames: "assets/still-app-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]"
      }
    }
  },
  server: {
    host: "0.0.0.0"
  }
});
