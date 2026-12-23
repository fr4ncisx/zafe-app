export type PublicListing = {
  id: string;
  type: "LOST" | "FOUND";
  status: "ACTIVE" | "RESOLVED";
  title: string;
  description: string;
  locationLabel: string;
  locationKind: "POINT" | "AREA" | "ROUTE";
  lat: number;
  lng: number;
  radiusM: number | null;
  photoUrl: string | null;
  createdAt: string;
  resolvedAt: string | null;
  revealCount: number;
  viewCount: number;
  shareCount: number;
  tags: string[];
  category: { slug: string; label: string } | null;
};

export type ListingPage = {
  items: PublicListing[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
  nextCursor?: string | null;
};

export type ListingGeometry = {
  kind: "POINT" | "AREA" | "ROUTE";
  lat: number;
  lng: number;
  radiusM: number | null;
};

export type AdjacentListing = {
  id: string;
  title: string;
  href: string;
};

export type AdjacentListings = {
  previous: AdjacentListing | null;
  next: AdjacentListing | null;
};

export type TagCount = {
  tag: string;
  count: number;
};

export type CategoryCount = {
  slug: string;
  label: string;
  count: number;
};

export type ListingCounts = {
  lost: number;
  found: number;
};

export type OwnerContactInfo = {
  contact: string;
  contactKind: "WHATSAPP" | "INSTAGRAM" | "EMAIL" | null;
};

export type HomeListingsPayload = {
  page: ListingPage;
  counts: ListingCounts;
  tags: TagCount[];
  categories: CategoryCount[];
  recovered: number;
  featured: PublicListing[];
};

export type PostDetailPayload = {
  listing: PublicListing;
  geometry: ListingGeometry | null;
  adjacent: AdjacentListings;
  isOwner: boolean;
  ownerContact: OwnerContactInfo | null;
};
