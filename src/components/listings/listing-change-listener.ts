export function subscribeToListingChanges(
  source: EventTarget,
  refresh: () => void,
): () => void {
  const recentEventIds = new Set<string>();
  const listener: EventListener = (event) => {
    const eventId = (event as MessageEvent).lastEventId;

    if (eventId && recentEventIds.has(eventId)) {
      return;
    }

    if (eventId) {
      recentEventIds.add(eventId);
      if (recentEventIds.size > 128) {
        const oldestEventId = recentEventIds.values().next().value;
        if (oldestEventId) recentEventIds.delete(oldestEventId);
      }
    }

    refresh();
  };
  source.addEventListener("listing-change", listener);

  return () => source.removeEventListener("listing-change", listener);
}
