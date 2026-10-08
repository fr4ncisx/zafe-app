export const cloverUrl = "/brand/clover.png";

type CloverLogoProps = {
  size?: number;
  title?: string;
  className?: string;
  style?: React.CSSProperties;
};

export function CloverLogo({ size = 32, title, className, style }: Readonly<CloverLogoProps>) {
  const labelled = Boolean(title);
  const hasCustomDimension = className?.includes("w-");

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={cloverUrl}
      width={size}
      height={size}
      alt={title ?? ""}
      className={`shrink-0 ${className ?? ""}`}
      style={hasCustomDimension ? style : { width: `${size}px`, height: `${size}px`, ...style }}
      role={labelled ? "img" : undefined}
      aria-hidden={labelled ? undefined : true}
    />
  );
}
