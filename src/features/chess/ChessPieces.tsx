import { useId } from 'react';
import type { Color, PieceSymbol } from 'chess.js';

interface ChessPieceSvgProps {
  type: PieceSymbol;
  color: Color;
  className?: string;
}

export function ChessPieceSvg({
  type,
  color,
  className = 'w-[84%] h-[84%]',
}: ChessPieceSvgProps) {
  const uid = useId().replace(/:/g, '');
  const isWhite = color === 'w';
  const fillUrl = `url(#${uid}-body)`;
  const stroke = isWhite ? '#4a2e14' : '#120d0a';
  const accent = isWhite ? '#8b5e34' : '#d6b26e';
  const sheen = isWhite ? 'rgba(255,255,255,0.65)' : 'rgba(255,235,200,0.22)';

  return (
    <svg
      viewBox="0 0 45 45"
      className={`${className} drop-shadow-[0_3px_4px_rgba(0,0,0,0.45)] select-none`}
      aria-hidden="true"
    >
      <defs>
        {isWhite ? (
          <linearGradient id={`${uid}-body`} x1="15%" y1="10%" x2="85%" y2="95%">
            <stop offset="0%" stopColor="#fffdf6" />
            <stop offset="55%" stopColor="#f2dfb8" />
            <stop offset="100%" stopColor="#cba66c" />
          </linearGradient>
        ) : (
          <linearGradient id={`${uid}-body`} x1="15%" y1="10%" x2="85%" y2="95%">
            <stop offset="0%" stopColor="#46403c" />
            <stop offset="50%" stopColor="#241f1c" />
            <stop offset="100%" stopColor="#0e0b09" />
          </linearGradient>
        )}
      </defs>

      {type === 'p' && (
        <g>
          <path
            d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
            fill={fillUrl}
            stroke={stroke}
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <circle cx="21" cy="12" r="1.4" fill={sheen} />
          <path d="M13 37.5h19" stroke={accent} strokeWidth="1.2" strokeLinecap="round" />
        </g>
      )}

      {type === 'r' && (
        <g
          fill={fillUrl}
          stroke={stroke}
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" />
          <path d="M34 14l-3 3H14l-3-3" />
          <path d="M31 17v12.5H14V17" />
          <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
          <path d="M12 14h21M14 17.5h17M14 29.5h17" fill="none" stroke={accent} strokeWidth="1.15" />
        </g>
      )}

      {type === 'n' && (
        <g
          fill={fillUrl}
          stroke={stroke}
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" />
          <path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10" />
          <circle cx="15" cy="15.5" r="1.2" fill={accent} stroke="none" />
          <path d="M16 37h21" fill="none" stroke={accent} strokeWidth="1.15" />
        </g>
      )}

      {type === 'b' && (
        <g
          fill={fillUrl}
          stroke={stroke}
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z" />
          <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
          <circle cx="22.5" cy="8" r="2.5" />
          <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none" stroke={accent} strokeWidth="1.2" />
        </g>
      )}

      {type === 'q' && (
        <g
          fill={fillUrl}
          stroke={stroke}
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="6" cy="12" r="2.3" />
          <circle cx="14" cy="9" r="2.3" />
          <circle cx="22.5" cy="8" r="2.3" />
          <circle cx="31" cy="9" r="2.3" />
          <circle cx="39" cy="12" r="2.3" />
          <path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-13.5V25L7 14l2 12z" />
          <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
          <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none" stroke={accent} strokeWidth="1.1" />
        </g>
      )}

      {type === 'k' && (
        <g
          fill={fillUrl}
          stroke={stroke}
          strokeWidth="1.65"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M22.5 11.63V6M20 8h5" stroke={accent} strokeWidth="1.8" />
          <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
          <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" />
          <path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" fill="none" stroke={accent} strokeWidth="1.15" />
        </g>
      )}
    </svg>
  );
}
