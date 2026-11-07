import { parentPort, workerData } from "node:worker_threads";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createWorker } from "tesseract.js";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";

async function recognize() {
  const langPath = workerData.modelPath;
  const worker = await createWorker("spa+eng", 1, { langPath, cacheMethod: "none", errorHandler: () => {} });
  try {
    const image = Buffer.from(workerData.bytes);
    const result = await worker.recognize(image, {}, { blocks: true, text: false });
    const lines = (result.data.blocks || []).flatMap((block) => block.paragraphs.flatMap((paragraph) => paragraph.lines.map((line) => ({
      text: line.text,
      box: { x: line.bbox.x0, y: line.bbox.y0, width: line.bbox.x1 - line.bbox.x0, height: line.bbox.y1 - line.bbox.y0 },
      words: line.words.map((word) => ({ text: word.text, box: { x: word.bbox.x0, y: word.bbox.y0, width: word.bbox.x1 - word.bbox.x0, height: word.bbox.y1 - word.bbox.y0 } })),
    }))));
    await prepareZXingModule({ overrides: { wasmBinary: readFileSync(path.join(process.cwd(), "node_modules/zxing-wasm/dist/reader/zxing_reader.wasm")) }, fireImmediately: true });
    const codes = await readBarcodes(image, { tryHarder: true, returnErrors: true, maxNumberOfSymbols: 32 });
    const boxes = codes.map(({ position }) => {
      const points = Object.values(position);
      const x = Math.min(...points.map((point) => point.x));
      const y = Math.min(...points.map((point) => point.y));
      return { x, y, width: Math.max(...points.map((point) => point.x)) - x, height: Math.max(...points.map((point) => point.y)) - y };
    });
    parentPort.postMessage({ lines, boxes });
  } finally {
    await worker.terminate();
  }
}

recognize().catch(() => { parentPort.postMessage({ error: true }); });
