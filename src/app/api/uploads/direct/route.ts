import { PutObjectCommand } from "@aws-sdk/client-s3";

import { env } from "@/lib/env";
import { checkBlacklistedRequest, ipIdentifier, withRateLimit } from "@/lib/guards";
import {
  isAllowedImageType,
  MAX_PHOTO_BYTES,
  type AllowedImageType,
} from "@/lib/image";
import { moderateImageBuffer } from "@/lib/image-moderator";
import { badRequest, problemResponse } from "@/lib/problem";
import { storageClient } from "@/lib/storage";
import { recordNsfwStrike } from "@/lib/blacklist";
import { getClientIp } from "@/lib/rate-limit";

const KEY_REGEX =
  /^\d{4}\/\d{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|avif)$/;

export async function POST(request: Request) {
  const blacklisted = await checkBlacklistedRequest(request);
  if (blacklisted) {
    return blacklisted;
  }

  return withRateLimit(
    request,
    "presignUpload",
    ipIdentifier(request, "presign"),
    async () => {
      const contentType = request.headers.get("content-type") ?? "";
      const key = request.headers.get("x-upload-key") ?? "";

      if (!isAllowedImageType(contentType)) {
        return badRequest("El tipo de foto no está permitido.");
      }

      if (!KEY_REGEX.test(key)) {
        return badRequest("La clave de subida no es válida.");
      }

      const buffer = Buffer.from(await request.arrayBuffer());

      if (buffer.length === 0) {
        return badRequest("El archivo está vacío.");
      }

      if (buffer.length > MAX_PHOTO_BYTES) {
        return badRequest("La foto supera el máximo de 5 MB.");
      }

      const moderation = await moderateImageBuffer(buffer);
      if (!moderation.ok) {
        const ip = getClientIp(request.headers);
        const strikeResult = await recordNsfwStrike(`ip:${ip}`);

        if (strikeResult.blocked) {
          return problemResponse({
            status: 403,
            title: "Acceso suspendido temporalmente",
            detail:
              "Tu acceso a la plataforma fue suspendido temporalmente por 6 horas debido a reiterados intentos de subir contenido no permitido.",
          });
        }

        return problemResponse({
          status: 400,
          title: "Foto inválida",
          detail: "La foto contiene contenido explícito o inapropiado no permitido.",
          errors: {
            photoKey: [
              "La foto contiene contenido explícito o inapropiado no permitido.",
            ],
            nsfw: [
              `Infracción ${strikeResult.strikes} de 3 registradas.`,
            ],
          },
        });
      }

      try {
        await storageClient.send(
          new PutObjectCommand({
            Bucket: env.OBJECT_STORAGE_BUCKET,
            Key: key,
            Body: buffer,
            ContentType: contentType as AllowedImageType,
            CacheControl: "public, max-age=31536000, immutable",
          }),
        );

        return Response.json({ ok: true, key }, { status: 201 });
      } catch {
        return badRequest("No se pudo almacenar la foto.");
      }
    },
  );
}
