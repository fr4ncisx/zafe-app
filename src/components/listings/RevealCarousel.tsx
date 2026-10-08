import {
  FeaturedCarousel,
  type FeaturedCarouselItem,
} from "@/components/listings/FeaturedCarousel";
import { listingPath } from "@/lib/slug";
import type { PublicListing } from "@/services/listing-queries";

type RevealCarouselProps = Readonly<{
  listings: PublicListing[];
}>;

export function RevealCarousel({ listings }: RevealCarouselProps) {
  const items: FeaturedCarouselItem[] = listings
    .filter((listing) => Boolean(listing.photoUrl))
    .sort((a, b) => {
      const scoreA =
        (a.viewCount ?? 0) + (a.shareCount ?? 0) + (a.revealCount ?? 0);
      const scoreB =
        (b.viewCount ?? 0) + (b.shareCount ?? 0) + (b.revealCount ?? 0);

      if (scoreB !== scoreA) {
        return scoreB - scoreA;
      }

      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    })
    .slice(0, 6)
    .map((listing) => ({
      createdAt: listing.createdAt,
      href: listingPath(listing.id, listing.title),
      id: listing.id,
      locationLabel: listing.locationLabel,
      photoUrl: listing.photoUrl as string,
      title: listing.title,
      type: listing.type,
    }));

  return items.length > 0 ? <FeaturedCarousel items={items} /> : null;
}
