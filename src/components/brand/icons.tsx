/**
 * Interface icons, drawn here rather than pulled from a package.
 *
 * Same rule as the peach: the brand is vector geometry, there is no icon
 * dependency, and nothing renders an emoji. Every icon inherits the text color
 * of whatever holds it, and every one is marked decorative because the label
 * next to it carries the meaning.
 */

type IconProps = {
  size?: number;
  className?: string;
};

function Frame({ size, className, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/**
 * The mark on a notice published without a photograph.
 *
 * Drawn rather than typed, for the same reason as every icon here: nothing in
 * this interface is an emoji, and a symbol character would also have been the one
 * place on the site with a different visual language from the rest.
 *
 * A frame with a corner folded and a stroke through it, which reads as "a picture
 * is not here" without saying anything about why. It carries no meaning of its
 * own: the label beside it is what names the state, and the icon is decorative.
 */
export function NoPhotoIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <path d="M3.8 7.4h5l1.4-2h3.6l1.4 2h5v11.2H3.8z" />
      <path d="M4.5 18.2 20 4.4" />
    </Frame>
  );
}

export function HomeIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <path d="M3.5 10.5 12 3.5l8.5 7" />
      <path d="M5.5 9.5V20h13V9.5" />
      <path d="M9.8 20v-5.4h4.4V20" />
    </Frame>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <circle cx="10.6" cy="10.6" r="6.1" />
      <path d="m15.2 15.2 4.6 4.6" />
    </Frame>
  );
}

export function FoundIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <circle cx="12" cy="12" r="8.4" />
      <path d="m8.2 12.3 2.7 2.7 5-5.4" />
    </Frame>
  );
}

export function PinIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <path d="M12 21c4.2-4.3 6.4-7.7 6.4-10.4a6.4 6.4 0 1 0-12.8 0C5.6 13.3 7.8 16.7 12 21Z" />
      <circle cx="12" cy="10.4" r="2.3" />
    </Frame>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <path d="M12 5.4v13.2" />
      <path d="M5.4 12h13.2" />
    </Frame>
  );
}

export function InstagramIcon({ size = 18, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" />
      <circle cx="12" cy="12" r="4.1" />
      <circle cx="17.1" cy="6.9" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}