import { useId, useState } from 'react';
import type { GameId } from '../../shared/types/domain';

interface CraftIconProps {
  size?: number;
  className?: string;
}

export const BRAND_LOGO_URL = '/src/assets/images/boardgames_gaming_logo_1796811836166.jpg';

export function BrandGameLogo({ size = 38, className = '' }: CraftIconProps) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="bgl-fallback" cx="50%" cy="50%" r="65%">
            <stop offset="0%" stopColor="#EC4899" />
            <stop offset="45%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#0E1662" />
          </radialGradient>
        </defs>
        <rect width="64" height="64" rx="15" fill="url(#bgl-fallback)" />
        {/* Large Fanned Playing Cards Behind */}
        <rect x="11" y="10" width="18" height="26" rx="2.5" transform="rotate(-14 11 10)" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
        <rect x="23" y="7" width="19" height="27" rx="2.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
        <rect x="35" y="10" width="18" height="26" rx="2.5" transform="rotate(14 35 10)" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
        {/* Colorful Ludo Board */}
        <polygon points="8,47 32,39 54,47 30,57" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1" />
        <polygon points="12,47 24,43 32,46 20,50" fill="#EF4444" />
        <polygon points="30,45 42,42 50,46 38,49" fill="#22C55E" />
        <polygon points="20,50 32,46 40,50 28,54" fill="#3B82F6" />
        {/* White Chess Knight & Black Chess King */}
        <path
          d="M21 44H33V41H21V44ZM23 40C24 35 26 33 28 31C26 31 23 31 21 30C20 29 20 27 21 26L27 20L30 22C34 23 35 27 34 32C34 36 32 39 31 40H23Z"
          fill="#F8FAFC"
          stroke="#475569"
          strokeWidth="0.9"
        />
        <path d="M36 43H43L41 25H38L36 43Z" fill="#0F172A" stroke="#94A3B8" strokeWidth="0.9" />
        <circle cx="39.5" cy="23" r="2.2" fill="#0F172A" stroke="#94A3B8" strokeWidth="0.8" />
        {/* Carrom Striker + Red Queen */}
        <circle cx="49" cy="46" r="6" fill="#C2713A" stroke="#78350F" strokeWidth="1" />
        <circle cx="53" cy="50" r="4" fill="#E11D48" stroke="#881337" strokeWidth="1" />
      </svg>
    );
  }

  return (
    <img
      src={BRAND_LOGO_URL}
      alt="BoardGames logo"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`rounded-[22%] object-cover ring-1 ring-white/25 shadow-md shadow-indigo-950/40 bg-[#0e1662] select-none shrink-0 ${className}`}
    />
  );
}

export function CraftHomeEmblem({ size = 28, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-roof`} x1="6" y1="6" x2="34" y2="20" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38BDF8" />
          <stop offset="1" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id={`${uid}-wall`} x1="9" y1="18" x2="31" y2="35" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFBEB" />
          <stop offset="1" stopColor="#E2E8F0" />
        </linearGradient>
      </defs>
      {/* Sculpted House Body */}
      <path
        d="M9 19V32.5C9 34.157 10.343 35.5 12 35.5H28C29.657 35.5 31 34.157 31 32.5V19L20 10.5L9 19Z"
        fill={`url(#${uid}-wall)`}
        stroke="#475569"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Vibrant Playful Roof */}
      <path
        d="M4.5 19.2L18.4 7.8C19.33 7.04 20.67 7.04 21.6 7.8L35.5 19.2C36.35 19.9 35.85 21.3 34.75 21.3H32.2L20 11.4L7.8 21.3H5.25C4.15 21.3 3.65 19.9 4.5 19.2Z"
        fill={`url(#${uid}-roof)`}
        stroke="#1E40AF"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Warm Golden Arch Door */}
      <path
        d="M15.8 35.5V26.2C15.8 23.88 17.68 22 20 22C22.32 22 24.2 23.88 24.2 26.2V35.5H15.8Z"
        fill="#F59E0B"
        stroke="#92400E"
        strokeWidth="1.2"
      />
      <circle cx="20" cy="16.2" r="2.2" fill="#FDE047" stroke="#92400E" strokeWidth="0.8" />
    </svg>
  );
}

export function CraftCrownCrest({ size = 28, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-bg`} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2563EB" />
          <stop offset="1" stopColor="#4338CA" />
        </linearGradient>
        <linearGradient id={`${uid}-gold`} x1="10" y1="11" x2="30" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FEF08A" />
          <stop offset="0.5" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="36" height="36" rx="11" fill={`url(#${uid}-bg)`} stroke="#1E3A8A" strokeWidth="1.5" />
      <path d="M5 10C5 6.686 7.686 4 11 4H29C32.314 4 35 6.686 35 10V11C28 14 12 14 5 11V10Z" fill="white" fillOpacity="0.14" />
      <path d="M9 26.5L7.5 14.5L14.5 19.5L20 11.5L25.5 19.5L32.5 14.5L31 26.5H9Z" fill={`url(#${uid}-gold)`} stroke="#92400E" strokeWidth="1.2" strokeLinejoin="round" />
      <rect x="9" y="27.5" width="22" height="3.2" rx="1.6" fill="#FDE047" stroke="#92400E" strokeWidth="1" />
      <circle cx="20" cy="10.5" r="2" fill="#FEF08A" />
      <circle cx="7.5" cy="13.5" r="1.6" fill="#FDE047" />
      <circle cx="32.5" cy="13.5" r="1.6" fill="#FDE047" />
      <circle cx="20" cy="22.5" r="1.7" fill="#E11D48" />
    </svg>
  );
}

export function CraftLudoEmblem({ size = 28, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-die`} x1="6" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#F1F5F9" />
        </linearGradient>
        <linearGradient id={`${uid}-pawn`} x1="23" y1="15" x2="34" y2="35" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FB7185" />
          <stop offset="1" stopColor="#BE123C" />
        </linearGradient>
      </defs>
      <rect x="4" y="6" width="24" height="24" rx="7" fill={`url(#${uid}-die)`} stroke="#CBD5E1" strokeWidth="1.5" />
      <rect x="4" y="25" width="24" height="5" rx="3" fill="#CBD5E1" fillOpacity="0.45" />
      <circle cx="11" cy="13" r="2.2" fill="#E11D48" />
      <circle cx="21" cy="13" r="2.2" fill="#2563EB" />
      <circle cx="16" cy="18" r="2.2" fill="#F59E0B" />
      <circle cx="11" cy="23" r="2.2" fill="#16A34A" />
      <circle cx="21" cy="23" r="2.2" fill="#E11D48" />
      {/* Foreground Glossy Pawn */}
      <path d="M29 18C26.4 18 24.5 20.1 24.5 22.5C24.5 24 25.3 25.2 26.4 25.9L23.5 34.5H34.5L31.6 25.9C32.7 25.2 33.5 24 33.5 22.5C33.5 20.1 31.6 18 29 18Z" fill={`url(#${uid}-pawn)`} stroke="#881337" strokeWidth="1.3" strokeLinejoin="round" />
      <circle cx="27.8" cy="21" r="1.2" fill="white" fillOpacity="0.55" />
    </svg>
  );
}

export function CraftChessEmblem({ size = 28, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-wood`} x1="5" y1="5" x2="35" y2="35" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F46E5" />
          <stop offset="1" stopColor="#1E1B4B" />
        </linearGradient>
        <linearGradient id={`${uid}-ivory`} x1="12" y1="8" x2="29" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FEFCE8" />
          <stop offset="1" stopColor="#FDE68A" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="17" fill={`url(#${uid}-wood)`} stroke="#312E81" strokeWidth="1.5" />
      <circle cx="20" cy="20" r="14.2" stroke="#FCD34D" strokeOpacity="0.35" strokeWidth="1" />
      {/* Carved Knight Silhouette */}
      <path
        d="M14 29.5H27.5V27H14V29.5ZM15.5 26C16.2 22 18 20.5 20 19.2C18.3 19.4 16 19.8 14.5 19.3C13.6 19 13.3 17.8 14 16.9L18.2 11.4L19.5 9.2L22 11.1C25.2 12.1 27.6 15.1 27.6 19.2C27.6 22.3 26.2 24.4 25.5 26H15.5Z"
        fill={`url(#${uid}-ivory)`}
        stroke="#78350F"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="19" cy="14.5" r="1" fill="#312E81" />
    </svg>
  );
}

export function CraftCarromEmblem({ size = 28, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-frame`} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#B45309" />
          <stop offset="1" stopColor="#78350F" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="34" height="34" rx="9" fill={`url(#${uid}-frame)`} stroke="#451A03" strokeWidth="1.5" />
      <rect x="6.5" y="6.5" width="27" height="27" rx="5.5" fill="#FEF3C7" stroke="#92400E" strokeWidth="1" />
      <circle cx="9.5" cy="9.5" r="2" fill="#1E293B" />
      <circle cx="30.5" cy="9.5" r="2" fill="#1E293B" />
      <circle cx="9.5" cy="30.5" r="2" fill="#1E293B" />
      <circle cx="30.5" cy="30.5" r="2" fill="#1E293B" />
      {/* Center Rosette & Red Queen + Striker */}
      <circle cx="20" cy="20" r="6.5" stroke="#D97706" strokeWidth="1.2" strokeDasharray="2 2" />
      <circle cx="20" cy="19" r="4.2" fill="#E11D48" stroke="#881337" strokeWidth="1.2" />
      <circle cx="18.8" cy="17.8" r="1.2" fill="white" fillOpacity="0.55" />
      <circle cx="25.5" cy="25.5" r="4.6" fill="#38BDF8" stroke="#0369A1" strokeWidth="1.3" />
      <circle cx="25.5" cy="25.5" r="2" fill="#E0F2FE" />
    </svg>
  );
}

export function CraftConnect4Emblem({ size = 28, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-rack`} x1="4" y1="6" x2="36" y2="34" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2563EB" />
          <stop offset="1" stopColor="#1D4ED8" />
        </linearGradient>
      </defs>
      <rect x="3" y="6" width="34" height="28" rx="7" fill={`url(#${uid}-rack)`} stroke="#1E40AF" strokeWidth="1.5" />
      <circle cx="11" cy="14" r="3.6" fill="#F8FAFC" />
      <circle cx="20" cy="14" r="3.6" fill="#FACC15" stroke="#CA8A04" strokeWidth="0.9" />
      <circle cx="29" cy="14" r="3.6" fill="#F8FAFC" />
      <circle cx="11" cy="25.5" r="3.6" fill="#F43F5E" stroke="#BE123C" strokeWidth="0.9" />
      <circle cx="20" cy="25.5" r="3.6" fill="#F43F5E" stroke="#BE123C" strokeWidth="0.9" />
      <circle cx="29" cy="25.5" r="3.6" fill="#FACC15" stroke="#CA8A04" strokeWidth="0.9" />
    </svg>
  );
}

export function CraftCheckersEmblem({ size = 28, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-board`} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#6D4C41" />
          <stop offset="1" stopColor="#3E2723" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="34" height="34" rx="8" fill={`url(#${uid}-board)`} stroke="#26150C" strokeWidth="1.4" />
      <rect x="6" y="6" width="14" height="14" rx="2" fill="#F5E6C8" />
      <rect x="20" y="20" width="14" height="14" rx="2" fill="#F5E6C8" />
      {/* Crimson King Piece */}
      <circle cx="14.5" cy="24" r="7.5" fill="#DC2626" stroke="#FEE2E2" strokeWidth="1.2" />
      <circle cx="14.5" cy="24" r="4.5" stroke="#FCA5A5" strokeOpacity="0.6" strokeWidth="1" />
      <path d="M11 25.5L11.8 22L13.5 23.5L14.5 21.3L15.5 23.5L17.2 22L18 25.5H11Z" fill="#FDE047" />
      {/* Obsidian Piece */}
      <circle cx="26" cy="14" r="7" fill="#0F172A" stroke="#94A3B8" strokeWidth="1.2" />
      <circle cx="26" cy="14" r="4" stroke="#64748B" strokeOpacity="0.65" strokeWidth="1" />
    </svg>
  );
}

export function CraftTicTacToeEmblem({ size = 28, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-tile`} x1="3" y1="3" x2="37" y2="37" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1E293B" />
          <stop offset="1" stopColor="#0F172A" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="34" height="34" rx="9" fill={`url(#${uid}-tile)`} stroke="#38BDF8" strokeOpacity="0.45" strokeWidth="1.4" />
      <path d="M15 7V33M25 7V33M7 15H33M7 25H33" stroke="#475569" strokeWidth="1.3" strokeLinecap="round" />
      {/* Glowing Crimson X */}
      <path d="M9.5 9.5L13 13M13 9.5L9.5 13" stroke="#FB7185" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M27 27L30.5 30.5M30.5 27L27 30.5" stroke="#FB7185" strokeWidth="2.4" strokeLinecap="round" />
      {/* Glowing Cyan O */}
      <circle cx="20" cy="20" r="3" stroke="#38BDF8" strokeWidth="2.3" />
      <circle cx="29" cy="11.2" r="2.2" stroke="#38BDF8" strokeWidth="2" />
    </svg>
  );
}

export function CraftGameEmblem({ gameId, size = 28, className = '' }: CraftIconProps & { gameId: GameId }) {
  if (gameId === 'ludo') return <CraftLudoEmblem size={size} className={className} />;
  if (gameId === 'chess') return <CraftChessEmblem size={size} className={className} />;
  if (gameId === 'carrom') return <CraftCarromEmblem size={size} className={className} />;
  if (gameId === 'connect4') return <CraftConnect4Emblem size={size} className={className} />;
  if (gameId === 'checkers') return <CraftCheckersEmblem size={size} className={className} />;
  return <CraftTicTacToeEmblem size={size} className={className} />;
}

export function CraftCoinEmblem({ size = 24, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-rim`} x1="4" y1="3" x2="28" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FDE047" />
          <stop offset="0.55" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="13" fill={`url(#${uid}-rim)`} stroke="#92400E" strokeWidth="1.4" />
      <circle cx="16" cy="16" r="9.5" fill="#FBBF24" stroke="#FEF08A" strokeWidth="1.1" />
      <path d="M16 10.2L17.6 13.7L21.4 14.1L18.5 16.6L19.3 20.4L16 18.4L12.7 20.4L13.5 16.6L10.6 14.1L14.4 13.7L16 10.2Z" fill="#FFFBEB" stroke="#B45309" strokeWidth="0.7" strokeLinejoin="round" />
    </svg>
  );
}

export function CraftTrophyEmblem({ size = 26, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-cup`} x1="10" y1="5" x2="26" y2="25" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FEF08A" />
          <stop offset="0.5" stopColor="#F59E0B" />
          <stop offset="1" stopColor="#B45309" />
        </linearGradient>
      </defs>
      <path d="M10 9H6.5C5.7 9 5 9.7 5 10.5C5 14 7.3 16.8 10.5 17.3" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M26 9H29.5C30.3 9 31 9.7 31 10.5C31 14 28.7 16.8 25.5 17.3" stroke="#D97706" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M10 6.5H26V14.5C26 19.2 22.4 22.5 18 22.5C13.6 22.5 10 19.2 10 14.5V6.5Z" fill={`url(#${uid}-cup)`} stroke="#92400E" strokeWidth="1.3" />
      <rect x="16" y="22.5" width="4" height="5" fill="#D97706" />
      <rect x="11" y="27" width="14" height="4" rx="1.8" fill="#B45309" stroke="#78350F" strokeWidth="1" />
      <path d="M18 10L19 12.2L21.4 12.5L19.6 14.1L20.1 16.5L18 15.3L15.9 16.5L16.4 14.1L14.6 12.5L17 12.2L18 10Z" fill="#FFFBEB" />
    </svg>
  );
}

export function CraftArenaEmblem({ size = 26, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-orb`} x1="5" y1="5" x2="31" y2="31" gradientUnits="userSpaceOnUse">
          <stop stopColor="#38BDF8" />
          <stop offset="1" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      <circle cx="18" cy="18" r="14.5" fill={`url(#${uid}-orb)`} stroke="#1D4ED8" strokeWidth="1.4" />
      <ellipse cx="18" cy="18" rx="6.5" ry="14" stroke="white" strokeOpacity="0.45" strokeWidth="1.2" />
      <path d="M4.5 18H31.5" stroke="white" strokeOpacity="0.45" strokeWidth="1.2" />
      <path d="M11 25L25 11M25 11H20.5M25 11V15.5" stroke="#FEF08A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="2.2" fill="#FDE047" />
    </svg>
  );
}

export function CraftFriendsEmblem({ size = 26, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-p1`} x1="6" y1="8" x2="18" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#34D399" />
          <stop offset="1" stopColor="#059669" />
        </linearGradient>
        <linearGradient id={`${uid}-p2`} x1="18" y1="8" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#60A5FA" />
          <stop offset="1" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      <circle cx="13" cy="13" r="4.5" fill={`url(#${uid}-p1)`} stroke="#065F46" strokeWidth="1.2" />
      <path d="M5.5 27.5C5.5 23 8.8 20 13 20C17.2 20 20.5 23 20.5 27.5H5.5Z" fill={`url(#${uid}-p1)`} stroke="#065F46" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="23.5" cy="12" r="4.5" fill={`url(#${uid}-p2)`} stroke="#1E3A8A" strokeWidth="1.2" />
      <path d="M16 27.5C16 22.8 19.3 19.5 23.5 19.5C27.7 19.5 31 22.8 31 27.5H16Z" fill={`url(#${uid}-p2)`} stroke="#1E3A8A" strokeWidth="1.2" strokeLinejoin="round" />
      <circle cx="18.2" cy="8.5" r="2" fill="#FBBF24" />
    </svg>
  );
}

export function CraftGiftChestEmblem({ size = 26, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-box`} x1="6" y1="12" x2="30" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#60A5FA" />
          <stop offset="1" stopColor="#2563EB" />
        </linearGradient>
      </defs>
      <rect x="6" y="14" width="24" height="16" rx="4" fill={`url(#${uid}-box)`} stroke="#1E40AF" strokeWidth="1.3" />
      <rect x="4.5" y="10" width="27" height="6" rx="2.5" fill="#3B82F6" stroke="#1E40AF" strokeWidth="1.3" />
      <rect x="15.5" y="10" width="5" height="20" fill="#FBBF24" stroke="#92400E" strokeWidth="0.9" />
      <path d="M18 10C15 10 12 8.2 12 6.2C12 4.8 13.3 4 14.7 4.5C16.2 5 17.5 7.4 18 10Z" fill="#FDE047" stroke="#92400E" strokeWidth="1" />
      <path d="M18 10C21 10 24 8.2 24 6.2C24 4.8 22.7 4 21.3 4.5C19.8 5 18.5 7.4 18 10Z" fill="#FDE047" stroke="#92400E" strokeWidth="1" />
    </svg>
  );
}

export function CraftAdReelEmblem({ size = 26, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-card`} x1="4" y1="6" x2="32" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FB923C" />
          <stop offset="1" stopColor="#E11D48" />
        </linearGradient>
      </defs>
      <rect x="4" y="7" width="28" height="22" rx="6" fill={`url(#${uid}-card)`} stroke="#9F1239" strokeWidth="1.4" />
      <circle cx="18" cy="18" r="7.5" fill="#FFFBEB" fillOpacity="0.92" />
      <path d="M16 14.2L22.2 18L16 21.8V14.2Z" fill="#E11D48" />
      <circle cx="29" cy="10" r="3.5" fill="#FDE047" stroke="#92400E" strokeWidth="1" />
    </svg>
  );
}

export function CraftSettingsEmblem({ size = 26, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-gear`} x1="6" y1="6" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#94A3B8" />
          <stop offset="1" stopColor="#475569" />
        </linearGradient>
      </defs>
      <path
        d="M15.4 4.5H20.6L21.5 8.2C22.4 8.5 23.2 9 23.9 9.6L27.4 8.2L30 12.7L27.2 15.2C27.4 16.1 27.5 17 27.5 18C27.5 19 27.4 19.9 27.2 20.8L30 23.3L27.4 27.8L23.9 26.4C23.2 27 22.4 27.5 21.5 27.8L20.6 31.5H15.4L14.5 27.8C13.6 27.5 12.8 27 12.1 26.4L8.6 27.8L6 23.3L8.8 20.8C8.6 19.9 8.5 19 8.5 18C8.5 17 8.6 16.1 8.8 15.2L6 12.7L8.6 8.2L12.1 9.6C12.8 9 13.6 8.5 14.5 8.2L15.4 4.5Z"
        fill={`url(#${uid}-gear)`}
        stroke="#334155"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="18" r="5.5" fill="#F8FAFC" stroke="#334155" strokeWidth="1.3" />
      <circle cx="18" cy="18" r="2.2" fill="#3B82F6" />
    </svg>
  );
}

export function CraftVsCrest({ size = 38, className = '' }: CraftIconProps) {
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-shield`} x1="6" y1="4" x2="38" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F43F5E" />
          <stop offset="0.55" stopColor="#E11D48" />
          <stop offset="1" stopColor="#9F1239" />
        </linearGradient>
        <linearGradient id={`${uid}-rim`} x1="6" y1="4" x2="38" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FEF08A" />
          <stop offset="1" stopColor="#D97706" />
        </linearGradient>
      </defs>
      {/* Crossed Sword Hilts behind Shield */}
      <path d="M8 36L36 8M36 36L8 8" stroke="#CBD5E1" strokeWidth="2.4" strokeLinecap="round" />
      {/* Sculpted Shield Body */}
      <path
        d="M22 4.5L36 10V21.5C36 30.2 29.8 36.7 22 39.5C14.2 36.7 8 30.2 8 21.5V10L22 4.5Z"
        fill={`url(#${uid}-shield)`}
        stroke={`url(#${uid}-rim)`}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <text
        x="22"
        y="26.2"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="13.5"
        fontWeight="900"
        fontFamily="Outfit, system-ui, sans-serif"
        letterSpacing="0.5"
      >
        VS
      </text>
    </svg>
  );
}
