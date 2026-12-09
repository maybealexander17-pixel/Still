import { defineConfig } from "vite";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

function generateServiceWorker() {
  return {
    name: "still-service-worker",
    apply: "build",
    writeBundle(options, bundle) {
      const appAssets = Object.values(bundle)
        .filter(file => file.type === "chunk" && file.isEntry || file.type === "asset" && /\.(?:css|woff2|svg)$/.test(file.fileName))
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

export default defineConfig({
  base: "./",
  plugins: [generateServiceWorker()],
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
