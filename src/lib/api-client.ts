import "server-only";

import { cookies } from "next/headers";

import { formatDisplayName, type UserSummary } from "@/lib/user";
import type {
  HomeListingsPayload,
  ListingPage,
  PostDetailPayload,
  PublicListing,
} from "@/types/listing";

const DEFAULT_API_TIMEOUT_MS = 10_000;
const TRANSIENT_API_STATUSES = new Set([502, 503, 504]);

export class ApiUnavailableError extends Error {
  readonly status: number;

  constructor(path: string, status: number) {
    super(`API request to ${path} failed with HTTP ${status}`);
    this.name = "ApiUnavailableError";
    this.status = status;
  }
}

export function getApiInternalUrl(): string {
  return (process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4000").trim().replace(/\/+$/, "");
}

async function forwardCookieHeader(): Promise<string> {
  const jar = await cookies();
  return jar
    .getAll()
    .map((entry) => `${entry.name}=${entry.value}`)
    .join("; ");
}

export async function apiServerFetch<T>(
  path: string,
  init?: RequestInit & { timeoutMs?: number; allowNotFound?: boolean },
): Promise<T | null> {
  const baseUrl = getApiInternalUrl();
  const cookieHeader = await forwardCookieHeader();
  const headers = new Headers(init?.headers);
  if (cookieHeader) {
    headers.set("cookie", cookieHeader);
  }

  const method = (init?.method ?? "GET").toUpperCase();
  const maxAttempts = method === "GET" || method === "HEAD" ? 2 : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}${path}`, {
        ...init,
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(init?.timeoutMs ?? DEFAULT_API_TIMEOUT_MS),
      });

      if (response.status === 404 && init?.allowNotFound) {
        return null;
      }

      if (TRANSIENT_API_STATUSES.has(response.status) && attempt + 1 < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 200));
        continue;
      }

      if (!response.ok) {
        throw new ApiUnavailableError(path, response.status);
      }

      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof ApiUnavailableError) {
        throw error;
      }
      if (attempt + 1 < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 200));
        continue;
      }
      throw new ApiUnavailableError(path, 503);
    }
  }

  throw new ApiUnavailableError(path, 503);
}

export async function fetchSessionUser(): Promise<{
  id: string;
  email: string;
  name: string | null;
  role: "USER" | "MODERATOR" | "ADMIN";
} | null> {
  try {
    const data = await apiServerFetch<{
      user: {
        id: string;
        email: string;
        name: string | null;
        role: "USER" | "MODERATOR" | "ADMIN";
      } | null;
    }>("/api/auth/me");
    return data?.user ?? null;
  } catch {
    return null;
  }
}

export async function fetchUserSummary(): Promise<UserSummary | null> {
  const user = await fetchSessionUser();
  if (!user) return null;
  return { displayName: formatDisplayName(user.name, user.email), email: user.email };
}

export async function fetchHomePayload(params: URLSearchParams): Promise<HomeListingsPayload> {
  const qs = params.toString();
  const data = await apiServerFetch<HomeListingsPayload>(`/api/listings/home${qs ? `?${qs}` : ""}`);
  if (!data) {
    return {
      page: { items: [], total: 0, page: 1, limit: 24, totalPages: 1, hasNext: false, hasPrevious: false },
      counts: { lost: 0, found: 0 },
      tags: [],
      categories: [],
      recovered: 0,
      featured: [],
    };
  }
  return data;
}

export async function fetchListingsPage(params: URLSearchParams): Promise<ListingPage> {
  const qs = params.toString();
  const data = await apiServerFetch<ListingPage>(`/api/listings${qs ? `?${qs}` : ""}`);
  return (
    data ?? {
      items: [],
      total: 0,
      page: 1,
      limit: 50,
      totalPages: 1,
      hasNext: false,
      hasPrevious: false,
    }
  );
}

export async function fetchPublicListing(
  id: string,
  includeResolved = false,
): Promise<PublicListing | null> {
  const qs = includeResolved ? "?includeResolved=1" : "";
  return apiServerFetch<PublicListing>(`/api/posts/${encodeURIComponent(id)}${qs}`, {
    allowNotFound: true,
  });
}

export async function fetchPostDetail(id: string): Promise<PostDetailPayload | null> {
  return apiServerFetch<PostDetailPayload>(`/api/posts/${encodeURIComponent(id)}/detail`, {
    allowNotFound: true,
  });
}

export async function fetchMyListings(): Promise<PublicListing[]> {
  const data = await apiServerFetch<{ items: PublicListing[] }>("/api/listings/mine");
  return data?.items ?? [];
}

export async function fetchSitemapListings(): Promise<
  { id: string; title: string; updatedAt: string }[]
> {
  const data = await apiServerFetch<{ items: { id: string; title: string; updatedAt: string }[] }>(
    "/api/listings/sitemap",
  );
  return data?.items ?? [];
}

export async function fetchPendingPhotoReviews(): Promise<{ id: string; createdAt: string }[] | null> {
  return apiServerFetch<{ items: { id: string; createdAt: string }[] }>("/api/moderation/photos", {
    allowNotFound: true,
  }).then((res) => res?.items ?? null);
}
