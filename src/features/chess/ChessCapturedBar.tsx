import type { PieceSymbol } from 'chess.js';
import { ChessPieceSvg } from './ChessPieces';

interface ChessCapturedPiecesStripProps {
  pieces: PieceSymbol[];
  capturedColor: 'w' | 'b';
  pointsLead?: number;
}

export function ChessCapturedPiecesStrip({
  pieces,
  capturedColor,
  pointsLead = 0,
}: ChessCapturedPiecesStripProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 min-h-[20px]">
      {pieces.length > 0 ? (
        <div className="flex flex-wrap items-center -space-x-1">
          {pieces.map((p, idx) => (
            <div key={`${p}-${idx}`} className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0">
              <ChessPieceSvg type={p} color={capturedColor} className="w-full h-full" />
            </div>
          ))}
        </div>
      ) : (
        <span className="text-[11px] text-slate-400 dark:text-slate-500">
          No captures
        </span>
      )}
      {pointsLead > 0 && (
        <span className="text-[11px] font-mono font-bold tabular-nums text-blue-600 dark:text-cyan-300">
          +{pointsLead} pts
        </span>
      )}
    </div>
  );
}

interface ChessPointsBarProps {
  materialAdvantage: number;
  whiteName: string;
  blackName: string;
}

export function ChessPointsBar({
  materialAdvantage,
  whiteName,
  blackName,
}: ChessPointsBarProps) {
  // Clamp advantage smoothly within +-15 points so visual meter stays informative
  const clamped = Math.max(-15, Math.min(15, materialAdvantage));
  const whitePct = 50 + (clamped / 15) * 42;
  const cleanWhite = whiteName.replace(/\s+Bot$/i, '').trim() || 'White';
  const cleanBlack = blackName.replace(/\s+Bot$/i, '').trim() || 'Black';

  return (
    <div className="w-full flex items-center gap-2 text-[11px] font-semibold tabular-nums">
      <span className="text-slate-600 dark:text-slate-300 truncate max-w-[26%]">
        {cleanWhite}
      </span>
      <div className="relative flex-1 h-2 rounded-full bg-slate-800 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-amber-50 to-white transition-all duration-300"
          style={{ width: `${whitePct}%` }}
        />
        <span
          aria-hidden="true"
          className="absolute top-0 bottom-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-blue-500/70"
        />
      </div>
      <span
        className={`font-mono font-bold shrink-0 ${
          materialAdvantage > 0
            ? 'text-blue-600 dark:text-cyan-300'
            : materialAdvantage < 0
              ? 'text-amber-600 dark:text-amber-300'
              : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        {materialAdvantage > 0
          ? `${cleanWhite} +${materialAdvantage}`
          : materialAdvantage < 0
            ? `${cleanBlack} +${Math.abs(materialAdvantage)}`
            : 'Even 0'}
      </span>
    </div>
  );
}
