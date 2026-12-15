export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="shrink-0">
      <rect width="40" height="40" rx="14" fill="var(--md-primary)" />
      <path d="M13 27 L20 11 L27 27 M16.5 21h7" stroke="var(--md-on-primary)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}
