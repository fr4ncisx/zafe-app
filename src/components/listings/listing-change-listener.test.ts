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

  it("refreshes for each unique lifecycle change and ignores duplicate event ids", () => {
    const source = new EventTarget();
    const refresh = vi.fn();
    const unsubscribe = subscribeToListingChanges(source, refresh);
    const dispatchChange = (lastEventId: string) => {
      source.dispatchEvent(
        new MessageEvent("listing-change", { data: "{}", lastEventId }),
      );
    };

    dispatchChange("created-1");
    dispatchChange("resolved-2");
    dispatchChange("deleted-3");
    dispatchChange("expired-4");
    dispatchChange("resolved-2");
    source.dispatchEvent(new MessageEvent("message", { data: "ping", lastEventId: "other" }));

    expect(refresh).toHaveBeenCalledTimes(4);

    unsubscribe();
    dispatchChange("created-5");
    expect(refresh).toHaveBeenCalledTimes(4);
  });
});
