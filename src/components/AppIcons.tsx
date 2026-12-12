import { SVGProps, useId } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

// Exact polar-symmetrical 8-tooth precision CNC gear path centered at (16, 16)
const SETTINGS_GEAR_PATH = (() => {
  const cx = 16;
  const cy = 16;
  const rIn = 9.35;
  const rOut = 12.65;
  const cmds: string[] = [];
  for (let k = 0; k < 8; k++) {
    const base = k * 45 - 90;
    const vertices: Array<[number, number]> = [
      [base - 15, rIn],
      [base - 8.5, rOut],
      [base + 8.5, rOut],
      [base + 15, rIn],
    ];
    for (const [deg, r] of vertices) {
      const rad = (deg * Math.PI) / 180;
      const x = (cx + r * Math.cos(rad)).toFixed(2);
      const y = (cy + r * Math.sin(rad)).toFixed(2);
      cmds.push(`${cmds.length === 0 ? 'M' : 'L'}${x} ${y}`);
    }
  }
  return `${cmds.join(' ')} Z`;
})();

export function IconCalculator({ className = 'w-5 h-5', ...props }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <defs>
        <linearGradient id={`${uid}-body`} x1="4" y1="2" x2="28" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" />
          <stop offset="50%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
        <linearGradient id={`${uid}-screen`} x1="8" y1="6" x2="24" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <rect x="4.5" y="2.5" width="23" height="27" rx="6" fill={`url(#${uid}-body)`} stroke="#BFDBFE" strokeOpacity="0.55" strokeWidth="1.2" />
      <rect x="8" y="6" width="16" height="6" rx="2.2" fill={`url(#${uid}-screen)`} />
      <g fill="#FFFFFF" fillOpacity="0.94">
        <rect x="8" y="14.6" width="4.2" height="3.4" rx="1.1" />
        <rect x="13.9" y="14.6" width="4.2" height="3.4" rx="1.1" />
        <rect x="19.8" y="14.6" width="4.2" height="3.4" rx="1.1" fill="#FDE047" />
        <rect x="8" y="19.6" width="4.2" height="3.4" rx="1.1" />
        <rect x="13.9" y="19.6" width="4.2" height="3.4" rx="1.1" />
        <rect x="19.8" y="19.6" width="4.2" height="6.6" rx="1.2" fill="#38BDF8" />
        <rect x="8" y="24.4" width="10.1" height="1.8" rx="0.9" fillOpacity="0.78" />
      </g>
    </svg>
  );
}

export function IconScientific({ className = 'w-5 h-5', ...props }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <defs>
        <linearGradient id={`${uid}-orbit`} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="12.5" fill="#0F172A" fillOpacity="0.35" stroke={`url(#${uid}-orbit)`} strokeWidth="1.4" strokeOpacity="0.55" />
      <ellipse cx="16" cy="16" rx="11.5" ry="4.6" transform="rotate(-35 16 16)" stroke="#38BDF8" strokeWidth="1.8" />
      <ellipse cx="16" cy="16" rx="11.5" ry="4.6" transform="rotate(35 16 16)" stroke="#818CF8" strokeWidth="1.8" />
      <circle cx="16" cy="16" r="3" fill="#F8FAFC" stroke="#38BDF8" strokeWidth="1.4" />
      <circle cx="24.5" cy="9.5" r="1.4" fill="#FDE047" />
    </svg>
  );
}

export function IconGraphing({ className = 'w-5 h-5', ...props }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <defs>
        <linearGradient id={`${uid}-curve`} x1="4" y1="24" x2="28" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <rect x="3.5" y="4.5" width="25" height="23" rx="5" fill="#0B1328" stroke="#475569" strokeOpacity="0.7" strokeWidth="1.2" />
      <path d="M6 21.5H26M11 7V25" stroke="#64748B" strokeWidth="1.15" strokeLinecap="round" strokeDasharray="2 2" />
      <path d="M5.5 23C9.5 23 11 9 16 14C20.5 18.5 22 8 26.5 8.5" stroke={`url(#${uid}-curve)`} strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="16" cy="14" r="2.2" fill="#FDE047" />
    </svg>
  );
}

export function IconEquations({ className = 'w-5 h-5', ...props }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <defs>
        <linearGradient id={`${uid}-bg`} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      <rect x="3.5" y="3.5" width="25" height="25" rx="6.5" fill={`url(#${uid}-bg)`} fillOpacity="0.25" stroke="#818CF8" strokeWidth="1.4" />
      <path d="M9 12L15 20.5M15 12L9 20.5" stroke="#F8FAFC" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M18.2 14.2H24.2M18.2 18.4H24.2" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M13.5 9.5C15.2 7.4 16.8 7.4 18.2 9.5" stroke="#FDE047" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Unmistakable AI Neural Star Emblem for Math AI
 */
export function IconMathAi({ className = 'w-5 h-5', ...props }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <defs>
        <linearGradient id={`${uid}-frame`} x1="3" y1="3" x2="29" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0B1328" />
        </linearGradient>
        <linearGradient id={`${uid}-border`} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="55%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id={`${uid}-star`} x1="7" y1="6" x2="23" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F2FE" />
          <stop offset="45%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>
      {/* Precision beveled AI housing */}
      <rect x="3" y="3" width="26" height="26" rx="7.5" fill={`url(#${uid}-frame)`} stroke={`url(#${uid}-border)`} strokeWidth="1.5" />
      {/* Subtle neural circuit traces */}
      <path d="M8.5 8.5L12 12M23.5 23.5L19.5 19.5M8.5 23.5L11.5 20.5" stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="8" cy="8" r="1.4" fill="#38BDF8" />
      <circle cx="8" cy="24" r="1.4" fill="#818CF8" />
      {/* Primary 4-point Gemini AI intelligence star */}
      <path
        d="M15 6.2C15.95 11.4 19.1 14.55 24.3 15.5C19.1 16.45 15.95 19.6 15 24.8C14.05 19.6 10.9 16.45 5.7 15.5C10.9 14.55 14.05 11.4 15 6.2Z"
        fill={`url(#${uid}-star)`}
        stroke="#E0F2FE"
        strokeOpacity="0.7"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      {/* Secondary AI companion spark */}
      <path
        d="M23.4 6.2C23.85 8.2 25.1 9.45 27.1 9.9C25.1 10.35 23.85 11.6 23.4 13.6C22.95 11.6 21.7 10.35 19.7 9.9C21.7 9.45 22.95 8.2 23.4 6.2Z"
        fill="#FBBF24"
      />
      {/* Crisp core lens */}
      <circle cx="15" cy="15.5" r="2.1" fill="#FFFFFF" fillOpacity="0.95" />
    </svg>
  );
}

export function IconMatrix({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <path d="M9 5.5H6V26.5H9M23 5.5H26V26.5H23" stroke="#818CF8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="10.5" y="9" width="4.2" height="4.2" rx="1" fill="#38BDF8" />
      <rect x="17.3" y="9" width="4.2" height="4.2" rx="1" fill="#E2E8F0" fillOpacity="0.9" />
      <rect x="10.5" y="14.5" width="4.2" height="4.2" rx="1" fill="#E2E8F0" fillOpacity="0.9" />
      <rect x="17.3" y="14.5" width="4.2" height="4.2" rx="1" fill="#34D399" />
      <rect x="10.5" y="20" width="4.2" height="4.2" rx="1" fill="#FBBF24" />
      <rect x="17.3" y="20" width="4.2" height="4.2" rx="1" fill="#38BDF8" />
    </svg>
  );
}

export function IconStats({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <rect x="5" y="17" width="4.8" height="10" rx="1.6" fill="#38BDF8" />
      <rect x="11.8" y="11" width="4.8" height="16" rx="1.6" fill="#34D399" />
      <rect x="18.6" y="7" width="4.8" height="20" rx="1.6" fill="#60A5FA" />
      <path d="M6.5 13.5L14 8.5L21 5.5L27 9" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="27" cy="9" r="2" fill="#FBBF24" />
    </svg>
  );
}

export function IconHistory({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <circle cx="16" cy="16" r="10.8" fill="#0F172A" fillOpacity="0.4" stroke="#60A5FA" strokeWidth="2" strokeDasharray="50 11" />
      <path d="M6.5 11.2L5 15.5L9.2 15" stroke="#38BDF8" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16 10.2V16.2L20.5 19" stroke="#F8FAFC" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Symmetrical Precision-Machined 8-Tooth Settings Gear
 */
export function IconSettings({ className = 'w-5 h-5', ...props }: IconProps) {
  const uid = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <defs>
        <linearGradient id={`${uid}-gear`} x1="5" y1="5" x2="27" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="50%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#475569" />
        </linearGradient>
        <linearGradient id={`${uid}-hub`} x1="11" y1="11" x2="21" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      <path
        d={SETTINGS_GEAR_PATH}
        fill={`url(#${uid}-gear)`}
        fillOpacity="0.28"
        stroke={`url(#${uid}-gear)`}
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="6.1" fill="#0F172A" fillOpacity="0.72" stroke="#CBD5E1" strokeOpacity="0.6" strokeWidth="1.2" />
      <circle cx="16" cy="16" r="3.2" fill={`url(#${uid}-hub)`} stroke="#E0F2FE" strokeOpacity="0.8" strokeWidth="0.9" />
    </svg>
  );
}

export function IconUnits({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <path d="M6 11H25M21 7L25.5 11L21 15" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M26 21H7M11 17L6.5 21L11 25" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconPhysics({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <ellipse cx="16" cy="16" rx="12" ry="5" stroke="#38BDF8" strokeWidth="1.7" />
      <ellipse cx="16" cy="16" rx="12" ry="5" transform="rotate(60 16 16)" stroke="#A78BFA" strokeWidth="1.7" />
      <ellipse cx="16" cy="16" rx="12" ry="5" transform="rotate(120 16 16)" stroke="#34D399" strokeWidth="1.7" />
      <circle cx="16" cy="16" r="2.8" fill="#FDE047" />
    </svg>
  );
}

export function IconToolsHub({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <rect x="4" y="4" width="10" height="10" rx="3.2" fill="#3B82F6" stroke="#93C5FD" strokeOpacity="0.45" />
      <rect x="18" y="4" width="10" height="10" rx="3.2" fill="#10B981" stroke="#6EE7B7" strokeOpacity="0.45" />
      <rect x="4" y="18" width="10" height="10" rx="3.2" fill="#F59E0B" stroke="#FDE68A" strokeOpacity="0.45" />
      <rect x="18" y="18" width="10" height="10" rx="3.2" fill="#6366F1" stroke="#A5B4FC" strokeOpacity="0.45" />
    </svg>
  );
}

export function IconCalculus({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <path d="M21 6.5C19 5.5 17 7 16.5 11L15 21C14.5 25 12.5 26.5 10.5 25.5" stroke="#38BDF8" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M9 17.5H23" stroke="#FBBF24" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="2 2" />
    </svg>
  );
}

export function IconProgrammer({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <rect x="4" y="5" width="24" height="22" rx="4.5" fill="#064E3B" fillOpacity="0.5" stroke="#34D399" strokeWidth="1.5" />
      <path d="M11 12L7.5 16L11 20M21 12L24.5 16L21 20M17.5 11L14.5 21" stroke="#6EE7B7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconGeometry({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <polygon points="16,5 27,25 5,25" fill="#06B6D4" fillOpacity="0.22" stroke="#22D3EE" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="16" cy="18.5" r="4" stroke="#FDE047" strokeWidth="1.6" />
    </svg>
  );
}

export function IconGeometry3D({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <polygon points="16,4 27,10.5 27,21.5 16,28 5,21.5 5,10.5" fill="#3B82F6" fillOpacity="0.18" stroke="#60A5FA" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M5 10.5L16 16.5L27 10.5M16 16.5V28" stroke="#93C5FD" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

export function IconFinance({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <circle cx="16" cy="16" r="11.5" fill="#D97706" fillOpacity="0.22" stroke="#FBBF24" strokeWidth="1.8" />
      <path d="M16 8.5V23.5M19.5 12C19.5 10.4 18 9.5 16 9.5C13.8 9.5 12.5 10.6 12.5 12.2C12.5 15.8 19.8 14.8 19.8 18.8C19.8 20.6 18.2 21.8 16 21.8C13.7 21.8 12.2 20.6 12.2 19" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function IconFractions({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <rect x="11" y="5" width="10" height="7" rx="2" fill="#3B82F6" fillOpacity="0.35" stroke="#60A5FA" strokeWidth="1.6" />
      <path d="M6.5 16H25.5" stroke="#F8FAFC" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="11" y="20" width="10" height="7" rx="2" fill="#38BDF8" fillOpacity="0.35" stroke="#38BDF8" strokeWidth="1.6" />
    </svg>
  );
}

export function IconPrimes({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <path d="M11 6L9 26M23 6L21 26M6 12H26M5 20H25" stroke="#60A5FA" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function IconTrigonometry({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <path d="M6 24V7L26 24H6Z" fill="#A855F7" fillOpacity="0.2" stroke="#C084FC" strokeWidth="2" strokeLinejoin="round" />
      <path d="M6 19.5H10.5V24" stroke="#FDE047" strokeWidth="1.6" />
    </svg>
  );
}

export function IconVectors({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <path d="M7 24L23 8M23 8H15M23 8V16" stroke="#EC4899" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7 24H25M17 20L25 24L17 28" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconElectrical({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <path d="M17.5 4L8 17.5H15.5L14 28L24 14.5H16.5L17.5 4Z" fill="#F59E0B" fillOpacity="0.3" stroke="#FBBF24" strokeWidth="1.9" strokeLinejoin="round" />
    </svg>
  );
}

export function IconDate({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <rect x="4.5" y="6.5" width="23" height="20" rx="4.5" fill="#F43F5E" fillOpacity="0.18" stroke="#FB7185" strokeWidth="1.7" />
      <path d="M10.5 4V8.5M21.5 4V8.5M5 12.5H27" stroke="#FDA4AF" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="10" y="16.5" width="4" height="4" rx="1" fill="#FB7185" />
      <rect x="18" y="16.5" width="4" height="4" rx="1" fill="#FDE047" />
    </svg>
  );
}

export function IconTime({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true" {...props}>
      <circle cx="16" cy="16" r="11" fill="#334155" fillOpacity="0.35" stroke="#94A3B8" strokeWidth="1.8" />
      <path d="M16 9.5V16.5L21 19" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
