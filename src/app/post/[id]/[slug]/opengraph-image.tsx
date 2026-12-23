import { Buffer } from "node:buffer";

import { ImageResponse } from "next/og";

import { cloverDataUri } from "@/components/brand/clover-og";
import { siteName } from "@/lib/site";
import { getPublicListing } from "@/app/post/listing-data";
import { listingIdSchema } from "@/validations/listing";
import { listingPath } from "@/lib/slug";

const MAX_OG_PHOTO_BYTES = 5 * 1024 * 1024;

async function fetchPublicPhoto(
  photoUrl: string | null,
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  if (!photoUrl) return null;
  let parsed: URL;
  try {
    parsed = new URL(photoUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return null;
  }
  try {
    const res = await fetch(parsed.toString(), {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
    if (!contentType.startsWith("image/")) return null;
    const buffer = await res.arrayBuffer();
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_OG_PHOTO_BYTES) return null;
    return { bytes: new Uint8Array(buffer), contentType };
  } catch {
    return null;
  }
}

export const alt = "Aviso en Zafé";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TYPE_LABEL = {
  LOST: "Perdido",
  FOUND: "Encontrado",
} as const;

/**
 * Open Graph image for a single listing: the photo, the title, and where it
 * happened. Satori only lays out text and simple shapes, so the photo is a
 * plain image element rather than the optimized one.
 */
export default async function OpengraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsedId = listingIdSchema.safeParse(id);

  const listing = parsedId.success
    ? await getPublicListing(parsedId.data, { includeResolved: true })
    : null;

  if (!listing) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#f9fbf9",
            color: "#1b281d",
            fontSize: 48,
            fontFamily: "sans-serif",
          }}
        >
          Aviso no encontrado
        </div>
      ),
      size,
    );
  }

  const photo = await fetchPublicPhoto(listing.photoUrl);
  const photoSource = photo
    ? `data:${photo.contentType};base64,${Buffer.from(photo.bytes).toString("base64")}`
    : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundColor: "#f9fbf9",
          color: "#1b281d",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            width: 520,
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#e1eae2",
          }}
        >
          {photoSource ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoSource}
              alt=""
              width={520}
              height={630}
              style={{ objectFit: "cover" }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#15803d",
                fontSize: 36,
                fontWeight: 600,
              }}
            >
              Foto no disponible
            </div>
          )}
        </div>

        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 64px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- satori's only
                element for a picture, with the bytes inline. */}
            <img src={cloverDataUri()} width={56} height={56} alt="" />
            <div style={{ display: "flex", fontSize: 28, color: "#15803d", fontWeight: 700 }}>
              {siteName}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ display: "flex", gap: 12 }}>
              <div
                style={{
                  display: "flex",
                  padding: "8px 20px",
                  borderRadius: 999,
                  backgroundColor:
                    listing.type === "LOST" ? "#fef3f2" : "#edf7ef",
                  color: listing.type === "LOST" ? "#b42318" : "#15803d",
                  fontSize: 24,
                  fontWeight: 600,
                }}
              >
                {TYPE_LABEL[listing.type]}
              </div>
              <div
                style={{
                  display: "flex",
                  padding: "8px 20px",
                  borderRadius: 999,
                  backgroundColor: "#e1eae2",
                  color: "#1b281d",
                  fontSize: 24,
                }}
              >
                ${
                  listing.category ? listing.category.label : "Santa Fe"
                }
              </div>
              {listing.status === "RESOLVED" ? (
                <div
                  style={{
                    display: "flex",
                    padding: "8px 20px",
                    borderRadius: 999,
                    backgroundColor: "#15803d",
                    color: "#ffffff",
                    fontSize: 24,
                    fontWeight: 600,
                  }}
                >
                  Resuelto
                </div>
              ) : null}
            </div>

            <div
              style={{
                display: "flex",
                fontSize: 54,
                fontWeight: 700,
                lineHeight: 1.15,
              }}
            >
              {listing.title.length > 64
                ? `${listing.title.slice(0, 64)}…`
                : listing.title}
            </div>

            <div style={{ display: "flex", fontSize: 28, color: "#4a5e4e" }}>
              {listing.locationLabel}
            </div>
          </div>

          <div style={{ display: "flex", fontSize: 22, color: "#15803d" }}>
            {siteUrlFor(listing.id, listing.title)}
          </div>
        </div>
      </div>
    ),
    size,
  );
}

function siteUrlFor(id: string, title: string): string {
  return new URL(listingPath(id, title), process.env.NEXT_PUBLIC_SITE_URL).toString();
}
