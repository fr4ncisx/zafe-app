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
  /** Adds the sparkle that sits beside the mark in the full lockup. */
  sparkle?: boolean;
  /** Inherited by the wordmark text and by the sparkle. */
  className?: string;
};

/**
 * The brand lockup: the name in the script face, the peach beside it.
 *
 * Rendered as a plain span so it can live inside a link without nesting one
 * anchor in another. Pacifico has a long descender on the j, so the line height
 * is deliberately loose: clipping it looks like a mistake.
 */
export function Wordmark({ size = "md", sparkle = false, className }: WordmarkProps) {
  const scale = SIZES[size];

  return (
    <span className={`inline-flex items-center ${scale.gap} ${className ?? ""}`}>
      <span className={`font-marca leading-[1.15] ${scale.text}`}>Ojete</span>
      <PeachLogo size={scale.peach} />
      {sparkle ? <Sparkle size={scale.peach * 0.42} className="-ml-1 opacity-90" /> : null}
    </span>
  );
}