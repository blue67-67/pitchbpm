import { defineConfig } from "vite";

export default defineConfig({
  build: {
    target: "es2022",
    // Keep the analysis worker + WASM as separate lazy chunks so the
    // landing page paints fast (Lighthouse mobile >= 90).
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
  worker: {
    format: "es",
  },
});
