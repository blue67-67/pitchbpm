/// <reference lib="webworker" />
import { createEssentiaBrowser, type EssentiaLike } from "./essentia";
import { analyze } from "./analyze";
import type { WorkerRequest, WorkerResponse } from "./types";

let essentiaPromise: Promise<EssentiaLike> | null = null;

function getEssentia(): Promise<EssentiaLike> {
  if (!essentiaPromise) essentiaPromise = createEssentiaBrowser();
  return essentiaPromise;
}

function post(msg: WorkerResponse, transfer?: Transferable[]) {
  (self as unknown as Worker).postMessage(msg, transfer ?? []);
}

self.onmessage = async (ev: MessageEvent<WorkerRequest>) => {
  const req = ev.data;
  if (req.type !== "analyze") return;
  try {
    post({ type: "progress", progress: 0.02, stage: "Loading analyzer" });
    const essentia = await getEssentia();
    const result = analyze(essentia, req.samples, req.sampleRate, {
      onProgress: (progress, stage) => post({ type: "progress", progress, stage }),
    });
    post({ type: "result", result });
  } catch (err) {
    post({
      type: "error",
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
