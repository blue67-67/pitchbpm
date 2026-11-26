import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    target: "es2022",
    // Multi-page: landing + legal pages all get built and hashed.
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        privacy: resolve(__dirname, "privacy.html"),
        terms: resolve(__dirname, "terms.html"),
      },
    },
  },
  worker: {
    // The analysis worker + WASM load as separate lazy chunks so the landing
    // page paints fast (Lighthouse mobile >= 90).
    format: "es",
  },
});
