import { listingSearchText } from "@/lib/search";
import { readListing } from "@/lib/tagger";

export type ListingRetagSource = {
  id: string;
  title: string;
  description: string;
  locationLabel: string;
  tags: readonly string[];
  searchText: string;
  updatedAt: Date;
  category: { slug: string } | null;
};

export type ListingRetagPlan = {
  id: string;
  categorySlug: string | null;
  tags: string[];
  searchText: string;
  updatedAt: Date;
  categoryChanged: boolean;
  tagsChanged: boolean;
  searchTextChanged: boolean;
};

export type ListingRetagMode = "preview" | "apply";

export function isLocalListingDatabaseUrl(databaseUrl: string): boolean {
  try {
    const url = new URL(databaseUrl);

    return (
      ["postgres:", "postgresql:"].includes(url.protocol) &&
      ["127.0.0.1", "localhost"].includes(url.hostname) &&
      url.port === "54322" &&
      url.pathname === "/postgres"
    );
  } catch {
    return false;
  }
}

function sameTags(left: readonly string[], right: readonly string[]): boolean {
  return (
    left.length === right.length &&
    left.every((tag, index) => tag === right[index])
  );
}

export function buildListingRetagPlan(
  listing: ListingRetagSource,
): ListingRetagPlan {
  const inferred = readListing({
    title: listing.title,
    description: listing.description,
    locationLabel: listing.locationLabel,
  });
  const searchText = listingSearchText({
    title: listing.title,
    description: listing.description,
    locationLabel: listing.locationLabel,
    tags: inferred.tags,
  });

  return {
    id: listing.id,
    categorySlug: inferred.category,
    tags: inferred.tags,
    searchText,
    updatedAt: listing.updatedAt,
    categoryChanged: listing.category?.slug !== inferred.category,
    tagsChanged: !sameTags(listing.tags, inferred.tags),
    searchTextChanged: listing.searchText !== searchText,
  };
}

export function hasListingRetagChanges(plan: ListingRetagPlan): boolean {
  return plan.categoryChanged || plan.tagsChanged || plan.searchTextChanged;
}

export function parseListingRetagMode(args: readonly string[]): ListingRetagMode {
  const unsupportedArguments = args.filter((argument) => argument !== "--apply");

  if (unsupportedArguments.length > 0) {
    throw new Error(
      `Unsupported arguments: ${unsupportedArguments.join(", ")}. Use --apply to write changes.`,
    );
  }

  return args.includes("--apply") ? "apply" : "preview";
}
