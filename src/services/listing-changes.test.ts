import { describe, expect, it } from "vitest";

import {
  describeListingChangeBatch,
  parseCursor,
  type ListingChangeRow,
} from "@/services/notice-cursor";

const firstId = "11111111-1111-4111-8111-111111111111";
const secondId = "22222222-2222-4222-8222-222222222222";

describe("listing change batches", () => {
  it("coalesces lifecycle events and advances to the final event cursor", () => {
    const rows: ListingChangeRow[] = [
      { id: firstId, occurredAt: new Date("2026-10-08T12:00:00Z"), kind: "RESOLVED" },
      { id: secondId, occurredAt: new Date("2026-10-08T12:00:01Z"), kind: "DELETED" },
    ];

    const batch = describeListingChangeBatch(rows);

    expect(batch).toEqual({
      count: 2,
      cursor: "1791460801000." + secondId,
    });
    expect(parseCursor(batch?.cursor)?.id).toBe(secondId);
  });

  it("returns no event for an empty poll", () => {
    expect(describeListingChangeBatch([])).toBeNull();
  });
});
