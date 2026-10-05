import { ImageResponse } from "next/og";

import { peachDataUri } from "@/components/brand/peach-og";
import { siteName } from "@/lib/site";

export const alt = `${siteName}: perdidos y encontrados en Santa Fe`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Open Graph image for the home page. Generated at build time.
 */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "80px",
          backgroundColor: "#fff9f5",
          color: "#2b2118",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: 760 }}>
          <div
            style={{
              display: "flex",
              alignSelf: "flex-start",
              padding: "10px 24px",
              borderRadius: 999,
              backgroundColor: "#f0e4db",
              fontSize: 26,
              color: "#5a4636",
            }}
          >
            Santa Fe, Argentina
          </div>
          <div style={{ display: "flex", fontSize: 72, fontWeight: 700, lineHeight: 1.05 }}>
            Perdidos y encontrados, sin registro
          </div>
          <div style={{ display: "flex", fontSize: 32, color: "#6b5646" }}>
            Publicá un aviso en menos de 30 segundos. Tu contacto queda cifrado.
          </div>
        </div>

        {/*
          The mark is a raster, so it comes in as an image with the bytes inline.
          Satori cannot fetch a url at build time, and an image reference is the
          only element it accepts for a picture.
        */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={peachDataUri()} width={280} height={280} alt="" />
      </div>
    ),
    size,
  );
}