import { existsSync, readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { moderateImageBuffer } from "./image-moderator";

describe("moderateImageBuffer", () => {
  it("approves clean legitimate item photos", async () => {
    const cleanBuffer = await sharp({
      create: {
        width: 300,
        height: 300,
        channels: 3,
        background: { r: 50, g: 100, b: 200 },
      },
    })
      .jpeg()
      .toBuffer();

    const result = await moderateImageBuffer(new Uint8Array(cleanBuffer));
    expect(result.ok).toBe(true);
    expect(result.reason).toBeUndefined();
  });

  it("blocks reported explicit clips when available", async () => {
    const clip1 =
      "C:/Users/fr4ncisx/AppData/Local/Packages/MicrosoftWindows.Client.Core_cw5n1h2txyewy/TempState/ScreenClip/{2AEE097E-774C-457A-90D3-4359CC5B0AF9}.png";
    const clip2 =
      "C:/Users/fr4ncisx/AppData/Local/Packages/MicrosoftWindows.Client.Core_cw5n1h2txyewy/TempState/ScreenClip/{5C86E7D8-DF08-4820-9C04-A5B8FA48AF8B}.png";
    const clip3 =
      "C:/Users/fr4ncisx/AppData/Local/Packages/MicrosoftWindows.Client.Core_cw5n1h2txyewy/TempState/ScreenClip/{97A5A690-A73F-4851-8635-0EDA6DFE9350}.png";

    if (existsSync(clip1)) {
      const bytes = new Uint8Array(readFileSync(clip1));
      const res1 = await moderateImageBuffer(bytes);
      expect(res1.ok).toBe(false);
      expect(res1.reason).toBe("nsfw");
    }

    if (existsSync(clip2)) {
      const bytes = new Uint8Array(readFileSync(clip2));
      const res2 = await moderateImageBuffer(bytes);
      expect(res2.ok).toBe(false);
      expect(res2.reason).toBe("nsfw");
    }

    if (existsSync(clip3)) {
      const raw = readFileSync(clip3);
      const card = await sharp(raw)
        .extract({ left: 35, top: 20, width: 190, height: 260 })
        .toBuffer();
      const res3 = await moderateImageBuffer(new Uint8Array(card));
      expect(res3.ok).toBe(false);
      expect(res3.reason).toBe("nsfw");
    }
  }, 35000);
});
