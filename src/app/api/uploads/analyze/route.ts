import { checkBlacklistedRequest, ipIdentifier, unauthorized, withRateLimit } from "@/lib/guards";
import { readSession } from "@/lib/auth";
import { readPhotoBody, photoReviewFailure } from "@/app/api/uploads/http";
import { analyzePhoto, PhotoReviewError } from "@/services/photo-review";
import { recordNsfwStrike } from "@/lib/blacklist";
import { getClientIp } from "@/lib/rate-limit";
import { problemResponse } from "@/lib/problem";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const blocked = await checkBlacklistedRequest(request);
  if (blocked) return blocked;
  return withRateLimit(request, "presignUpload", ipIdentifier(request, "presign"), async () => {
    const session = await readSession();
    if (!session) return unauthorized();
    const userBlocked = await checkBlacklistedRequest(request, session.userId);
    if (userBlocked) return userBlocked;
    try {
      const result = await analyzePhoto(await readPhotoBody(request), session.userId, request.signal);
      return Response.json(result, { headers: { "cache-control": "no-store" } });
    } catch (error) {
      if (error instanceof PhotoReviewError && error.reason === "content") {
        const strike = await recordNsfwStrike(`ip:${getClientIp(request.headers)}`);
        await recordNsfwStrike(`user:${session.userId}`);
        return problemResponse({ status: strike.blocked ? 403 : 400, title: "Foto no permitida", detail: strike.blocked ? "Tu acceso quedó suspendido temporalmente por reiterados intentos. Probá de nuevo más tarde." : error.message });
      }
      return photoReviewFailure(error);
    }
  });
}
