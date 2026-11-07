import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { prepareZXingModule, writeBarcode } from "zxing-wasm/writer";
import { detectSensitiveRegions } from "@/services/photo-redaction";
import { recognizePhoto } from "./photo-recognition";

const recognize = recognizePhoto;

describe("offline photo recognition", () => {
  it("recognizes fictitious document fields using packaged language models", async () => {
    const started = performance.now();
    const svg = '<svg width="1100" height="500"><rect width="100%" height="100%" fill="white"/><g font-family="sans-serif" font-size="42" fill="black"><text x="35" y="80">DOCUMENTO NACIONAL DE IDENTIDAD</text><text x="35" y="160">JUAN PEREZ</text><text x="35" y="240">DNI 12.345.678</text><text x="35" y="320">TRAMITE 00123456789</text><text x="35" y="400">DOMICILIO CALLE FICTICIA 123</text></g></svg>';
    const result = await recognize(await sharp(Buffer.from(svg)).png().toBuffer());
    expect(result.lines.some((line) => /DNI.*\d/.test(line.text))).toBe(true);
    expect(detectSensitiveRegions(result.lines).length).toBeGreaterThanOrEqual(3);
    expect(detectSensitiveRegions(result.lines).some((box) => box.y < 240 && box.y + box.height >= 238)).toBe(true);
    console.info("Fictitious document OCR", { elapsedMs: Math.round(performance.now() - started), processPeakRssMiB: Math.round(process.resourceUsage().maxRSS / 1024) });
  }, 35_000);

  it.each(["clear", "tilted", "blurred"])("finds sensitive fields on a %s fictitious payment card", async (variant) => {
    const started = performance.now();
    const svg = '<svg width="1100" height="500"><rect width="100%" height="100%" fill="white"/><g font-family="sans-serif" font-size="42" fill="black"><text x="35" y="80">TARJETA DE CREDITO</text><text x="35" y="160">JUAN PEREZ</text><text x="35" y="240">4111 1111 1111 1111</text><text x="35" y="320">VENCE 12/29</text><text x="35" y="400">CVV 123</text></g></svg>';
    let pipeline = sharp(Buffer.from(svg));
    if (variant === "tilted") pipeline = pipeline.rotate(4, { background: "white" });
    if (variant === "blurred") pipeline = pipeline.blur(0.7);
    const result = await recognize(await pipeline.png().toBuffer());
    const boxes = detectSensitiveRegions(result.lines);
    expect(boxes.length).toBeGreaterThan(0);
    const missedRows = variant === "clear" ? [240, 320, 400].filter((y) => !boxes.some((box) => box.y < y && box.y + box.height >= y - 3)).length : null;
    const coveredName = variant === "clear" && boxes.some((box) => box.y < 160 && box.y + box.height >= 157);
    if (variant === "clear") { expect(missedRows).toBe(0); expect(coveredName).toBe(false); }
    console.info("Fictitious card OCR", { variant, elapsedMs: Math.round(performance.now() - started), missedRows, coveredName, processPeakRssMiB: Math.round(process.resourceUsage().maxRSS / 1024) });
  }, 35_000);

  it("finds QR and barcode regions without returning their payload", async () => {
    const require = createRequire(import.meta.url);
    await prepareZXingModule({ overrides: { wasmBinary: await readFile(require.resolve("zxing-wasm/writer/zxing_writer.wasm")) }, fireImmediately: true });
    for (const format of ["QRCode", "Code128"] as const) {
      const code = await writeBarcode("FICTIONAL-ONLY-123456", { format, scale: 5 });
      expect(code.image).not.toBeNull();
      const result = await recognize(Buffer.from(await code.image!.arrayBuffer()));
      expect(result.boxes.length).toBeGreaterThan(0);
      expect(Object.keys(result.boxes[0]).sort()).toEqual(["height", "width", "x", "y"]);
    }
  }, 65_000);
});
