"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { subscribeToListingChanges } from "@/components/listings/listing-change-listener";

type ListingChangeListenerProps = {
  type?: "LOST" | "FOUND";
};

/** Refreshes the server-rendered feed when its listing data changes. */
export function ListingChangeListener({ type }: ListingChangeListenerProps) {
  const router = useRouter();
  const routerRef = useRef(router);

  useEffect(() => {
    routerRef.current = router;
  }, [router]);

  useEffect(() => {
    const source = new EventSource(type ? `/api/stream?type=${type}` : "/api/stream");
    const unsubscribe = subscribeToListingChanges(source, () => routerRef.current.refresh());

    return () => {
      unsubscribe();
      source.close();
    };
  }, [type]);

  return null;
}
