import { ImageResponse } from "next/og";

import { cloverDataUri } from "@/components/brand/clover-og";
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
          backgroundColor: "#f9fbf9",
          color: "#1b281d",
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
              backgroundColor: "#e1eae2",
              fontSize: 26,
              color: "#15803d",
            }}
          >
            Santa Fe, Argentina
          </div>
          <div style={{ display: "flex", fontSize: 72, fontWeight: 700, lineHeight: 1.05 }}>
            Perdidos y encontrados, sin registro
          </div>
          <div style={{ display: "flex", fontSize: 32, color: "#2d4a32" }}>
            Publicá un aviso en menos de 30 segundos. Tu contacto queda cifrado.
          </div>
        </div>

        {/*
          The mark is a raster, so it comes in as an image with the bytes inline.
          Satori cannot fetch a url at build time, and an image reference is the
          only element it accepts for a picture.
        */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={cloverDataUri()} width={280} height={280} alt="" />
      </div>
    ),
    size,
  );
}