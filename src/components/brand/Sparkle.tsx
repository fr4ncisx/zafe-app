/**
 * Four point sparkle, drawn rather than typed.
 *
 * The reference mark used the emoji, and this project has no emoji anywhere,
 * so the shape is vector geometry with the same silhouette: a tall star with
 * concave edges and a small companion star beside it.
 */

type SparkleProps = {
  size?: number;
  /** Fills the current text color, so it inherits from whatever holds it. */
  className?: string;
};

export function Sparkle({ size = 16, className }: SparkleProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M13 2.5c.95 5.9 4.9 9.85 10.8 10.8-5.9.95-9.85 4.9-10.8 10.8-.95-5.9-4.9-9.85-10.8-10.8C8.1 12.35 12.05 8.4 13 2.5Z"
        fill="currentColor"
      />
      <path
        d="M24 19.5c.5 3.1 2.6 5.2 5.7 5.7-3.1.5-5.2 2.6-5.7 5.7-.5-3.1-2.6-5.2-5.7-5.7 3.1-.5 5.2-2.6 5.7-5.7Z"
        fill="currentColor"
        opacity={0.85}
      />
    </svg>
  );
}