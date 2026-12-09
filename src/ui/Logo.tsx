export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="mark">
      <circle cx="16" cy="16" r="14.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="20.2" cy="10.2" r="2.6" fill="var(--terra)" />
      <path d="M10.4 8.2 11 10 12.8 10.6 11 11.2 10.4 13 9.8 11.2 8 10.6 9.8 10Z" fill="var(--terra)" opacity=".85" />
      <path
        d="M5.6 19.8 C8.3 16.2 10.5 13.7 13.3 13.7 C15.4 13.7 16.6 15.5 18 16.7 C19.4 15.4 20.6 14.9 22 15.4 C23.8 16 25 17.9 26.4 19.8 Z"
        fill="currentColor"
        opacity=".92"
      />
      <path d="M6.2 22.4 Q11 20.9 16 22.4 T25.8 22.4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity=".75" />
      <path d="M9.5 25.2 Q12.8 24.1 16 25.2 T22.5 25.2" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity=".45" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="logo">
      <Mark />
      <span className="logo-text">
        <b>词屿</b>
        {!compact && <small>WordIsle</small>}
      </span>
    </span>
  );
}
