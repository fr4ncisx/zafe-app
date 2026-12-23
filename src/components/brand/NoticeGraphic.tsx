export function NoticeGraphic({ className = "size-24" }: Readonly<{ className?: string }>) {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <circle cx="48" cy="48" r="44" fill="var(--color-found-soft)" />
      <rect
        x="24"
        y="18"
        width="48"
        height="60"
        rx="10"
        fill="#ffffff"
        stroke="var(--color-border-control)"
        strokeWidth="2.5"
      />
      <rect x="33" y="29" width="30" height="18" rx="4" fill="var(--color-found-soft)" />
      <circle cx="41" cy="37" r="3" fill="var(--color-leaf)" />
      <path
        d="M34 45l8-7 6 5 5-4 9 6"
        stroke="var(--color-primary)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="33" y="54" width="24" height="4" rx="2" fill="var(--color-primary)" />
      <rect x="33" y="62" width="30" height="3.5" rx="1.75" fill="var(--color-border-control)" opacity="0.7" />
      <rect x="33" y="68.5" width="19" height="3.5" rx="1.75" fill="var(--color-border-control)" opacity="0.5" />
      <circle cx="71" cy="24" r="10" fill="var(--color-primary)" stroke="#ffffff" strokeWidth="2.5" />
      <path
        d="M67.5 24.5l2.5 2.5 4.5-5"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
