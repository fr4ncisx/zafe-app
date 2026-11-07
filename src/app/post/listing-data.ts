import "server-only";
import { cache } from "react";
import { getPublicListing as readPublicListing } from "@/services/listing-queries";

const readForRequest = cache((id: string, includeResolved: boolean) => readPublicListing(id, { includeResolved }));

export function getPublicListing(id: string, options: { includeResolved?: boolean } = {}) {
  return readForRequest(id, options.includeResolved ?? false);
}
