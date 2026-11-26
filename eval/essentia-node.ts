// Construct an Essentia instance in Node via the CommonJS/UMD build. The ES
// build relies on browser globals; the UMD build (what the package's own
// index.js uses) works cleanly under Node.
import { createRequire } from "node:module";
import type { EssentiaLike } from "../src/audio/essentia";

const require = createRequire(import.meta.url);

export function createEssentiaNode(): EssentiaLike {
  const mod = require("essentia.js");
  const Essentia = mod.Essentia;
  const wasm = mod.EssentiaWASM?.EssentiaWASM ?? mod.EssentiaWASM;
  return new Essentia(wasm) as EssentiaLike;
}
