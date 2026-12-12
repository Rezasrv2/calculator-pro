export function MoonlitBackdrop({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 800 320"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <defs>
        <linearGradient id="nightSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#07122B" />
          <stop offset="55%" stopColor="#0B224B" />
          <stop offset="100%" stopColor="#060B18" />
        </linearGradient>
        <radialGradient id="moonGlow" cx="38%" cy="28%" r="28%">
          <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.95" />
          <stop offset="20%" stopColor="#93C5FD" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#1E3A8A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ridgeFar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#09132B" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="ridgeNear" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#172554" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#050914" stopOpacity="1" />
        </linearGradient>
      </defs>
      <rect width="800" height="320" fill="url(#nightSky)" />
      <rect width="800" height="320" fill="url(#moonGlow)" />
      <circle cx="304" cy="86" r="32" fill="#F8FAFC" opacity="0.92" />
      <circle cx="294" cy="78" r="7" fill="#CBD5E1" opacity="0.45" />
      <circle cx="315" cy="97" r="5" fill="#CBD5E1" opacity="0.35" />
      {/* Subtle stars */}
      <g fill="#E2E8F0" opacity="0.65">
        <circle cx="95" cy="48" r="1.1" />
        <circle cx="310" cy="38" r="1.4" />
        <circle cx="445" cy="52" r="1" />
        <circle cx="560" cy="30" r="1.3" />
        <circle cx="670" cy="64" r="1.1" />
        <circle cx="725" cy="40" r="1.5" />
        <circle cx="380" cy="82" r="0.9" />
        <circle cx="615" cy="92" r="1" />
      </g>
      {/* Distant alpine peaks */}
      <path
        d="M0 245 L115 168 L205 210 L325 128 L435 198 L555 118 L675 186 L800 136 L800 320 L0 320 Z"
        fill="url(#ridgeFar)"
      />
      {/* Highlighted snow ridge */}
      <path
        d="M325 128 L352 165 L322 156 L305 178 Z M555 118 L585 162 L552 152 L532 174 Z"
        fill="#93C5FD"
        opacity="0.32"
      />
      {/* Foreground ridge */}
      <path
        d="M0 272 L85 215 L195 256 L295 202 L410 264 L520 205 L645 258 L740 212 L800 245 L800 320 L0 320 Z"
        fill="url(#ridgeNear)"
      />
      {/* Bottom scrim for high numeral contrast */}
      <rect y="200" width="800" height="120" fill="#060B18" opacity="0.42" />
    </svg>
  );
}
