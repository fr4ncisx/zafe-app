import { describe, expect, it } from "vitest";

import { listingSearchText } from "@/lib/search";
import {
  buildListingRetagPlan,
  hasListingRetagChanges,
  isLocalListingDatabaseUrl,
  parseListingRetagMode,
} from "@/lib/listing-retag";

describe("buildListingRetagPlan", () => {
  it("previews only inferred fields and preserves the listing timestamp", () => {
    const updatedAt = new Date("2026-10-10T12:00:00.000Z");
    const listing = {
      id: "listing-1",
      title: "Mochila azul en Parque Federal",
      description: "La vi por Bulevar Gálvez y tenía un termo.",
      locationLabel: "Parque Federal • Bulevar Gálvez",
      tags: ["federal", "bulevar"],
      searchText: "outdated search terms",
      updatedAt,
      category: { slug: "federal" },
      status: "RESOLVED",
      contactCiphertext: "must not be copied into the plan",
    };

    const plan = buildListingRetagPlan(listing);

    expect(plan).toMatchObject({
      id: "listing-1",
      categorySlug: "mochila",
      tags: ["azul", "termo"],
      updatedAt,
      categoryChanged: true,
      tagsChanged: true,
      searchTextChanged: true,
    });
    expect(plan).not.toHaveProperty("status");
    expect(plan).not.toHaveProperty("contactCiphertext");
    expect(hasListingRetagChanges(plan)).toBe(true);
  });

  it("does not flag a listing whose derived fields already match", () => {
    const listing = {
      id: "listing-2",
      title: "Mochila azul",
      description: "Tiene un termo.",
      locationLabel: "Plaza España",
      tags: ["azul", "termo"],
      searchText: listingSearchText({
        title: "Mochila azul",
        description: "Tiene un termo.",
        locationLabel: "Plaza España",
        tags: ["azul", "termo"],
      }),
      updatedAt: new Date("2026-10-10T12:00:00.000Z"),
      category: { slug: "mochila" },
    };

    expect(hasListingRetagChanges(buildListingRetagPlan(listing))).toBe(false);
  });
});

describe("parseListingRetagMode", () => {
  it("defaults to a read-only preview and requires an explicit apply flag", () => {
    expect(parseListingRetagMode([])).toBe("preview");
    expect(parseListingRetagMode(["--apply"])).toBe("apply");
    expect(() => parseListingRetagMode(["--force"])).toThrow("Unsupported arguments");
  });
});

describe("isLocalListingDatabaseUrl", () => {
  it("allows only the local Supabase postgres database", () => {
    expect(isLocalListingDatabaseUrl("postgresql://localhost:54322/postgres")).toBe(true);
    expect(isLocalListingDatabaseUrl("postgresql://db.example.test:5432/postgres")).toBe(false);
    expect(isLocalListingDatabaseUrl("http://localhost:54322/postgres")).toBe(false);
    expect(isLocalListingDatabaseUrl("not-a-url")).toBe(false);
  });
});
