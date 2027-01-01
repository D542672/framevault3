interface SourceLogoProps {
  sourceId: string;
  size?: number;
}

export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="2" y="2" width="28" height="28" rx="7" fill="#181B22" stroke="#E5A00D" strokeWidth="1.5" />
      <path d="M12 10L23 16L12 22V10Z" fill="#E5A00D" />
    </svg>
  );
}

export function SourceLogo({ sourceId, size = 36 }: SourceLogoProps) {
  if (sourceId === 'pornhub') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="40" height="40" rx="10" fill="#1F190D" stroke="#F59E0B" strokeOpacity="0.45" />
        <text
          x="20"
          y="25"
          textAnchor="middle"
          fill="#F59E0B"
          fontSize="14"
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="-0.5"
        >
          PH
        </text>
      </svg>
    );
  }

  if (sourceId === 'xvideos') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="40" height="40" rx="10" fill="#211012" stroke="#DC2626" strokeOpacity="0.45" />
        <text
          x="20"
          y="25"
          textAnchor="middle"
          fill="#EF4444"
          fontSize="14"
          fontWeight="700"
          fontFamily="Plus Jakarta Sans, sans-serif"
          letterSpacing="-0.5"
        >
          XV
        </text>
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="40" height="40" rx="10" fill="#1B1F27" stroke="rgba(255,255,255,0.16)" />
      <circle cx="20" cy="20" r="8" stroke="#9CA3AF" strokeWidth="1.5" />
    </svg>
  );
}
