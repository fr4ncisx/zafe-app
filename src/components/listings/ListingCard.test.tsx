import { describe, expect, it } from "vitest";

import { relativeTime } from "./ListingCard";

const NOW = new Date("2026-10-04T12:00:00.000Z");

describe("relativeTime", () => {
  it("formats minutes, hours and days in spanish", () => {
    expect(relativeTime("2026-10-04T11:30:00.000Z", NOW)).toBe("hace 30 minutos");
    expect(relativeTime("2026-10-04T09:00:00.000Z", NOW)).toBe("hace 3 horas");
    expect(relativeTime("2026-10-01T12:00:00.000Z", NOW)).toBe("hace 3 días");
  });

  it("accepts a Date as well as an ISO string", () => {
    expect(relativeTime(new Date("2026-10-04T11:30:00.000Z"), NOW)).toBe(
      relativeTime("2026-10-04T11:30:00.000Z", NOW),
    );
  });

  it("never returns a negative or invalid value", () => {
    expect(relativeTime("2026-10-04T12:00:01.000Z", NOW)).toBe(
      "recién publicado",
    );
    expect(relativeTime("2026-10-04T11:59:59.000Z", NOW)).toBe(
      "recién publicado",
    );
  });

  it("survives an unparsable value instead of throwing", () => {
    // A cached payload must never be able to crash the page.
    expect(relativeTime("no-es-una-fecha", NOW)).toBe("recién publicado");
  });

  it("handles years", () => {
    const result = relativeTime("2024-10-04T12:00:00.000Z", NOW);

    expect(result).toContain("año");
  });
});
