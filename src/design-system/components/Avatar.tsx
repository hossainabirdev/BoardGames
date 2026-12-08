import { useId } from 'react';
import type { AvatarKey } from '../../shared/types/domain';

interface AvatarOption {
  key: AvatarKey;
  label: string;
  role: string;
  gradFrom: string;
  gradTo: string;
  borderHex: string;
  ringClass: string;
}

export const AVATAR_OPTIONS: readonly AvatarOption[] = [
  {
    key: 'royal_crown',
    label: 'Royal King',
    role: 'Ludo Sovereign',
    gradFrom: '#F59E0B',
    gradTo: '#92400E',
    borderHex: '#FEF08A',
    ringClass: 'border-amber-400 shadow-amber-500/25',
  },
  {
    key: 'obsidian_knight',
    label: 'Grandmaster',
    role: 'Chess Tactician',
    gradFrom: '#3B82F6',
    gradTo: '#1E3A8A',
    borderHex: '#93C5FD',
    ringClass: 'border-blue-400 shadow-blue-500/25',
  },
  {
    key: 'crimson_striker',
    label: 'Ace Striker',
    role: 'Carrom Champion',
    gradFrom: '#F43F5E',
    gradTo: '#881337',
    borderHex: '#FDA4AF',
    ringClass: 'border-rose-400 shadow-rose-500/25',
  },
  {
    key: 'emerald_dice',
    label: 'Lucky Ranger',
    role: 'Dice Master',
    gradFrom: '#10B981',
    gradTo: '#065F46',
    borderHex: '#6EE7B7',
    ringClass: 'border-emerald-400 shadow-emerald-500/25',
  },
  {
    key: 'sapphire_rook',
    label: 'Iron Bastion',
    role: 'Board Guardian',
    gradFrom: '#6366F1',
    gradTo: '#312E81',
    borderHex: '#A5B4FC',
    ringClass: 'border-indigo-400 shadow-indigo-500/25',
  },
  {
    key: 'golden_queen',
    label: 'Queen Empress',
    role: 'Royal Strategist',
    gradFrom: '#EC4899',
    gradTo: '#9D174D',
    borderHex: '#F9A8D4',
    ringClass: 'border-pink-400 shadow-pink-500/25',
  },
  {
    key: 'violet_falcon',
    label: 'Sky Falcon',
    role: 'Blitz Maverick',
    gradFrom: '#A855F7',
    gradTo: '#581C87',
    borderHex: '#D8B4FE',
    ringClass: 'border-violet-400 shadow-violet-500/25',
  },
  {
    key: 'slate_tiger',
    label: 'Apex Tiger',
    role: 'Arena Hunter',
    gradFrom: '#06B6D4',
    gradTo: '#155E75',
    borderHex: '#67E8F9',
    ringClass: 'border-cyan-400 shadow-cyan-500/25',
  },
];

function renderAvatarPortrait(key: AvatarKey) {
  switch (key) {
    case 'royal_crown':
      return (
        <g>
          {/* Royal Robe Shoulders */}
          <path d="M6.5 30C7.5 24.5 11.2 22.5 16 22.5C20.8 22.5 24.5 24.5 25.5 30H6.5Z" fill="#7C2D12" />
          <path d="M12.5 22.5L16 26.5L19.5 22.5" fill="#FEF08A" />
          {/* Character Face */}
          <circle cx="16" cy="16.5" r="5.5" fill="#FDE68A" />
          {/* Crown */}
          <path d="M10.5 12.2L9.5 7L13.2 9.8L16 6L18.8 9.8L22.5 7L21.5 12.2H10.5Z" fill="#FACC15" stroke="#92400E" strokeWidth="0.9" strokeLinejoin="round" />
          <circle cx="14" cy="16.2" r="0.85" fill="#1E293B" />
          <circle cx="18" cy="16.2" r="0.85" fill="#1E293B" />
          <path d="M13.6 18.8C14.8 19.7 17.2 19.7 18.4 18.8" stroke="#92400E" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      );
    case 'obsidian_knight':
      return (
        <g>
          {/* Knight Armor Pauldrons */}
          <path d="M6.5 30C7.5 24.5 11.2 22.5 16 22.5C20.8 22.5 24.5 24.5 25.5 30H6.5Z" fill="#0F172A" />
          {/* Crest Plume */}
          <path d="M16 5.5C19.5 6 21.5 8.5 21 11.5H12.5C12.5 8.2 14 6 16 5.5Z" fill="#60A5FA" />
          {/* Steel Helm */}
          <path d="M10.5 13C10.5 10 13 8.5 16 8.5C19 8.5 21.5 10 21.5 13V19.5C21.5 21.5 19 23 16 23C13 23 10.5 21.5 10.5 19.5V13Z" fill="#E2E8F0" stroke="#1E293B" strokeWidth="1" />
          {/* Glowing Visor Slit */}
          <rect x="12" y="14.2" width="8" height="2.4" rx="1.2" fill="#0F172A" />
          <circle cx="14.2" cy="15.4" r="0.8" fill="#38BDF8" />
          <circle cx="17.8" cy="15.4" r="0.8" fill="#38BDF8" />
        </g>
      );
    case 'crimson_striker':
      return (
        <g>
          {/* Jacket Collar */}
          <path d="M6.5 30C7.5 24.5 11.2 22.5 16 22.5C20.8 22.5 24.5 24.5 25.5 30H6.5Z" fill="#1E293B" />
          {/* Hair Back */}
          <path d="M9.5 15C9.5 9.5 12.2 7 16 7C19.8 7 22.5 9.5 22.5 15L21 12.5H11L9.5 15Z" fill="#0F172A" />
          {/* Face */}
          <circle cx="16" cy="16" r="5.3" fill="#FED7AA" />
          {/* Champion Red Headband */}
          <rect x="10.4" y="11.2" width="11.2" height="2.4" rx="1" fill="#E11D48" />
          <circle cx="14.1" cy="15.8" r="0.85" fill="#1E293B" />
          <circle cx="17.9" cy="15.8" r="0.85" fill="#1E293B" />
          <path d="M14.3 18.6C15.4 19.3 16.8 19.3 17.8 18.4" stroke="#9A3412" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      );
    case 'emerald_dice':
      return (
        <g>
          {/* Ranger Cloak */}
          <path d="M6.5 30C7.5 24.5 11.2 22.5 16 22.5C20.8 22.5 24.5 24.5 25.5 30H6.5Z" fill="#064E3B" />
          {/* Hood */}
          <path d="M9 17C9 10.5 12 7 16 7C20 7 23 10.5 23 17V21.5H9V17Z" fill="#10B981" stroke="#064E3B" strokeWidth="1" />
          <circle cx="16" cy="16.2" r="4.6" fill="#FDE68A" />
          <circle cx="14.3" cy="16" r="0.85" fill="#0F172A" />
          <circle cx="17.7" cy="16" r="0.85" fill="#0F172A" />
          <path d="M14.4 18.5C15.5 19.2 16.5 19.2 17.6 18.5" stroke="#065F46" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      );
    case 'sapphire_rook':
      return (
        <g>
          {/* Armor Chest */}
          <path d="M6.5 30C7.5 24.5 11.2 22.5 16 22.5C20.8 22.5 24.5 24.5 25.5 30H6.5Z" fill="#1E1B4B" />
          {/* Guardian Mask & Helmet */}
          <path d="M10.5 11.5L13 8.5H19L21.5 11.5V19.5C21.5 21.2 19 22.8 16 22.8C13 22.8 10.5 21.2 10.5 19.5V11.5Z" fill="#C7D2FE" stroke="#312E81" strokeWidth="1" />
          <path d="M13 8.5V11H15V8.5M17 8.5V11H19V8.5" stroke="#312E81" strokeWidth="1" />
          <circle cx="14" cy="15.5" r="1" fill="#1E1B4B" />
          <circle cx="18" cy="15.5" r="1" fill="#1E1B4B" />
          <path d="M13.5 19H18.5" stroke="#312E81" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      );
    case 'golden_queen':
      return (
        <g>
          {/* Royal Gown */}
          <path d="M6.5 30C7.5 24.5 11.2 22.5 16 22.5C20.8 22.5 24.5 24.5 25.5 30H6.5Z" fill="#831843" />
          {/* Hair */}
          <circle cx="16" cy="15" r="6.8" fill="#3B0764" />
          {/* Face */}
          <circle cx="16" cy="16.2" r="5" fill="#FDE68A" />
          {/* Diamond Tiara */}
          <path d="M11.2 11.5L13.5 7.5L16 9.8L18.5 7.5L20.8 11.5H11.2Z" fill="#FDE047" stroke="#92400E" strokeWidth="0.8" />
          <circle cx="16" cy="9.5" r="1" fill="#F43F5E" />
          <circle cx="14.2" cy="16" r="0.8" fill="#1E293B" />
          <circle cx="17.8" cy="16" r="0.8" fill="#1E293B" />
          <path d="M14.3 18.6C15.3 19.3 16.7 19.3 17.7 18.6" stroke="#BE123C" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      );
    case 'violet_falcon':
      return (
        <g>
          {/* Jacket */}
          <path d="M6.5 30C7.5 24.5 11.2 22.5 16 22.5C20.8 22.5 24.5 24.5 25.5 30H6.5Z" fill="#3B0764" />
          {/* Spiky Hair */}
          <path d="M10 14L11.5 8L15 10L17.5 6.5L20.5 10.5L22.5 14H10Z" fill="#FDE047" />
          <circle cx="16" cy="16.4" r="5.2" fill="#FED7AA" />
          {/* Aviator Visor Goggles */}
          <path d="M11 14.5H21L20 17.5H16.8L16 16.4L15.2 17.5H12L11 14.5Z" fill="#0F172A" stroke="#C084FC" strokeWidth="0.9" />
          <path d="M14.2 19.3C15.3 20 16.7 20 17.8 19.3" stroke="#9A3412" strokeWidth="1.1" strokeLinecap="round" />
        </g>
      );
    case 'slate_tiger':
      return (
        <g>
          {/* Warrior Collar */}
          <path d="M6.5 30C7.5 24.5 11.2 22.5 16 22.5C20.8 22.5 24.5 24.5 25.5 30H6.5Z" fill="#0F172A" />
          {/* Tiger Ears */}
          <circle cx="10.8" cy="10.5" r="2.6" fill="#F97316" stroke="#7C2D12" strokeWidth="0.9" />
          <circle cx="21.2" cy="10.5" r="2.6" fill="#F97316" stroke="#7C2D12" strokeWidth="0.9" />
          {/* Tiger Head */}
          <circle cx="16" cy="16.2" r="5.8" fill="#FB923C" stroke="#7C2D12" strokeWidth="0.9" />
          <path d="M16 10.6V12.8M12.5 13L14 14M19.5 13L18 14" stroke="#7C2D12" strokeWidth="1.1" strokeLinecap="round" />
          <ellipse cx="16" cy="18.2" rx="3.2" ry="2.2" fill="#FFFBEB" />
          <circle cx="13.8" cy="15.2" r="0.9" fill="#0F172A" />
          <circle cx="18.2" cy="15.2" r="0.9" fill="#0F172A" />
          <path d="M15 17.4H17L16 18.6Z" fill="#0F172A" />
        </g>
      );
  }
}

interface AvatarProps {
  avatarKey: AvatarKey;
  size?: 'sm' | 'md' | 'lg';
  isBot?: boolean;
}

const SIZE_MAP = {
  sm: { box: 'w-9 h-9', svg: 32 },
  md: { box: 'w-12 h-12', svg: 44 },
  lg: { box: 'w-16 h-16', svg: 58 },
};

export function Avatar({ avatarKey, size = 'md', isBot = false }: AvatarProps) {
  const uid = useId();
  const option =
    AVATAR_OPTIONS.find((item) => item.key === avatarKey) ?? AVATAR_OPTIONS[0];
  const dims = SIZE_MAP[size];

  return (
    <div className="relative inline-flex shrink-0 items-center">
      <div
        className={`${dims.box} ${option.ringClass} rounded-full border-2 shadow-sm flex items-center justify-center overflow-hidden relative`}
        style={{
          background: `radial-gradient(circle at 30% 25%, ${option.gradFrom}, ${option.gradTo})`,
        }}
        aria-label={option.label}
      >
        <div
          className="absolute inset-x-0 top-0 h-1/2 bg-white/15 pointer-events-none"
          aria-hidden="true"
        />
        <svg
          width={dims.svg}
          height={dims.svg}
          viewBox="0 0 32 32"
          fill="none"
          className="relative z-10"
          aria-hidden="true"
        >
          <circle
            cx="16"
            cy="16"
            r="14.5"
            stroke={option.borderHex}
            strokeOpacity="0.4"
            strokeWidth="1"
            id={uid}
          />
          {renderAvatarPortrait(option.key)}
        </svg>
      </div>
      {isBot && (
        <span className="ml-2 text-xs font-mono font-bold tracking-wider text-amber-600 dark:text-amber-400">
          AI
        </span>
      )}
    </div>
  );
}
