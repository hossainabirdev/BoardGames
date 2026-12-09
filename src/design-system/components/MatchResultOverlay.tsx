import { Eye, RotateCcw, Trophy, X } from 'lucide-react';
import { ACHIEVEMENT_CATALOG } from '../../shared/constants/achievements';
import { Button } from './Button';
import { WinCelebration } from './WinCelebration';

export interface MatchResultStat {
  label: string;
  value: string | number;
}

interface MatchResultOverlayProps {
  titleId: string;
  isVictory: boolean;
  subtitleBadge?: string;
  heading: string;
  detail: string;
  stats?: MatchResultStat[];
  newlyUnlockedIds: string[];
  dismissed: boolean;
  onDismiss: () => void;
  onRestore: () => void;
  exitLabel?: string;
  onExit: () => void;
  rematchLabel?: string;
  rematchDisabled?: boolean;
  onRematch: () => void;
}

export function MatchResultOverlay({
  titleId,
  isVictory,
  subtitleBadge,
  heading,
  detail,
  stats,
  newlyUnlockedIds,
  dismissed,
  onDismiss,
  onRestore,
  exitLabel = 'Lobby',
  onExit,
  rematchLabel = 'Rematch',
  rematchDisabled = false,
  onRematch,
}: MatchResultOverlayProps) {
  if (dismissed) {
    return (
      <div
        role="region"
        aria-label="Match result summary bar"
        className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 w-[min(95vw,560px)] rounded-2xl bg-white/95 dark:bg-[#11192a]/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
              isVictory
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Trophy size={15} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
              {heading}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Inspecting final board
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button variant="ghost" size="sm" onClick={onRestore}>
            <Trophy size={13} />
            Result
          </Button>
          <Button variant="secondary" size="sm" onClick={onExit}>
            {exitLabel}
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={rematchDisabled}
            onClick={onRematch}
          >
            <RotateCcw size={13} />
            {rematchLabel}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismiss();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
    >
      <div className="relative max-w-sm w-full rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 p-6 text-center shadow-2xl space-y-4">
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close overlay to inspect board"
          title="Close to view board"
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800/90 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-colors"
        >
          <X size={16} />
        </button>

        <WinCelebration isVictory={isVictory} subtitleBadge={subtitleBadge} />

        <div>
          <h2 id={titleId} className="text-2xl font-bold tracking-tight">
            {heading}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {detail}
          </p>
        </div>

        {stats && stats.length > 0 && (
          <div className="grid grid-cols-2 gap-3 text-left p-3 rounded-xl bg-slate-100 dark:bg-slate-900/70 text-xs tabular-nums">
            {stats.map((st) => (
              <div key={st.label}>
                <p className="text-slate-500">{st.label}</p>
                <p className="font-bold text-sm">{st.value}</p>
              </div>
            ))}
          </div>
        )}

        {newlyUnlockedIds.length > 0 && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300 text-left">
            <p className="font-semibold">
              Achievement{newlyUnlockedIds.length > 1 ? 's' : ''} Unlocked:
            </p>
            <ul className="mt-1 list-disc list-inside">
              {newlyUnlockedIds.map((id) => (
                <li key={id}>
                  {ACHIEVEMENT_CATALOG.find((a) => a.id === id)?.title ?? id}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-2 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth onClick={onExit}>
              {exitLabel}
            </Button>
            <Button
              variant="primary"
              fullWidth
              disabled={rematchDisabled}
              onClick={onRematch}
            >
              <RotateCcw size={14} />
              {rematchLabel}
            </Button>
          </div>
          <Button variant="ghost" size="sm" fullWidth onClick={onDismiss}>
            <Eye size={14} />
            View Final Board
          </Button>
        </div>
      </div>
    </div>
  );
}
