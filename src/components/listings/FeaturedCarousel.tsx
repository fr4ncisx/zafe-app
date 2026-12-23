"use client";

import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useId, useRef, useState } from "react";

import { compactRelativeTime } from "@/lib/text";

export type FeaturedCarouselItem = {
  createdAt: string;
  href: string;
  id: string;
  locationLabel?: string;
  photoUrl: string;
  title: string;
  type: "LOST" | "FOUND";
};

type FeaturedCarouselProps = Readonly<{
  items: FeaturedCarouselItem[];
}>;

const TYPE_LABEL = {
  LOST: "Perdido",
  FOUND: "Encontrado",
} as const;

export function FeaturedCarousel({ items }: FeaturedCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const labelId = useId();

  const total = items.length;

  const next = useCallback(() => {
    if (total === 0) return;
    setActiveIndex((prev) => (prev + 1) % total);
  }, [total]);

  const prev = useCallback(() => {
    if (total === 0) return;
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) {
      return;
    }
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = touchStartX.current - endX;
    if (delta > 40) {
      next();
    } else if (delta < -40) {
      prev();
    }
    touchStartX.current = null;
  };

  if (total === 0) {
    return null;
  }

  const current = items[activeIndex] ?? items[0];

  return (
    <section
      aria-labelledby={labelId}
      className="relative w-full touch-pan-y overflow-hidden rounded-card border border-border bg-white p-4 shadow-card"
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          prev();
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          next();
        }
      }}
      onTouchCancel={() => {
        touchStartX.current = null;
      }}
      onTouchEnd={onTouchEnd}
      onTouchStart={onTouchStart}
      tabIndex={0}
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-bold text-foreground" id={labelId}>
          Destacados
        </h2>
        {total > 1 ? (
          <div className="flex items-center gap-1.5">
            <button
              aria-label="Destacado anterior"
              className="flex size-11 items-center justify-center rounded-full border border-border-control bg-background text-foreground transition-colors hover:bg-border/50 focus-visible:outline-2 focus-visible:outline-primary"
              onClick={prev}
              type="button"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              aria-label="Destacado siguiente"
              className="flex size-11 items-center justify-center rounded-full border border-border-control bg-background text-foreground transition-colors hover:bg-border/50 focus-visible:outline-2 focus-visible:outline-primary"
              onClick={next}
              type="button"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        ) : null}
      </div>

      <article className="relative aspect-video w-full overflow-hidden rounded-xl bg-foreground">
        <Link
          prefetch={false}
          className="relative block h-full w-full focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-white"
          href={current.href}
        >
          <Image
            alt={current.title}
            className="object-cover"
            fill
            loading="eager"
            sizes="(max-width: 640px) 100vw, 416px"
            src={current.photoUrl}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />

          <div className="absolute inset-x-3 top-3 z-10 flex items-center justify-between gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold text-white ${
                current.type === "LOST" ? "bg-lost-dark" : "bg-primary-dark"
              }`}
            >
              {TYPE_LABEL[current.type]}
            </span>
            <span className="rounded-full bg-black/75 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-white">
              {compactRelativeTime(current.createdAt)}
            </span>
          </div>

          <div className="absolute inset-x-0 bottom-0 p-3 text-white">
            <h3 className="line-clamp-2 text-sm font-bold leading-snug">
              {current.title}
            </h3>
            {current.locationLabel ? (
              <p className="mt-1 flex items-center gap-1 truncate text-xs text-white/90">
                <MapPin className="shrink-0 text-clover-accent" size={12} aria-hidden="true" />
                <span>{current.locationLabel}</span>
              </p>
            ) : null}
          </div>
        </Link>
      </article>

      {total > 1 ? (
        <div
          aria-label="Selector de destacados"
          className="mt-2 flex flex-wrap items-center justify-center gap-1"
          role="group"
        >
          {items.map((item, i) => (
            <button
              aria-label={`Mostrar destacado: ${item.title}`}
              aria-pressed={i === activeIndex}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              key={item.id}
              onClick={() => setActiveIndex(i)}
              type="button"
            >
              <span
                aria-hidden="true"
                className={`h-1.5 rounded-full transition-colors duration-200 ${
                  i === activeIndex ? "w-6 bg-primary" : "w-1.5 bg-border-control"
                }`}
              />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
