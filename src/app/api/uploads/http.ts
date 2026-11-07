import { MAX_PHOTO_BYTES } from "@/lib/image";
import { PhotoReviewError } from "@/services/photo-review";
import { problemResponse } from "@/lib/problem";

export async function readPhotoBody(request: Request, maxBytes = MAX_PHOTO_BYTES): Promise<Uint8Array> {
  if (Number(request.headers.get("content-length")) > maxBytes) throw new PhotoReviewError(413, "La foto supera el tamaño permitido.");
  const reader = request.body?.getReader();
  if (!reader) throw new PhotoReviewError(400, "Elegí una foto.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); throw new PhotoReviewError(413, "La foto supera el tamaño permitido."); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks);
}

export function photoReviewFailure(error: unknown): Response {
  const known = error instanceof PhotoReviewError;
  const response = problemResponse({ status: known ? error.status : error instanceof SyntaxError ? 400 : 503, title: "No pudimos revisar la foto", detail: known ? error.message : "Probá de nuevo o elegí otra foto." });
  response.headers.set("cache-control", "no-store");
  return response;
}
