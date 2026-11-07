import Image from "next/image";
import Link from "next/link";

import { ListingPlaceholder } from "@/components/listings/ListingPlaceholder";
import type { PublicListing } from "@/services/listing-queries";
import { listingPath } from "@/lib/slug";

const TYPE_LABEL: Record<PublicListing["type"], string> = {
  LOST: "Perdido",
  FOUND: "Encontrado",
};

export function relativeTime(
  date: string | Date,
  now: Date = new Date(),
): string {
  const time = typeof date === "string" ? Date.parse(date) : date.getTime();
  const seconds = Math.max(0, Math.round((now.getTime() - time) / 1000));

  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];

  const formatter = new Intl.RelativeTimeFormat("es-AR", { numeric: "auto" });

  for (const [unit, size] of units) {
    if (seconds >= size) {
      return formatter.format(-Math.floor(seconds / size), unit);
    }
  }

  return "recién publicado";
}

export function ListingCard({
  listing,
  eager = false,
  imageSizes = "(max-width: 640px) 33vw, 224px",
}: {
  listing: PublicListing;
  eager?: boolean;
  imageSizes?: string;
}) {
  const resolved = listing.status === "RESOLVED";

  return (
    <article className="group relative aspect-[239/319] min-h-36 w-full overflow-hidden rounded-lg bg-texto transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-card sm:rounded-card">
      <Link
        prefetch={false}
        href={listingPath(listing.id, listing.title)}
        className="absolute inset-0 block focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-white"
      >
        {listing.photoUrl ? (
          <Image
            src={listing.photoUrl}
            alt={listing.title}
            fill
            sizes={imageSizes}
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            loading={eager ? "eager" : "lazy"}
          />
        ) : (
          <ListingPlaceholder category={listing.category?.label} type={listing.type} />
        )}

        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2 pb-2 pt-8 sm:px-3 sm:pb-3 sm:pt-14 text-white">
          <h2 className="line-clamp-2 text-xs sm:text-base font-semibold leading-tight sm:leading-snug">
            {listing.title}
          </h2>
          <p className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs text-white/85">
            {relativeTime(listing.createdAt)}
          </p>
        </div>

        <div className="absolute inset-x-1.5 top-1.5 flex flex-wrap items-start justify-between gap-1 sm:inset-x-2 sm:top-2">
        <span
          className={`rounded-full px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-xs font-semibold ${
            listing.type === "LOST"
              ? "bg-perdido text-white"
              : "bg-encontrado text-white"
          }`}
        >
          {TYPE_LABEL[listing.type]}
        </span>
        {resolved ? (
          <span className="ml-auto rounded-full bg-hoja-dark px-2 py-0.5 sm:px-2.5 sm:py-1 text-[10px] sm:text-xs font-semibold text-white">
            Resuelto
          </span>
        ) : null}
        </div>
      </Link>
    </article>
  );
}
