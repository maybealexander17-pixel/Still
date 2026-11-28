import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    rollupOptions: {
      output: {
        entryFileNames: "assets/still-app.js"
      }
    }
  },
  server: {
    host: "0.0.0.0"
  }
});
