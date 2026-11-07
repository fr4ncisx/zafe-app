"use client";

import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";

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
  const [isIntersecting, setIsIntersecting] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) {
          setIsIntersecting(entry.isIntersecting);
        }
      },
      { threshold: 0.4 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        setIsIntersecting(false);
      } else {
        const el = containerRef.current;
        if (el) {
          const rect = el.getBoundingClientRect();
          setIsIntersecting(rect.top < window.innerHeight && rect.bottom > 0);
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  useEffect(() => {
    if (!isIntersecting || isPaused || total < 2) {
      return;
    }

    const timer = setInterval(() => {
      next();
    }, 4000);

    return () => clearInterval(timer);
  }, [isIntersecting, isPaused, next, total]);

  const onTouchStart = (e: React.TouchEvent) => {
    setIsPaused(true);
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    setIsPaused(false);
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

  return (
    <section
      aria-labelledby={labelId}
      className="relative w-full overflow-hidden rounded-2xl border border-borde bg-white p-4 shadow-card"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setIsPaused(false);
        }
      }}
      onFocus={() => setIsPaused(true)}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          prev();
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          next();
        }
      }}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchEnd={onTouchEnd}
      onTouchStart={onTouchStart}
      ref={containerRef}
      tabIndex={0}
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-base font-bold text-texto" id={labelId}>
          Destacados
        </h2>
        {total > 1 ? (
          <div className="flex items-center gap-1">
            <button
              aria-label="Destacado anterior"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-borde bg-fondo text-texto transition-colors hover:bg-borde/50 focus-visible:outline-2 focus-visible:outline-primary"
              onClick={prev}
              type="button"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              aria-label="Destacado siguiente"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-borde bg-fondo text-texto transition-colors hover:bg-borde/50 focus-visible:outline-2 focus-visible:outline-primary"
              onClick={next}
              type="button"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        ) : null}
      </div>

      <div
        className="relative flex h-64 sm:h-72 md:h-80 w-full items-center justify-center overflow-hidden py-2"
        style={{ perspective: "1000px" }}
      >
        {items.map((item, idx) => {
          let diff = idx - activeIndex;
          if (diff > total / 2) diff -= total;
          if (diff < -total / 2) diff += total;

          const isCurrent = diff === 0;
          const isPrev = diff === -1;
          const isNext = diff === 1;
          const isVisible = Math.abs(diff) <= 1;

          let transform = "scale(0.7) translateZ(-100px)";
          let zIndex = 10;
          let opacity = 0;
          let filter = "brightness(0.5)";

          if (isCurrent) {
            transform = "scale(1) translateZ(0) translateX(0)";
            zIndex = 30;
            opacity = 1;
            filter = "brightness(1)";
          } else if (isPrev) {
            transform = "scale(0.84) translateX(-50%) translateZ(-40px)";
            zIndex = 20;
            opacity = 0.55;
            filter = "brightness(0.7) blur(0.5px)";
          } else if (isNext) {
            transform = "scale(0.84) translateX(50%) translateZ(-40px)";
            zIndex = 20;
            opacity = 0.55;
            filter = "brightness(0.7) blur(0.5px)";
          }

          if (!isVisible) {
            return null;
          }

          return (
            <div
              className="absolute aspect-4/3 min-h-48 w-3/4 max-w-xs cursor-pointer select-none overflow-hidden rounded-2xl shadow-2xl transition-all duration-500 ease-out sm:min-h-56 sm:w-2/3 sm:max-w-sm md:min-h-64"
              key={item.id}
              onClick={() => {
                if (!isCurrent) {
                  setActiveIndex(idx);
                }
              }}
              style={{
                filter,
                opacity,
                transform,
                zIndex,
              }}
            >
              <Link
                prefetch={false}
                className="relative block h-full w-full focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-white"
                href={isCurrent ? item.href : "#"}
                onClick={(e) => {
                  if (!isCurrent) {
                    e.preventDefault();
                  }
                }}
                tabIndex={isCurrent ? 0 : -1}
              >
                <Image
                  alt={item.title}
                  className="object-cover"
                  fill
                  loading="eager"
                  sizes="(max-width: 640px) 75vw, 384px"
                  src={item.photoUrl}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />

                {isCurrent ? (
                  <>
                    <div className="absolute inset-x-2.5 top-2.5 z-10 flex items-center justify-between">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold text-white shadow-xs ${
                          item.type === "LOST" ? "bg-perdido" : "bg-encontrado"
                        }`}
                      >
                        {TYPE_LABEL[item.type]}
                      </span>
                      <span className="rounded-full border border-white/20 bg-black/60 px-2 py-0.5 text-xs font-semibold tabular-nums text-white/95 backdrop-blur-md">
                        {compactRelativeTime(item.createdAt)}
                      </span>
                    </div>

                    <div className="absolute inset-x-0 bottom-0 p-3 text-white">
                      <h3 className="truncate text-xs font-bold leading-tight drop-shadow-xs">
                        {item.title}
                      </h3>
                      {item.locationLabel ? (
                        <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-white/80">
                          <MapPin className="shrink-0 text-emerald-400" size={12} />
                          <span>{item.locationLabel}</span>
                        </p>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </Link>
            </div>
          );
        })}
      </div>

      {total > 1 ? (
        <div
          aria-label="Selector de destacados"
          className="mt-2 flex flex-wrap items-center justify-center gap-1.5"
          role="group"
        >
          {items.map((item, i) => (
            <button
              aria-label={`Mostrar destacado: ${item.title}`}
              aria-pressed={i === activeIndex}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              key={item.id}
              onClick={() => setActiveIndex(i)}
              type="button"
            >
              <span aria-hidden="true" className={`h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none ${i === activeIndex ? "w-6 bg-primary" : "w-1.5 bg-borde"}`} />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
