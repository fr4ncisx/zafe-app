"use client";

import {
  X,
  MapPin,
  MessageCircle,
  Info,
  ImageOff,
  ChevronLeft,
  ChevronRight,
  Eye,
  Share2,
  CheckCircle2,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { CloverLogo } from "@/components/brand/CloverLogo";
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
} from "@/types/listing";

type Modal = "map" | "contact" | "details" | "resolve" | null;

type PostStoryProps = {
  listing: PublicListing;
  geometry: ListingGeometry | null;
  resolved: boolean;
  isOwner?: boolean;
  ownerContact?: {
    contact: string;
    contactKind: "WHATSAPP" | "INSTAGRAM" | "EMAIL" | null;
  } | null;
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
  isOwner = false,
  ownerContact = null,
  url,
  previous,
  next,
}: PostStoryProps) {
  const panelTitleId = useId();
  const resolvedStatusId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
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
  const [isResolved, setIsResolved] = useState(resolved);
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const articleRef = useRef<HTMLElement>(null);

  async function handleResolveOwner(why: "RECOVERED" | "GAVE_UP") {
    setResolving(true);
    setResolveError(null);
    try {
      const res = await fetch(`/api/posts/${listing.id}/resolved`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: why }),
      });
      if (!res.ok) {
        setResolveError("No pudimos actualizar el aviso. Probá de nuevo.");
        setResolving(false);
        return;
      }
      setIsResolved(true);
      setModal(null);
      router.refresh();
      requestAnimationFrame(() => headingRef.current?.focus());
    } catch {
      setResolveError("Falló la conexión al resolver el aviso.");
      setResolving(false);
    }
  }

  function handleClose(event: React.MouseEvent) {
    event.preventDefault();
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(listing.type === "FOUND" ? "/?type=FOUND" : "/");
    }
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
      if (event.key === "Escape" && sheetRef.current?.contains(document.activeElement)) {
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

  useEffect(() => {
    if (!modal || !sheetRef.current) return;
    const panel = sheetRef.current;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const controls = () => Array.from(panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]')).filter((node) => node.getClientRects().length > 0);
    controls()[0]?.focus();
    function trapFocus(event: KeyboardEvent) {
      if (event.key !== "Tab" || !panel.contains(document.activeElement)) return;
      const items = controls();
      const first = items[0], last = items.at(-1);
      if (!first || !last) { event.preventDefault(); return; }
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    window.addEventListener("keydown", trapFocus);
    return () => { window.removeEventListener("keydown", trapFocus); if (trigger?.isConnected) trigger.focus(); };
  }, [modal]);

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
      className="fixed inset-0 z-50 flex h-dvh w-screen items-center justify-center bg-black/95 overflow-hidden select-none"
    >
      <article
        ref={articleRef}
        className={`zafe-story-frame relative flex flex-col items-center ${listing.photoUrl ? "justify-center overflow-hidden" : "overflow-y-auto"} bg-neutral-900 shadow-float`}
      >
        {listing.photoUrl ? (
          <>
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <Image
                src={listing.photoUrl}
                alt=""
                fill
                priority
                className="scale-125 object-cover blur-3xl saturate-150 brightness-95 opacity-80"
              />
            </div>

            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <Image
                src={listing.photoUrl}
                alt=""
                fill
                priority
                className="object-contain blur-2xl saturate-125 opacity-90"
              />
            </div>

            <div
              className="relative flex items-center justify-center overflow-hidden"
              style={{
                position: "absolute",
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
          <section role="region" aria-label="Información del aviso" tabIndex={0} className="zafe-story-summary w-full select-text">
            <p className="flex items-center gap-2 text-sm font-semibold text-white"><ImageOff size={16} aria-hidden="true" />Sin foto</p>
            <p className="mt-4 whitespace-pre-line break-words text-base leading-relaxed">{listing.description}</p>
            <h2 className="mt-6 text-lg font-semibold">Dónde buscar</h2>
            <p className="mt-2 text-base leading-relaxed">{listing.locationLabel}</p>
          </section>
        )}

        <div
          className={`pointer-events-none absolute inset-0 ${listing.photoUrl ? "" : "hidden"}`}
          style={{
            background: listing.photoUrl
              ? "linear-gradient(to bottom, rgba(0,0,0,0.65) 0px, rgba(0,0,0,0.3) 80px, transparent 150px, transparent calc(100% - 110px), rgba(0,0,0,0.75) 100%)"
              : "linear-gradient(to bottom, rgba(0,0,0,0.8) 0px, rgba(0,0,0,0.4) 100px, transparent 170px, transparent calc(100% - 110px), rgba(0,0,0,0.85) 100%)",
          }}
        />

        <header className={`${listing.photoUrl ? "absolute inset-x-0 top-0" : "zafe-story-header relative order-first w-full"} z-10 flex flex-col bg-gradient-to-b from-black/75 to-black/60 p-4 text-white`}>
          <div className="relative grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  listing.type === "LOST"
                    ? "bg-lost text-white"
                    : "bg-found text-white"
                }`}
              >
                {listing.type === "LOST" ? "Perdido" : "Encontrado"}
              </span>
              {isResolved ? (
                <span id={resolvedStatusId} className="rounded-full bg-leaf-dark px-2.5 py-1 text-xs font-semibold text-white">
                  Resuelto
                </span>
              ) : null}
            </div>

            <div className="flex items-center justify-center">
              <Link
                href="/"
                aria-label="Ir al inicio"
                className="inline-flex min-h-11 select-none items-center gap-1 rounded-md px-1 text-white focus-visible:outline-2 focus-visible:outline-white"
              >
                <span className="font-brand text-2xl leading-tight text-white">
                  zafé
                </span>
                <CloverLogo size={28} />
              </Link>
            </div>

            <div className="flex items-center justify-end">
              <Link
                href={listing.type === "FOUND" ? "/?type=FOUND" : "/"}
                onClick={handleClose}
                aria-label="Cerrar publicación"
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-sm transition-colors hover:bg-black/70 focus-visible:outline-2 focus-visible:outline-white"
              >
                <X aria-hidden="true" size={18} />
              </Link>
            </div>
          </div>

          <div className="mt-2.5 min-w-0">
            <h1 ref={headingRef} tabIndex={-1} aria-describedby={isResolved ? resolvedStatusId : undefined} className={`${listing.photoUrl ? "line-clamp-2" : ""} rounded text-xl font-bold leading-tight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white`}>
              {listing.title}
            </h1>
            {isOwner && !isResolved && <button type="button" onClick={(event) => openActionModal("details", event)} className="mt-1 min-h-11 rounded text-left text-xs font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Ver detalles del aviso</button>}
            <div className="mt-1 flex items-center gap-3 text-xs text-white/90">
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
                    className="rounded-full bg-black/65 px-2.5 py-0.5 text-xs font-medium text-white"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            ) : null}

            {geometry?.kind === "AREA" ? (
              <div className="mt-1 flex flex-col text-xs text-white/90">
                <span className="font-semibold">Zona aproximada</span>
                <p>Zona de unos {geometry.radiusM} metros alrededor del punto.</p>
              </div>
            ) : null}

            {geometry?.kind === "ROUTE" ? (
              <div className="mt-1 flex flex-col text-xs text-white/90">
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
            className="absolute left-3 top-1/2 z-10 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white transition-colors hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-white"
          >
            <ChevronLeft aria-hidden="true" size={24} />
          </Link>
        ) : null}
        {next ? (
          <Link
            href={next.href}
            replace
            aria-label={`Aviso siguiente: ${next.title}`}
            className="absolute right-3 top-1/2 z-10 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/60 text-white transition-colors hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-white"
          >
            <ChevronRight aria-hidden="true" size={24} />
          </Link>
        ) : null}

        <div className={`${listing.photoUrl ? "absolute inset-x-0 bottom-0" : "relative w-full shrink-0"} z-10 flex items-end justify-center bg-black/60 p-4`}>
          <nav aria-label="Acciones de la publicación" className="zafe-story-actions w-full max-w-sm gap-2">
            <StoryAction
              icon={<MapPin aria-hidden="true" size={19} />}
              label="Mapa"
              onClick={(e) => openActionModal("map", e)}
            />
            {isOwner && !isResolved ? (
              <StoryAction
                icon={<CheckCircle2 aria-hidden="true" size={19} />}
                label="Cerrar aviso"
                onClick={(e) => openActionModal("resolve", e)}
              />
            ) : !isResolved ? (
              <StoryAction
                icon={<MessageCircle aria-hidden="true" size={19} />}
                label="Ver contacto"
                onClick={(e) => openActionModal("contact", e)}
              />
            ) : null}
            <ShareButton
              title={listing.title}
              url={url}
              compact
              onShare={handleShare}
            />
            {isOwner && !isResolved ? (
              <StoryAction
                icon={<MessageCircle aria-hidden="true" size={19} />}
                label="Tu contacto"
                onClick={(e) => openActionModal("contact", e)}
              />
            ) : (
              <StoryAction
                icon={<Info aria-hidden="true" size={19} />}
                label="Detalles"
                onClick={(e) => openActionModal("details", e)}
              />
            )}
          </nav>
        </div>

        {modal ? (
          <div
            aria-modal="true"
            aria-labelledby={panelTitleId}
            className="absolute inset-0 z-20 flex items-end bg-black/60 p-3"
            role="dialog"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setModal(null);
              }
            }}
          >
            <div
              ref={sheetRef}
              className="zafe-story-sheet w-full overflow-y-auto rounded-card bg-background p-4 text-foreground shadow-float"
            >
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 id={panelTitleId} className="text-lg font-semibold">
                  {modal === "map"
                    ? "Dónde buscarlo"
                    : modal === "contact"
                      ? isOwner
                        ? "Tus datos de contacto"
                        : "Contacto"
                      : modal === "resolve"
                        ? "¿Querés cerrar este aviso?"
                        : "Detalles del aviso"}
                </h2>
                <button
                  aria-label="Cerrar ventana"
                  className="inline-flex size-11 items-center justify-center rounded-full text-foreground/80 hover:bg-border"
                  onClick={() => setModal(null)}
                  type="button"
                >
                  <X aria-hidden="true" size={18} />
                </button>
              </div>

              {modal === "map" ? (
                <div className="flex flex-col gap-3">
                  <p className="text-foreground/80">{listing.locationLabel}</p>
                  {geometry?.kind === "AREA" ? (
                    <div className="text-sm text-foreground/80">
                      <span className="font-semibold">Zona aproximada</span>
                      <p>Zona de unos {geometry.radiusM} metros alrededor del punto.</p>
                    </div>
                  ) : null}
                  {geometry?.kind === "ROUTE" ? (
                    <div className="text-sm text-foreground/80">
                      <span className="font-semibold">Línea de colectivo</span>
                      <p>Línea de transporte donde se perdió o encontró el objeto.</p>
                    </div>
                  ) : null}
                  {geometry ? <LazyReadOnlyMap geometry={geometry} /> : null}
                </div>
              ) : null}

              {modal === "resolve" && isOwner && !isResolved ? (
                <div className="flex flex-col gap-4 text-center">
                  <p className="text-sm text-foreground/80">
                    Al cerrarlo, el aviso deja de aparecer en la búsqueda y en el mapa, y el contacto deja de mostrarse. No se puede deshacer.
                  </p>

                  {resolveError ? (
                    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-lost-dark">
                      {resolveError}
                    </div>
                  ) : null}

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <button
                      type="button"
                      disabled={resolving}
                      onClick={() => handleResolveOwner("RECOVERED")}
                      className="flex-1 rounded-full bg-leaf-dark py-3 text-sm font-semibold text-white shadow-card transition-colors hover:bg-primary-dark disabled:opacity-50"
                    >
                      {resolving
                        ? "Actualizando..."
                        : listing.type === "LOST"
                          ? "Lo recuperé"
                          : "Ya lo devolví"}
                    </button>
                    {listing.type === "LOST" ? (
                      <button
                        type="button"
                        disabled={resolving}
                        onClick={() => handleResolveOwner("GAVE_UP")}
                        className="rounded-full border border-border py-3 px-4 text-sm font-medium text-foreground/80 hover:bg-border disabled:opacity-50"
                      >
                        Ya no lo busco
                      </button>
                    ) : null}
                    <button type="button" disabled={resolving} onClick={() => setModal(null)} className="min-h-11 rounded-full border border-border px-4 text-sm font-semibold">
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : null}

              {modal === "contact" && !isResolved ? (
                <div className="flex flex-col gap-3">
                  <ContactReveal
                    listingId={listing.id}
                    isOwner={isOwner}
                    initialContact={ownerContact?.contact}
                    initialContactKind={ownerContact?.contactKind}
                    autoReveal
                  />
                  {!isOwner ? (
                    <p className="text-xs text-foreground/80 mt-2">
                      Usá el contacto para escribirle a quien publicó el aviso.
                    </p>
                  ) : null}
                </div>
              ) : null}

              {modal === "details" ? (
                <div className="flex flex-col gap-4">
                  <p className="break-words font-semibold">{listing.title}</p>
                  <p className="whitespace-pre-line leading-relaxed text-foreground/85">
                    {listing.description}
                  </p>
                  {listing.tags && listing.tags.length > 0 ? (
                    <ul aria-label="Etiquetas del aviso" className="flex flex-wrap gap-1.5">
                      {listing.tags.map((tag) => (
                        <li
                          key={tag}
                          className="rounded-full bg-border/70 px-2.5 py-1 text-xs font-medium text-foreground/80"
                        >
                          {tag}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <p className="text-sm text-foreground/80">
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
      className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-full border border-white/30 bg-black/30 px-2 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-black/50 focus-visible:outline-white"
      onClick={onClick}
      type="button"
    >
      {icon}
      <span className="break-words text-center">{label}</span>
    </button>
  );
}
