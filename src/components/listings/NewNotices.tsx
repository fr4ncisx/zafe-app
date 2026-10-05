"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

type NoticeEvent = {
  count: number;
};

type NewNoticesProps = {
  /** Which tab this is, so the count means the same thing the page shows. */
  type: "LOST" | "FOUND";
  /** What to call the tab in the sentence the button builds. */
  tabLabel: string;
};

/**
 * Tells the visitor how many avisos arrived while they were reading.
 *
 * The button refreshes instead of inserting anything. A card appearing at the top
 * of a list moves the card the visitor was reading, and on a phone that shift is
 * enough to lose their place in a paragraph. A count they choose to act on does
 * not move anything.
 *
 * The connection is opened on mount and closed on unmount, including when the
 * component is hidden by a navigation, so leaving a list does not leave a stream
 * running behind it.
 */
export function NewNotices({ type, tabLabel }: NewNoticesProps) {
  const router = useRouter();
  const [count, setCount] = useState(0);
  const sourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    const source = new EventSource(`/api/stream?type=${type}`);

    sourceRef.current = source;

    const onNotice = (event: MessageEvent<string>) => {
      let payload: NoticeEvent;

      try {
        payload = JSON.parse(event.data) as NoticeEvent;
      } catch {
        // A frame we cannot read is a frame we do not count. Counting a guess
        // would put a wrong number in front of somebody.
        return;
      }

      if (typeof payload.count === "number" && payload.count > 0) {
        setCount((current) => current + payload.count);
      }
    };

    source.addEventListener("notice", onNotice as EventListener);

    return () => {
      source.removeEventListener("notice", onNotice as EventListener);
      source.close();
      sourceRef.current = null;
    };
  }, [type]);

  const refresh = useCallback(() => {
    setCount(0);
    router.refresh();
  }, [router]);

  /*
    The container is always in the tree, even when empty. An `aria-live` region
    that is inserted together with its content is announced unreliably: the
    observer may attach after the change it was supposed to report.
  */
  return (
    <div aria-live="polite">
      {count > 0 ? (
        <button
          type="button"
          onClick={refresh}
          className="w-full rounded-card border border-primary/30 bg-durazno/15 px-4 py-3 text-sm font-semibold text-primary transition-colors hover:bg-durazno/25"
        >
          {count === 1
            ? `1 aviso nuevo en ${tabLabel}`
            : `${count} avisos nuevos en ${tabLabel}`}
        </button>
      ) : null}
    </div>
  );
}