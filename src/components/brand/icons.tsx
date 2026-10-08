type IconProps = {
  size?: number;
  className?: string;
};

function Frame({
  size,
  className,
  children,
}: IconProps & { children: React.ReactNode }) {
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

export function NoPhotoIcon(props: IconProps) {
  return (
    <Frame {...props}>
      <path d="M3.8 7.4h5l1.4-2h3.6l1.4 2h5v11.2H3.8z" />
      <path d="M4.5 18.2 20 4.4" />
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

export function GithubIcon({ size = 18, className }: IconProps) {
  return (
    <Frame size={size} className={className}>
      <path d="M12 3.5a8 8 0 0 0-2.5 15.6c.4.1.5-.2.5-.4v-1.5c-2.2.5-2.7-1-2.7-1-.4-.9-.9-1.2-.9-1.2-.7-.5.1-.5.1-.5.8.1 1.2.8 1.2.8.7 1.3 1.9.9 2.4.7.1-.6.3-1 .5-1.2-1.8-.2-3.6-.9-3.6-4 0-.9.3-1.6.8-2.2-.1-.2-.3-1 0-2.1 0 0 .7-.2 2.2.8a7.6 7.6 0 0 1 4 0c1.5-1 2.2-.8 2.2-.8.3 1.1.1 1.9 0 2.1.5.6.8 1.3.8 2.2 0 3.1-1.8 3.8-3.6 4 .3.3.6.8.6 1.6v2.3c0 .2.1.5.5.4A8 8 0 0 0 12 3.5Z" />
    </Frame>
  );
}