import { PeachLogo } from "@/components/brand/PeachLogo";
import { Sparkle } from "@/components/brand/Sparkle";

type WordmarkSize = "sm" | "md" | "lg";

const SIZES: Record<WordmarkSize, { text: string; peach: number; gap: string }> = {
  sm: { text: "text-[26px]", peach: 30, gap: "gap-1" },
  md: { text: "text-[34px]", peach: 40, gap: "gap-1.5" },
  lg: { text: "text-[44px]", peach: 52, gap: "gap-2" },
};

type WordmarkProps = {
  size?: WordmarkSize;
  /**
   * The full lockup: a sparkle at each end of the name and the peach.
   *
   * Symmetric on purpose, and it used not to be. The sparkle existed only at the
   * right and only on one page, so the same brand was drawn three different ways
   * depending on where it appeared. One lockup used everywhere is the whole reason
   * this is a flag rather than three components.
   */
  lockup?: boolean;
  /** Inherited by the wordmark text and by the sparkles. */
  className?: string;
};

/**
 * The brand lockup: the name in the script face, the peach beside it, and a
 * sparkle at each end when the full lockup is asked for.
 *
 * Rendered as a plain span so it can live inside a link without nesting one
 * anchor in another. Pacifico has a long descender on the j, so the line height
 * is deliberately loose: clipping it looks like a mistake.
 */
export function Wordmark({ size = "md", lockup = false, className }: WordmarkProps) {
  const scale = SIZES[size];
  const sparkle = scale.peach * 0.42;

  return (
    <span className={`inline-flex items-center ${scale.gap} ${className ?? ""}`}>
      {lockup ? <Sparkle size={sparkle} className="-mr-1 opacity-90" /> : null}
      <span className={`font-marca leading-[1.15] ${scale.text}`}>Ojete</span>
      <PeachLogo size={scale.peach} />
      {lockup ? <Sparkle size={sparkle} className="-mr-1 opacity-90" /> : null}
    </span>
  );
}