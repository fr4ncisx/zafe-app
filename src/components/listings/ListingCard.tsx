import Image from "next/image";
import Link from "next/link";

import { NoPhotoIcon } from "@/components/brand/icons";
import type { PublicListing } from "@/services/listing-queries";
import { listingPath } from "@/lib/slug";

const TYPE_LABEL: Record<PublicListing["type"], string> = {
  LOST: "Perdido",
  FOUND: "Encontrado",
};

/**
 * The category chip and the tag chips.
 *
 * The category is what the tagger read as the kind of thing, and it is optional:
 * when the text does not make one stand out there is no chip, rather than a
 * guess. Tags are the attributes the same pass found.
 */
function CategoryChips({ listing }: { listing: PublicListing }) {
  return (
    <>
      {listing.category ? (
        <li className="rounded-full bg-durazno/15 px-2.5 py-1 font-medium text-primary">
          {listing.category.label}
        </li>
      ) : null}

      {listing.tags.map((tag) => (
        <li key={tag} className="rounded-full bg-borde/60 px-2.5 py-1 text-texto/70">
          {tag}
        </li>
      ))}
    </>
  );
}

const LOCATION_LABEL: Record<PublicListing["locationKind"], string> = {
  POINT: "Punto",
  AREA: "Zona",
  ROUTE: "Línea",
};

/**
 * "hace 3 horas", computed on the server so the HTML is already correct.
 * Accepts an ISO string because the cached view model serializes dates.
 */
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

export function ListingCard({ listing }: { listing: PublicListing }) {
  const resolved = listing.status === "RESOLVED";

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-card border border-borde bg-white transition-shadow hover:shadow-md">
      <Link
        href={listingPath(listing.id, listing.title)}
        className="flex flex-col gap-3 p-4"
      >
        <div className="relative aspect-4/3 overflow-hidden rounded-lg bg-durazno/10">
          {listing.photoUrl ? (
            <Image
              src={listing.photoUrl}
              alt={listing.title}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-contain transition-transform duration-300 group-hover:scale-[1.02]"
            />
          ) : (
            /*
              A notice without a photograph is a notice, and the empty box has to
              look like that on purpose rather than like something failed to load.

              The mark is the same drawn line as every icon on the site, never a
              symbol character, and it sits quiet in the middle with the words
              naming the state underneath. No tint, no gradient, nothing that would
              make it read as a design choice instead of an absence.
            */
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-texto/45">
              <NoPhotoIcon size={30} />
              <span className="text-xs font-medium tracking-wide uppercase">
                Sin foto
              </span>
            </div>
          )}
          {resolved ? (
            <span className="absolute left-2 top-2 rounded-full bg-hoja-dark px-3 py-1 text-xs font-semibold text-white">
              Resuelto
            </span>
          ) : null}
        </div>

        <ul
          aria-label="Etiquetas del aviso"
          className="flex flex-wrap items-center gap-2 text-xs"
        >
          <li
            className={`rounded-full px-2.5 py-1 font-medium ${
              listing.type === "LOST"
                ? "bg-primary/10 text-primary"
                : "bg-hoja-dark/10 text-hoja-dark"
            }`}
          >
            {TYPE_LABEL[listing.type]}
          </li>
          <CategoryChips listing={listing} />
          <li className="rounded-full bg-borde/60 px-2.5 py-1 text-texto/70">
            {LOCATION_LABEL[listing.locationKind]}
          </li>
        </ul>

        <h2 className="font-semibold leading-snug text-texto">
          {listing.title}
        </h2>

        <p className="line-clamp-2 text-sm text-texto/70">
          {listing.description}
        </p>

        <p className="mt-auto text-xs text-texto/60">
          {listing.locationLabel} · {relativeTime(listing.createdAt)}
        </p>
      </Link>
    </article>
  );
}
