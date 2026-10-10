import { checkBlacklistedRequest, ipIdentifier, withRateLimit } from "@/lib/guards";
import { badRequest, fieldErrors } from "@/lib/problem";
import { buildPhotoKey, presignPhotoUpload } from "@/lib/storage";
import { presignUploadSchema } from "@/validations/listing";

export async function POST(request: Request) {
  const blacklisted = await checkBlacklistedRequest(request);
  if (blacklisted) {
    return blacklisted;
  }

  return withRateLimit(request, "presignUpload", ipIdentifier(request, "presign"), async () => {
    const body = await request.json().catch(() => null);

    const parsed = presignUploadSchema.safeParse(body);

    if (!parsed.success) {
      return badRequest(
        "La foto tiene que ser JPG, PNG, WebP o AVIF de hasta 5 MB.",
        fieldErrors(parsed.error.issues),
      );
    }

    const key = buildPhotoKey(parsed.data.contentType);

    const { url, expiresIn } = await presignPhotoUpload({
      key,
      contentType: parsed.data.contentType,
    });

    return Response.json(
      { key, url, expiresIn, contentType: parsed.data.contentType },
      { status: 201 },
    );
  });
}
