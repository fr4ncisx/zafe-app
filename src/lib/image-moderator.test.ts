import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Prediction = { className: string; probability: number };

const mocks = vi.hoisted(() => ({
  load: vi.fn<(name: string) => Promise<{ classify: () => Promise<Prediction[]> }>>(),
  mobilePredictions: [] as Prediction[],
  inceptionPredictions: [] as Prediction[],
  disposeTensor: vi.fn(),
}));

vi.mock("@tensorflow/tfjs", () => ({
  tensor3d: () => ({ dispose: mocks.disposeTensor }),
}));

vi.mock("nsfwjs", () => ({
  load: mocks.load,
}));

async function loadModerator() {
  vi.resetModules();
  return import("./image-moderator");
}

async function imageBuffer(): Promise<Uint8Array> {
  const buffer = await sharp({
    create: {
      width: 30,
      height: 30,
      channels: 3,
      background: { r: 50, g: 100, b: 200 },
    },
  })
    .jpeg()
    .toBuffer();

  return new Uint8Array(buffer);
}

describe("moderateImageBuffer", () => {
  it("blocks technical failures when the review pipeline requires a successful check", async () => {
    const { moderateImageBuffer } = await loadModerator();
    expect(await moderateImageBuffer(new Uint8Array([1, 2, 3]), true)).toEqual({ ok: false, reason: "unavailable" });
  });
  beforeEach(() => {
    mocks.load.mockReset().mockImplementation(async (name) => ({
      classify: async () =>
        name === "MobileNetV2Mid"
          ? mocks.mobilePredictions
          : mocks.inceptionPredictions,
    }));
    mocks.mobilePredictions = [];
    mocks.inceptionPredictions = [];
    mocks.disposeTensor.mockClear();
  });

  it("approves a clean photo from the model's neutral prediction", async () => {
    mocks.mobilePredictions = [{ className: "Neutral", probability: 0.95 }];
    const { moderateImageBuffer } = await loadModerator();

    const result = await moderateImageBuffer(await imageBuffer());

    expect(result).toEqual({
      ok: true,
      predictions: mocks.mobilePredictions,
    });
    expect(mocks.load).toHaveBeenCalledExactlyOnceWith("MobileNetV2Mid");
    expect(mocks.disposeTensor).toHaveBeenCalledOnce();
  });

  it("blocks a photo over the mobile model threshold", async () => {
    mocks.mobilePredictions = [{ className: "Porn", probability: 0.31 }];
    const { moderateImageBuffer } = await loadModerator();

    const result = await moderateImageBuffer(await imageBuffer());

    expect(result).toEqual({
      ok: false,
      reason: "nsfw",
      predictions: mocks.mobilePredictions,
    });
    expect(mocks.load).toHaveBeenCalledExactlyOnceWith("MobileNetV2Mid");
  });

  it("uses the deep model for a borderline mobile prediction", async () => {
    mocks.mobilePredictions = [{ className: "Porn", probability: 0.04 }];
    mocks.inceptionPredictions = [{ className: "Hentai", probability: 0.36 }];
    const { moderateImageBuffer } = await loadModerator();

    const result = await moderateImageBuffer(await imageBuffer());

    expect(result).toEqual({
      ok: false,
      reason: "nsfw",
      predictions: mocks.inceptionPredictions,
    });
    expect(mocks.load).toHaveBeenNthCalledWith(1, "MobileNetV2Mid");
    expect(mocks.load).toHaveBeenNthCalledWith(2, "InceptionV3");
  });
});
