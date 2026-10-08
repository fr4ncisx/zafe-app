import { useId } from "react";

export type SparkleVariant = "on-dark" | "on-light";

interface SparkleProps {
  size?: number;
  variant?: SparkleVariant;
  className?: string;
}

export function Sparkle({
  size = 18,
  variant = "on-dark",
  className = "",
}: Readonly<SparkleProps>) {
  const gradientId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={`shrink-0 ${
        variant === "on-light"
          ? "drop-shadow-[0_1px_2px_rgba(217,119,6,0.3)]"
          : "drop-shadow-[0_1px_3px_rgba(15,63,26,0.35)]"
      } ${className}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradientId} x1="20%" y1="0%" x2="80%" y2="100%">
          {variant === "on-light" ? (
            <>
              <stop offset="0%" stopColor="#FBBF24" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#D97706" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="45%" stopColor="#E0F2FE" />
              <stop offset="100%" stopColor="#BAE6FD" />
            </>
          )}
        </linearGradient>
      </defs>

      <path
        d="M19 3.5c.84 5.19 4.31 8.66 9.5 9.5-5.19.84-8.66 4.31-9.5 9.5-.84-5.19-4.31-8.66-9.5-9.5 5.19-.84 8.66-4.31 9.5-9.5Z"
        fill={`url(#${gradientId})`}
      />

      <path
        d="M7.5 18.5c.44 2.73 2.27 4.56 5 5-2.73.44-4.56 2.27-5 5-.44-2.73-2.27-4.56-5-5 2.73-.44 4.56-2.27 5-5Z"
        fill={`url(#${gradientId})`}
        opacity={0.95}
      />

      <path
        d="M6.5 4.3c.28 1.75 1.45 2.92 3.2 3.2-1.75.28-2.92 1.45-3.2 3.2-.28-1.75-1.45-2.92-3.2-3.2 1.75-.28 2.92-1.45 3.2-3.2Z"
        fill={`url(#${gradientId})`}
        opacity={0.85}
      />
    </svg>
  );
}