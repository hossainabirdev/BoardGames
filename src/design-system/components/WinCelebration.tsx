import { motion, useReducedMotion } from 'motion/react';
import { Sparkles, Trophy } from 'lucide-react';

interface WinCelebrationProps {
  isVictory: boolean;
  subtitleBadge?: string;
}

const CONFETTI_PARTICLES = [
  { x: -72, y: -56, color: '#f59e0b', delay: 0.02, rotate: 45, size: 7 },
  { x: 68, y: -54, color: '#3b82f6', delay: 0.06, rotate: -35, size: 8 },
  { x: -84, y: -12, color: '#10b981', delay: 0.1, rotate: 20, size: 6 },
  { x: 86, y: -10, color: '#ef4444', delay: 0.08, rotate: -60, size: 7 },
  { x: -54, y: -74, color: '#a855f7', delay: 0.12, rotate: 75, size: 6 },
  { x: 52, y: -76, color: '#f97316', delay: 0.04, rotate: -25, size: 7 },
  { x: -34, y: -82, color: '#eab308', delay: 0.14, rotate: 15, size: 5 },
  { x: 32, y: -80, color: '#06b6d4', delay: 0.09, rotate: -45, size: 6 },
] as const;

export function WinCelebration({
  isVictory,
  subtitleBadge,
}: WinCelebrationProps) {
  const prefersReduced = useReducedMotion();

  return (
    <div className="relative flex flex-col items-center justify-center pt-1">
      {isVictory && !prefersReduced && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
        >
          {CONFETTI_PARTICLES.map((p, idx) => (
            <motion.span
              key={idx}
              initial={{ x: 0, y: 0, scale: 0.2, opacity: 1, rotate: 0 }}
              animate={{
                x: [0, p.x * 0.75, p.x],
                y: [0, p.y * 0.9, p.y + 18],
                scale: [0.4, 1.15, 0.9],
                opacity: [1, 1, 0],
                rotate: [0, p.rotate, p.rotate * 2],
              }}
              transition={{
                duration: 1.5,
                delay: p.delay,
                repeat: Infinity,
                repeatDelay: 1.4,
                ease: 'easeOut',
              }}
              style={{
                width: `${p.size}px`,
                height: `${p.size}px`,
                backgroundColor: p.color,
              }}
              className="absolute rounded-[2px] shadow-xs"
            />
          ))}
        </div>
      )}

      <motion.div
        initial={prefersReduced ? false : { scale: 0.72, rotate: -8 }}
        animate={
          isVictory && !prefersReduced
            ? { scale: [0.85, 1.08, 1], rotate: [0, -4, 4, 0] }
            : { scale: 1, rotate: 0 }
        }
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className={`relative mx-auto w-16 h-16 rounded-2xl border flex items-center justify-center shadow-md ${
          isVictory
            ? 'bg-gradient-to-br from-amber-400/25 via-yellow-500/20 to-orange-500/25 border-amber-500/50 text-amber-500 dark:text-amber-300 ring-4 ring-amber-400/20'
            : 'bg-slate-100 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
        }`}
      >
        <Trophy size={30} />
        {isVictory && (
          <Sparkles
            size={15}
            className="absolute -top-1.5 -right-1.5 text-amber-500 fill-amber-400 animate-pulse"
          />
        )}
      </motion.div>

      {isVictory && subtitleBadge && (
        <span className="mt-2.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
          <Sparkles size={11} />
          {subtitleBadge}
        </span>
      )}
    </div>
  );
}
