// essentia.js ships no type declarations for its individual dist entry points.
// We only ever touch these through the typed EssentiaLike wrapper, so loose
// module declarations are enough.
declare module "essentia.js/dist/essentia-wasm.es.js" {
  export const EssentiaWASM: unknown;
}
declare module "essentia.js/dist/essentia.js-core.es.js" {
  const Essentia: new (wasm: unknown, isDebug?: boolean) => unknown;
  export default Essentia;
}
declare module "essentia.js" {
  export const EssentiaWASM: unknown;
  export const Essentia: new (wasm: unknown, isDebug?: boolean) => unknown;
}
declare module "node-web-audio-api";
