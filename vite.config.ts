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
        guideKey: resolve(__dirname, "how-to-find-the-key-of-a-beat.html"),
        guideAutotune: resolve(__dirname, "how-to-set-auto-tune-to-a-beat.html"),
        guideBpm: resolve(__dirname, "how-to-find-the-bpm-of-a-beat.html"),
        guideCamelot: resolve(__dirname, "how-to-use-the-camelot-wheel.html"),
        requests: resolve(__dirname, "requests.html"),
        library: resolve(__dirname, "library.html"),
      },
    },
  },
  worker: {
    // The analysis worker + WASM load as separate lazy chunks so the landing
    // page paints fast (Lighthouse mobile >= 90).
    format: "es",
  },
});
