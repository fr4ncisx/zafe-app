import { CloverLogo } from "@/components/brand/CloverLogo";
import { Sparkle, type SparkleVariant } from "@/components/brand/Sparkle";

type WordmarkSize = "sm" | "md" | "lg" | "fluid";

interface WordmarkProps {
  size?: WordmarkSize;
  lockup?: boolean;
  className?: string;
  sparkleVariant?: SparkleVariant;
}

const SIZES: Record<WordmarkSize, { text: string; clover: number; gap: string }> = {
  sm: { text: "text-2xl", clover: 28, gap: "gap-1" },
  md: { text: "text-3xl", clover: 36, gap: "gap-1.5" },
  lg: { text: "text-[3.625rem]", clover: 72.5, gap: "gap-2" },
  fluid: { text: "text-[clamp(2.5rem,7vw,3.625rem)]", clover: 72.5, gap: "gap-2" },
};

export function Wordmark({
  size = "md",
  lockup = false,
  className = "",
  sparkleVariant,
}: Readonly<WordmarkProps>) {
  const scale = SIZES[size];
  const sparkleSize = Math.round(scale.clover * 0.48);
  const isLightSurface = className.includes("text-texto");
  const resolvedSparkleVariant: SparkleVariant =
    sparkleVariant ?? (isLightSurface ? "on-light" : "on-dark");

  return (
    <span
      className={`inline-flex shrink-0 select-none items-center whitespace-nowrap ${scale.gap} ${className}`}
    >
      {lockup && (
        <Sparkle
          size={sparkleSize}
          variant={resolvedSparkleVariant}
          className="-mr-1.5 translate-y-1 drop-shadow-sm"
        />
      )}
      <span
        className={`font-marca leading-none tracking-normal drop-shadow-sm ${scale.text}`}
      >
        zafé
      </span>
      <CloverLogo
        size={scale.clover}
        className="drop-shadow-sm"
      />
      {lockup && (
        <Sparkle
          size={sparkleSize}
          variant={resolvedSparkleVariant}
          className="-ml-1.5 -translate-y-2 drop-shadow-sm"
        />
      )}
    </span>
  );
}