import { describe, expect, it, vi } from "vitest";

import { subscribeToListingChanges } from "@/components/listings/listing-change-listener";

describe("listing change listener", () => {
  it("refreshes once for a lifecycle event and ignores heartbeat comments", () => {
    const source = new EventTarget();
    const refresh = vi.fn();
    const unsubscribe = subscribeToListingChanges(source, refresh);

    source.dispatchEvent(new MessageEvent("listing-change", { data: "{}" }));
    source.dispatchEvent(new MessageEvent("message", { data: "ping" }));
    source.dispatchEvent(new Event("heartbeat"));

    expect(refresh).toHaveBeenCalledTimes(1);

    unsubscribe();
    source.dispatchEvent(new MessageEvent("listing-change", { data: "{}" }));
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
