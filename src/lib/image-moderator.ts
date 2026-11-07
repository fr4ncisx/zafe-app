import "server-only";

import * as tf from "@tensorflow/tfjs";
import * as nsfwjs from "nsfwjs";
import sharp from "sharp";

export type ImageModerationScore = {
  className: string;
  probability: number;
};

export type ImageModerationResult = {
  ok: boolean;
  reason?: "nsfw" | "unavailable";
  predictions?: ImageModerationScore[];
};

let cachedMobileModelPromise: Promise<nsfwjs.NSFWJS> | null = null;
let cachedInceptionModelPromise: Promise<nsfwjs.NSFWJS> | null = null;

function getMobileModel(): Promise<nsfwjs.NSFWJS> {
  if (!cachedMobileModelPromise) {
    cachedMobileModelPromise = nsfwjs.load("MobileNetV2Mid");
  }
  return cachedMobileModelPromise;
}

function getInceptionModel(): Promise<nsfwjs.NSFWJS> {
  if (!cachedInceptionModelPromise) {
    cachedInceptionModelPromise = nsfwjs.load("InceptionV3");
  }
  return cachedInceptionModelPromise;
}

async function classifyWithModel(
  model: nsfwjs.NSFWJS,
  buffer: Uint8Array,
  size: number,
): Promise<{ predictions: ImageModerationScore[]; scores: Record<string, number> }> {
  const { data, info } = await sharp(buffer)
    .resize(size, size, { fit: "cover" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const numChannels = 3;
  const numPixels = info.width * info.height;
  const values = new Int32Array(numPixels * numChannels);

  for (let i = 0; i < values.length; i++) {
    values[i] = data[i];
  }

  const tensor = tf.tensor3d(
    values,
    [info.height, info.width, numChannels],
    "int32",
  );

  const predictions = await model.classify(tensor);
  tensor.dispose();

  const scores: Record<string, number> = {};
  for (const item of predictions) {
    scores[item.className] = item.probability;
  }

  return { predictions, scores };
}

export async function moderateImageBuffer(
  buffer: Uint8Array,
  failClosed = false,
): Promise<ImageModerationResult> {
  try {
    const mobileModel = await getMobileModel();
    const { predictions, scores } = await classifyWithModel(
      mobileModel,
      buffer,
      224,
    );

    const pornScore = scores.Porn ?? 0;
    const hentaiScore = scores.Hentai ?? 0;
    const sexyScore = scores.Sexy ?? 0;
    const neutralScore = scores.Neutral ?? 0;

    if (pornScore > 0.3 || hentaiScore > 0.4 || sexyScore > 0.6) {
      return {
        ok: false,
        reason: "nsfw",
        predictions,
      };
    }

    const needsDeepInspection =
      pornScore > 0.03 ||
      sexyScore > 0.02 ||
      (scores.Drawing !== undefined && scores.Drawing > 0.5 && neutralScore < 0.1);

    if (needsDeepInspection) {
      const inceptionModel = await getInceptionModel();
      const inceptionResult = await classifyWithModel(
        inceptionModel,
        buffer,
        299,
      );

      const incPorn = inceptionResult.scores.Porn ?? 0;
      const incHentai = inceptionResult.scores.Hentai ?? 0;
      const incSexy = inceptionResult.scores.Sexy ?? 0;

      if (incPorn > 0.25 || incHentai > 0.35 || incSexy > 0.45) {
        return {
          ok: false,
          reason: "nsfw",
          predictions: inceptionResult.predictions,
        };
      }

      return {
        ok: true,
        predictions: inceptionResult.predictions,
      };
    }

    return {
      ok: true,
      predictions,
    };
  } catch {
    return failClosed ? { ok: false, reason: "unavailable" } : { ok: true };
  }
}
