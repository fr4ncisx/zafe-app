import "dotenv/config";

import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

import { invalidateLocalListingCache } from "./local-listing-cache";

const databaseUrl = process.env.DATABASE_URL ?? "";
const tokenSecret = Buffer.from(process.env.TOKEN_SECRET ?? "", "base64");

function assertLocalDatabase(): void {
  try {
    const url = new URL(databaseUrl);

    if (
      !["127.0.0.1", "localhost"].includes(url.hostname) ||
      url.port !== "54322" ||
      url.pathname !== "/postgres"
    ) {
      throw new Error();
    }
  } catch {
    throw new Error(
      "Listing cleanup is restricted to the local Supabase postgres database on port 54322.",
    );
  }
}

assertLocalDatabase();

if (tokenSecret.byteLength !== 32) {
  throw new Error("TOKEN_SECRET must decode to 32 bytes.");
}

const confirmation = createInterface({ input: stdin, output: stdout });
const answer = await confirmation.question(
  "This permanently deletes every local listing. Type DELETE to continue: ",
);
confirmation.close();

if (answer !== "DELETE") {
  console.log("Listing cleanup cancelled.");
  process.exit(0);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

try {
  const count = await prisma.$transaction(async (tx) => {
    const deleted = await tx.listing.deleteMany({});
    await tx.listingChange.createMany({
      data: [
        { listingType: "LOST", kind: "RESET" },
        { listingType: "FOUND", kind: "RESET" },
      ],
    });
    return deleted.count;
  });
  console.log(`Deleted ${count} listings from local Supabase.`);
  await invalidateLocalListingCache(tokenSecret);
} finally {
  await prisma.$disconnect();
}
