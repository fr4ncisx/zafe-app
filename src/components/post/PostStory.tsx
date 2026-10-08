"use client";

import {
  X,
  MapPin,
  MessageCircle,
  Info,
  ChevronLeft,
  ChevronRight,
  Eye,
  Share2,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { CloverLogo } from "@/components/brand/CloverLogo";
import { ListingPlaceholder } from "@/components/listings/ListingPlaceholder";
import { LazyReadOnlyMap } from "@/components/map/LazyReadOnlyMap";
import { ContactReveal } from "@/components/post/ContactReveal";
import { ShareButton } from "@/components/post/ShareButton";
import { relativeTime } from "@/components/listings/ListingCard";
import { createQuinticRamp } from "@/lib/quintic-mask";
import { runSpringMorph } from "@/lib/spring";
import type {
  AdjacentListing,
  ListingGeometry,
  PublicListing,
} from "@/services/listing-queries";

type Modal = "map" | "contact" | "details" | null;

type PostStoryProps = {
  listing: PublicListing;
  geometry: ListingGeometry | null;
  resolved: boolean;
  url: string;
  previous: AdjacentListing | null;
  next: AdjacentListing | null;
};

type PhotoBox = {
  width: number;
  height: number;
  fadeVertical: boolean;
  fadeHorizontal: boolean;
};

type ImageDimensions = {
  width: number;
  height: number;
};

export function PostStory({
  listing,
  geometry,
  resolved,
  url,
  previous,
  next,
}: PostStoryProps) {
  const router = useRouter();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [modal, setModal] = useState<Modal>(null);
  const [originRect, setOriginRect] = useState<DOMRect | null>(null);
  const [views, setViews] = useState(listing.viewCount ?? 0);
  const [shares, setShares] = useState(listing.shareCount ?? 0);
  const [photoBox, setPhotoBox] = useState<PhotoBox | null>(null);
  const [naturalDimensions, setNaturalDimensions] = useState<ImageDimensions | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const articleRef = useRef<HTMLElement>(null);

  function handleClose(event: React.MouseEvent) {
    event.preventDefault();
    router.push(listing.type === "FOUND" ? "/?type=FOUND" : "/");
  }

  const verticalMask = createQuinticRamp("to bottom", 25);
  const horizontalMask = createQuinticRamp("to right", 25);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previousBg = document.body.style.backgroundColor;
    document.body.style.overflow = "hidden";
    document.body.style.backgroundColor = "#0c0907";

    return () => {
      document.body.style.overflow = previousOverflow;
      document.body.style.backgroundColor = previousBg;
    };
  }, []);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setModal(null);
      }
    }

    window.addEventListener("keydown", closeOnEscape);

    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  useEffect(() => {
    fetch(`/api/posts/${listing.id}/view`, { method: "POST" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (typeof data?.viewCount === "number") {
          setViews(data.viewCount);
        }
      })
      .catch(() => {});
  }, [listing.id]);

  useEffect(() => {
    if (!naturalDimensions || !articleRef.current) {
      return;
    }

    const updateBox = () => {
      if (!articleRef.current || !naturalDimensions) {
        return;
      }
      const W = articleRef.current.clientWidth;
      const H = articleRef.current.clientHeight;
      if (W <= 0 || H <= 0) {
        return;
      }

      const scale = Math.min(
        W / naturalDimensions.width,
        H / naturalDimensions.height,
      );
      const cw = Math.round(naturalDimensions.width * scale);
      const ch = Math.round(naturalDimensions.height * scale);

      setPhotoBox({
        width: cw,
        height: ch,
        fadeVertical: H - ch > 8,
        fadeHorizontal: W - cw > 8,
      });
    };

    updateBox();
    window.addEventListener("resize", updateBox);

    return () => window.removeEventListener("resize", updateBox);
  }, [naturalDimensions]);

  useEffect(() => {
    if (modal && sheetRef.current) {
      return runSpringMorph(sheetRef.current, originRect);
    }
  }, [modal, originRect]);

  function handleShare() {
    fetch(`/api/posts/${listing.id}/share`, { method: "POST" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (typeof data?.shareCount === "number") {
          setShares(data.shareCount);
        }
      })
      .catch(() => {});
  }

  function openActionModal(
    type: Modal,
    event: React.MouseEvent<HTMLButtonElement>,
  ) {
    setOriginRect(event.currentTarget.getBoundingClientRect());
    setModal(type);
  }

  const content = (
    <div
      data-story="true"
      className="fixed inset-0 z-50 flex h-[100dvh] w-screen items-center justify-center bg-black/95 overflow-hidden select-none"
    >
      <article
        ref={articleRef}
        className="relative flex h-full w-full max-w-full sm:max-w-[430px] sm:h-[calc(100dvh-2rem)] sm:max-h-[890px] sm:rounded-2xl items-center justify-center overflow-hidden bg-neutral-900 shadow-2xl"
      >
        {listing.photoUrl ? (
          <>
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <Image
                src={listing.photoUrl}
                alt=""
                fill
                priority
                className="scale-125 object-cover filter blur-[52px] saturate-[140%] brightness-95 opacity-80"
              />
            </div>

            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <Image
                src={listing.photoUrl}
                alt=""
                fill
                priority
                className="object-contain filter blur-[30px] saturate-[120%] opacity-90"
              />
            </div>

            <div
              className="relative flex items-center justify-center overflow-hidden"
              style={{
                width: photoBox ? `${photoBox.width}px` : "100%",
                height: photoBox ? `${photoBox.height}px` : "100%",
                maskImage: photoBox?.fadeVertical ? verticalMask : undefined,
                WebkitMaskImage: photoBox?.fadeVertical ? verticalMask : undefined,
              }}
            >
              <div
                className="relative h-full w-full"
                style={{
                  maskImage: photoBox?.fadeHorizontal ? horizontalMask : undefined,
                  WebkitMaskImage: photoBox?.fadeHorizontal ? horizontalMask : undefined,
                }}
              >
                <Image
                  src={listing.photoUrl}
                  alt={listing.title}
                  fill
                  priority
                  sizes="(max-width: 1040px) 100vw, 420px"
                  className="object-contain"
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (img.naturalWidth && img.naturalHeight) {
                      setNaturalDimensions({
                        width: img.naturalWidth,
                        height: img.naturalHeight,
                      });
                    }
                  }}
                />
              </div>
            </div>
          </>
        ) : (
          <ListingPlaceholder
            category={listing.category?.label}
            type={listing.type}
          />
        )}

        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(to bottom, rgba(0,0,0,0.5) 0px, rgba(0,0,0,0.2) 65px, transparent 120px, transparent calc(100% - 100px), rgba(0,0,0,0.65) 100%)",
          }}
        />

        <header className="absolute inset-x-0 top-0 z-10 flex flex-col p-4 text-white">
          <div className="relative flex min-h-[36px] w-full items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold shadow-sm ${
                  listing.type === "LOST"
                    ? "bg-perdido text-white"
                    : "bg-encontrado text-white"
                }`}
              >
                {listing.type === "LOST" ? "Perdido" : "Encontrado"}
              </span>
              {resolved ? (
                <span className="rounded-full bg-hoja-dark px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
                  Resuelto
                </span>
              ) : null}
            </div>

            <div className="absolute left-1/2 -translate-x-1/2 flex items-center">
              <Link
                href="/"
                aria-label="Ir al inicio"
                className="inline-flex select-none items-center gap-1 rounded-md text-white drop-shadow-md focus-visible:outline-2 focus-visible:outline-white"
              >
                <span className="font-marca text-[26px] leading-tight text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
                  zafé
                </span>
                <CloverLogo size={28} className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)]" />
              </Link>
            </div>

            <div className="flex items-center">
              <Link
                href={listing.type === "FOUND" ? "/?type=FOUND" : "/"}
                onClick={handleClose}
                aria-label="Cerrar publicación"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md transition-colors hover:bg-black/65 focus-visible:outline-2 focus-visible:outline-white"
              >
                <X aria-hidden="true" size={18} />
              </Link>
            </div>
          </div>

          <div className="mt-2.5 min-w-0">
            <h1 className="line-clamp-2 text-xl font-bold leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
              {listing.title}
            </h1>
            <div className="mt-1 flex items-center gap-3 text-xs text-white/90 drop-shadow-sm">
              <span>{relativeTime(listing.createdAt)}</span>
              <span className="inline-flex items-center gap-1">
                <Eye size={13} aria-hidden="true" />
                {views}
              </span>
              {shares > 0 ? (
                <span className="inline-flex items-center gap-1">
                  <Share2 size={13} aria-hidden="true" />
                  {shares}
                </span>
              ) : null}
            </div>

            {listing.tags && listing.tags.length > 0 ? (
              <ul aria-label="Etiquetas del aviso" className="mt-2 flex flex-wrap gap-1.5">
                {listing.tags.map((tag) => (
                  <li
                    key={tag}
                    className="rounded-full bg-black/45 px-2.5 py-0.5 text-xs font-medium text-white/95 backdrop-blur-sm shadow-sm"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            ) : null}

            {geometry?.kind === "AREA" ? (
              <div className="mt-1 flex flex-col text-xs text-white/90 drop-shadow-sm">
                <span className="font-semibold">Zona aproximada</span>
                <p>Zona de unos {geometry.radiusM} metros alrededor del punto.</p>
              </div>
            ) : null}

            {geometry?.kind === "ROUTE" ? (
              <div className="mt-1 flex flex-col text-xs text-white/90 drop-shadow-sm">
                <span className="font-semibold">Línea de colectivo</span>
                <p>Recorrido dibujado de la línea donde se perdió o apareció.</p>
              </div>
            ) : null}
          </div>
        </header>

        {previous ? (
          <Link
            href={previous.href}
            replace
            aria-label={`Aviso anterior: ${previous.title}`}
            className="absolute left-3 top-1/2 z-[1] inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-sm transition-colors hover:bg-black/55 focus-visible:outline-2 focus-visible:outline-white"
          >
            <ChevronLeft aria-hidden="true" size={24} />
          </Link>
        ) : null}
        {next ? (
          <Link
            href={next.href}
            replace
            aria-label={`Aviso siguiente: ${next.title}`}
            className="absolute right-3 top-1/2 z-[1] inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-sm transition-colors hover:bg-black/55 focus-visible:outline-2 focus-visible:outline-white"
          >
            <ChevronRight aria-hidden="true" size={24} />
          </Link>
        ) : null}

        <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-center p-4">
          <nav aria-label="Acciones de la publicación" className="grid w-full max-w-sm grid-cols-4 gap-2">
            <StoryAction
              icon={<MapPin aria-hidden="true" size={19} />}
              label="Mapa"
              onClick={(e) => openActionModal("map", e)}
            />
            {!resolved ? (
              <StoryAction
                icon={<MessageCircle aria-hidden="true" size={19} />}
                label="Ver contacto"
                onClick={(e) => openActionModal("contact", e)}
              />
            ) : (
              <StoryAction
                icon={<Info aria-hidden="true" size={19} />}
                label="Detalles"
                onClick={(e) => openActionModal("details", e)}
              />
            )}
            <ShareButton
              title={listing.title}
              url={url}
              compact
              onShare={handleShare}
            />
            <StoryAction
              icon={<Info aria-hidden="true" size={19} />}
              label="Info"
              onClick={(e) => openActionModal("details", e)}
            />
          </nav>
        </div>

        {modal ? (
          <div
            aria-modal="true"
            className="absolute inset-0 z-20 flex items-end bg-black/45 p-3 backdrop-blur-[2px]"
            role="dialog"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setModal(null);
              }
            }}
          >
            <div
              ref={sheetRef}
              className="max-h-[82%] w-full overflow-y-auto rounded-card bg-fondo p-4 text-texto shadow-float"
            >
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">
                  {modal === "map"
                    ? "Dónde buscarlo"
                    : modal === "contact"
                      ? "Contacto"
                      : "Detalles del aviso"}
                </h2>
                <button
                  aria-label="Cerrar ventana"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-texto/70 hover:bg-borde"
                  onClick={() => setModal(null)}
                  type="button"
                >
                  <X aria-hidden="true" size={18} />
                </button>
              </div>

              {modal === "map" ? (
                <div className="flex flex-col gap-3">
                  <p className="text-texto/80">{listing.locationLabel}</p>
                  {geometry?.kind === "AREA" ? (
                    <div className="text-sm text-texto/80">
                      <span className="font-semibold">Zona aproximada</span>
                      <p>Zona de unos {geometry.radiusM} metros alrededor del punto.</p>
                    </div>
                  ) : null}
                  {geometry?.kind === "ROUTE" ? (
                    <div className="text-sm text-texto/80">
                      <span className="font-semibold">Línea de colectivo</span>
                      <p>Recorrido dibujado de la línea donde se perdió o apareció.</p>
                    </div>
                  ) : null}
                  {geometry ? <LazyReadOnlyMap geometry={geometry} /> : null}
                </div>
              ) : null}

              {modal === "contact" && !resolved ? (
                <div className="flex flex-col gap-3">
                  <ContactReveal listingId={listing.id} autoReveal />
                  <p className="text-xs text-texto/60 mt-2">
                    Pedir el contacto no resuelve el aviso ni cambia sus fechas: sólo le avisa a quien lo publicó que hay alguien interesado. El aviso lo cierra su dueño.
                  </p>
                </div>
              ) : null}

              {modal === "details" ? (
                <div className="flex flex-col gap-4">
                  <p className="whitespace-pre-line leading-relaxed text-texto/85">
                    {listing.description}
                  </p>
                  {listing.tags && listing.tags.length > 0 ? (
                    <ul aria-label="Etiquetas del aviso" className="flex flex-wrap gap-1.5">
                      {listing.tags.map((tag) => (
                        <li
                          key={tag}
                          className="rounded-full bg-borde/70 px-2.5 py-1 text-xs font-medium text-texto/80"
                        >
                          {tag}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="text-sm text-texto/65">
                    Publicado {relativeTime(listing.createdAt)}
                  </p>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </article>
    </div>
  );

  if (mounted && typeof document !== "undefined") {
    return createPortal(content, document.body);
  }

  return content;
}

function StoryAction({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      className="flex h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-full border border-white/30 bg-black/30 px-2 text-[11px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-black/50 focus-visible:outline-white"
      onClick={onClick}
      type="button"
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
}
