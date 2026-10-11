import { createHmac } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";

const CACHE_TOKEN_PURPOSE = "zafe:local-listing-cache-invalidation:v1";
const LOCAL_REVALIDATION_URL = "http://127.0.0.1:3000/api/dev/listings-cache";

export async function invalidateLocalListingCache(
  tokenSecret: Uint8Array,
): Promise<boolean> {
  const token = createHmac("sha256", tokenSecret)
    .update(CACHE_TOKEN_PURPOSE)
    .digest("base64url");

  try {
    const response = await fetch(LOCAL_REVALIDATION_URL, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(3_000),
    });

    if (response.ok) {
      console.log("Local listing cache invalidated.");
      return true;
    }
  } catch {
    // A stopped dev server has no active request cache to refresh.
  }

  console.warn(
    "The local app did not invalidate its listing cache. Restart the dev server before checking the changed data.",
  );
  return false;
}

export async function publishLocalListingReset(prisma: PrismaClient): Promise<void> {
  await prisma.listingChange.createMany({
    data: [
      { listingType: "LOST", kind: "RESET" },
      { listingType: "FOUND", kind: "RESET" },
    ],
  });
}
