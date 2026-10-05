import { ImageResponse } from "next/og";

import { peachDataUri } from "@/components/brand/peach-og";
import { siteName } from "@/lib/site";
import { getPublicListing } from "@/services/listing-queries";
import { listingIdSchema } from "@/validations/listing";
import { listingPath } from "@/lib/slug";

export const alt = "Aviso en ojete app";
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
            backgroundColor: "#fff9f5",
            color: "#2b2118",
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

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundColor: "#fff9f5",
          color: "#2b2118",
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
            backgroundColor: "#f0e4db",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={listing.photoUrl}
            alt=""
            width={520}
            height={630}
            style={{ objectFit: "cover" }}
          />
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
            <img src={peachDataUri()} width={56} height={56} alt="" />
            <div style={{ display: "flex", fontSize: 28, color: "#6b5646" }}>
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
                    listing.type === "LOST" ? "#f6e3d8" : "#e2efe4",
                  color: listing.type === "LOST" ? "#c2410c" : "#256029",
                  fontSize: 24,
                }}
              >
                {TYPE_LABEL[listing.type]}
              </div>
              <div
                style={{
                  display: "flex",
                  padding: "8px 20px",
                  borderRadius: 999,
                  backgroundColor: "#f0e4db",
                  color: "#6b5646",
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
                    backgroundColor: "#256029",
                    color: "#ffffff",
                    fontSize: 24,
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

            <div style={{ display: "flex", fontSize: 28, color: "#6b5646" }}>
              {listing.locationLabel}
            </div>
          </div>

          <div style={{ display: "flex", fontSize: 22, color: "#8a7666" }}>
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
