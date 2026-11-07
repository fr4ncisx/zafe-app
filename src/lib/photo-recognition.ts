import "server-only";
import { Worker } from "node:worker_threads";
import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import type { RedactionBox, RecognizedLine } from "@/validations/photo-review";

export async function recognizePhoto(bytes: Uint8Array, signal?: AbortSignal): Promise<{ lines: RecognizedLine[]; boxes: RedactionBox[] }> {
  const modelPath = await mkdtemp(path.join(tmpdir(), "zafe-ocr-models-"));
  const require = createRequire(import.meta.url);
  try {
    const models = {
      spa: require("@tesseract.js-data/spa") as { langPath: string },
      eng: require("@tesseract.js-data/eng") as { langPath: string },
    };
    for (const code of ["spa", "eng"] as const) {
      const model = models[code];
      await copyFile(path.join(model.langPath, `${code}.traineddata.gz`), path.join(modelPath, `${code}.traineddata.gz`));
    }
    if (signal?.aborted) throw new Error("Photo recognition canceled");
    return await new Promise((resolve, reject) => {
      const worker = new Worker(path.join(process.cwd(), "src/lib/photo-recognition-worker.mjs"), { workerData: { bytes, modelPath }, stdout: true, stderr: true });
      worker.stdout?.resume();
      worker.stderr?.resume();
      let settled = false;
      const finish = async (error: boolean, result?: { lines: RecognizedLine[]; boxes: RedactionBox[] }) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener("abort", cancel);
        await worker.terminate();
        if (error || !result) reject(new Error("Photo recognition unavailable"));
        else resolve(result);
      };
      const timer = setTimeout(() => { void finish(true); }, 30_000);
      const cancel = () => { void finish(true); };
      signal?.addEventListener("abort", cancel, { once: true });
      worker.once("message", (result) => { void finish(Boolean(result.error), result); });
      worker.once("error", () => { void finish(true); });
      worker.once("exit", () => { void finish(true); });
    });
  } finally { await rm(modelPath, { recursive: true, force: true }); }
}
