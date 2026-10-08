"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type NoticeEvent = {
  count: number;
};

type NewNoticesProps = {
  type: "LOST" | "FOUND";
  tabLabel: string;
};

export function NewNotices({ type, tabLabel }: NewNoticesProps) {
  const router = useRouter();
  const [count, setCount] = useState(0);

  useEffect(() => {
    const source = new EventSource(`/api/stream?type=${type}`);

    const onNotice = (event: MessageEvent<string>) => {
      let payload: NoticeEvent;

      try {
        payload = JSON.parse(event.data) as NoticeEvent;
      } catch {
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
    };
  }, [type]);

  const refresh = useCallback(() => {
    setCount(0);
    router.refresh();
  }, [router]);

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