/**
 * The peach mark as the interface renders it.
 *
 * Served by url, not inlined. A `data:` uri would put nine kilobytes of base64
 * into the html of every page that carries the wordmark, and the browser caches
 * this file once instead. The Open Graph images need the bytes inline because
 * satori cannot fetch a url; that lives in `peach-og.ts`, which is server only
 * and separate from this module on purpose, since a `node:fs` import in this one
 * would have to reach the browser bundle.
 */

/** Where `bun run brand:peach` writes it. */
export const peachUrl = "/brand/peach.png";

type PeachLogoProps = {
  /** Rendered width and height in pixels. */
  size?: number;
  /** Accessible name. Omit it when the logo sits next to a visible wordmark. */
  title?: string;
  className?: string;
};

/**
 * The brand mark.
 *
 * Not an emoji anywhere in this project, and a photograph of a peach rather than
 * the flat drawing that came before it. That means the wordmark next to it is
 * script and the mark beside it is a rendered object. The tokens were left alone
 * deliberately: `#ff7a45` was already within a few points of the peach in the
 * image, so the palette still belongs to the mark.
 */
export function PeachLogo({ size = 32, title, className }: PeachLogoProps) {
  const labelled = Boolean(title);

  return (
    /*
      A brand mark at a fixed size with no srcset. The optimizer would add a
      wrapper and a request per size for nine kilobytes of artwork, and the mark
      is never the largest thing on a page, so it is never what the LCP measures.
    */
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={peachUrl}
      width={size}
      height={size}
      alt={title ?? ""}
      className={className}
      role={labelled ? "img" : undefined}
      aria-hidden={labelled ? undefined : true}
    />
  );
}