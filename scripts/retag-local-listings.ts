import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import {
  buildListingRetagPlan,
  hasListingRetagChanges,
  isLocalListingDatabaseUrl,
  parseListingRetagMode,
} from "@/lib/listing-retag";
import { invalidateLocalListingCache } from "./local-listing-cache";

const databaseUrl = process.env.DATABASE_URL ?? "";
const tokenSecret = Buffer.from(process.env.TOKEN_SECRET ?? "", "base64");
const mode = parseListingRetagMode(process.argv.slice(2));
const applyChanges = mode === "apply";

function assertLocalDatabase(): void {
  if (!isLocalListingDatabaseUrl(databaseUrl)) {
    throw new Error(
      "Listing retagging is restricted to the local Supabase postgres database on port 54322.",
    );
  }
}

function capitalize(term: string): string {
  return term.charAt(0).toUpperCase() + term.slice(1);
}

assertLocalDatabase();

if (applyChanges && tokenSecret.byteLength !== 32) {
  throw new Error("TOKEN_SECRET must decode to 32 bytes before applying changes.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

async function main(): Promise<void> {
  const listings = await prisma.listing.findMany({
    orderBy: { id: "asc" },
    select: {
      id: true,
      title: true,
      description: true,
      locationLabel: true,
      tags: true,
      searchText: true,
      updatedAt: true,
      category: { select: { id: true, slug: true } },
    },
  });

  const plans = listings.map(buildListingRetagPlan);
  const changed = plans.filter(hasListingRetagChanges);
  const categoryChanges = plans.filter(({ categoryChanged }) => categoryChanged).length;
  const tagChanges = plans.filter(({ tagsChanged }) => tagsChanged).length;
  const searchTextChanges = plans.filter(({ searchTextChanged }) => searchTextChanged).length;

  console.log(
    `${applyChanges ? "Apply" : "Dry run"}: ${listings.length} local listings inspected; ` +
      `${categoryChanges} categories, ${tagChanges} tag sets, and ` +
      `${searchTextChanges} search texts ${applyChanges ? "will change" : "would change"}.`,
  );

  if (!applyChanges) {
    console.log("Run bun run db:retag:listings -- --apply to write these derived fields.");
    return;
  }

  if (changed.length === 0) {
    console.log("No listing changes are needed.");
    return;
  }

  await prisma.$transaction(
    async (tx) => {
      const categoryIds = new Map<string, string>();
      const categorySlugs = [
        ...new Set(
          changed
            .map(({ categorySlug }) => categorySlug)
            .filter((slug): slug is string => slug !== null),
        ),
      ];

      for (const slug of categorySlugs) {
        const category = await tx.category.upsert({
          where: { slug },
          create: { slug, label: capitalize(slug) },
          update: {},
          select: { id: true },
        });
        categoryIds.set(slug, category.id);
      }

      for (const change of changed) {
        const categoryId = change.categorySlug
          ? categoryIds.get(change.categorySlug)
          : undefined;

        if (change.categorySlug && !categoryId) {
          throw new Error(`Category ${change.categorySlug} was not created.`);
        }

        await tx.listing.update({
          where: { id: change.id },
          data: {
            category: categoryId ? { connect: { id: categoryId } } : { disconnect: true },
            tags: change.tags,
            searchText: change.searchText,
            updatedAt: change.updatedAt,
          },
          select: { id: true },
        });
      }

      await tx.listingChange.createMany({
        data: [
          { listingType: "LOST", kind: "RESET" },
          { listingType: "FOUND", kind: "RESET" },
        ],
      });
    },
    { maxWait: 10_000, timeout: 120_000 },
  );

  console.log(`Updated ${changed.length} local listings.`);
  await invalidateLocalListingCache(tokenSecret);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
