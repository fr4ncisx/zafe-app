import { z } from "zod";
import { checkBlacklistedRequest, ipIdentifier, unauthorized, withRateLimit } from "@/lib/guards";
import { readSession } from "@/lib/auth";
import { readPhotoBody, photoReviewFailure } from "@/app/api/uploads/http";
import { badRequest } from "@/lib/problem";
import { finalizePhoto } from "@/services/photo-review";
import { finalizePhotoSchema } from "@/validations/photo-review";
import { MAX_PHOTO_BYTES } from "@/lib/image";

export const runtime = "nodejs";
const schema = finalizePhotoSchema.extend({ image: z.string().min(1).max(Math.ceil(MAX_PHOTO_BYTES / 3) * 4).regex(/^[A-Za-z0-9+/]+={0,2}$/) });

export async function POST(request: Request) {
  const blocked = await checkBlacklistedRequest(request);
  if (blocked) return blocked;
  return withRateLimit(request, "presignUpload", ipIdentifier(request, "presign"), async () => {
    const session = await readSession();
    if (!session) return unauthorized();
    const userBlocked = await checkBlacklistedRequest(request, session.userId);
    if (userBlocked) return userBlocked;
    try {
      const body = await readPhotoBody(request, 7 * 1024 * 1024);
      const parsed = schema.safeParse(JSON.parse(Buffer.from(body).toString()));
      if (!parsed.success) return badRequest("Revisá la foto y los bloques antes de continuar.");
      const { image, receipt, boxes } = parsed.data;
      return Response.json(await finalizePhoto(Buffer.from(image, "base64"), receipt, boxes, session.userId), { status: 201, headers: { "cache-control": "no-store" } });
    } catch (error) { return photoReviewFailure(error); }
  });
}
