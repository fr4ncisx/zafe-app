import "server-only";
import { cache } from "react";
import { fetchPublicListing } from "@/lib/api-client";

const readForRequest = cache((id: string, includeResolved: boolean) =>
  fetchPublicListing(id, includeResolved),
);

export function getPublicListing(id: string, options: { includeResolved?: boolean } = {}) {
  return readForRequest(id, options.includeResolved ?? false);
}
