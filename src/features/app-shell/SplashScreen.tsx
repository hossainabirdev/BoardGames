import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { BrandGameLogo } from '../../design-system/components/GameCraftIcons';

interface SplashScreenProps {
  reducedMotion?: boolean;
  readyToDismiss?: boolean;
  onDismiss: () => void;
}

export function SplashScreen({
  reducedMotion = false,
  readyToDismiss = true,
  onDismiss,
}: SplashScreenProps) {
  const [minElapsed, setMinElapsed] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setMinElapsed(true),
      reducedMotion ? 260 : 1050,
    );
    return () => window.clearTimeout(timer);
  }, [reducedMotion]);

  useEffect(() => {
    if (minElapsed && readyToDismiss) {
      onDismiss();
    }
  }, [minElapsed, onDismiss, readyToDismiss]);

  return (
    <motion.div
      initial={{ opacity: 1, scale: 1 }}
      exit={
        reducedMotion
          ? { opacity: 0 }
          : { opacity: 0, scale: 1.035 }
      }
      transition={{ duration: reducedMotion ? 0.16 : 0.34, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#f4f6fb] dark:bg-[#050814] bg-[radial-gradient(circle_at_50%_35%,rgba(37,99,235,0.08),transparent_58%)] dark:bg-[radial-gradient(circle_at_50%_35%,rgba(34,211,238,0.12),transparent_58%)] text-slate-900 dark:text-slate-100 px-6 select-none"
      role="status"
      aria-live="polite"
    >
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 10, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: reducedMotion ? 0.1 : 0.36, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center text-center max-w-sm"
      >
        <div className="relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute -inset-4 rounded-[30%] bg-gradient-to-tr from-blue-500/35 via-cyan-400/25 to-amber-400/35 blur-2xl"
          />
          <BrandGameLogo
            size={108}
            className="relative ring-2 ring-amber-400/55 shadow-2xl"
          />
        </div>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight font-display">BoardGames</h1>
        <p className="mt-1.5 text-sm font-medium text-slate-500 dark:text-slate-400">
          7 Classic Tabletop Games · Offline &amp; Live Arena
        </p>
        <div className="mt-6 h-1.5 w-44 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800/90 border border-slate-300/40 dark:border-cyan-400/15">
          <motion.div
            initial={{ width: '14%' }}
            animate={{ width: readyToDismiss ? '100%' : '82%' }}
            transition={{ duration: reducedMotion ? 0.2 : 0.95, ease: [0.16, 1, 0.3, 1] }}
            className="h-full rounded-full bg-gradient-to-r from-blue-600 via-cyan-400 to-amber-500"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            if (readyToDismiss) onDismiss();
          }}
          disabled={!readyToDismiss}
          className="mt-5 text-xs font-bold text-blue-600 hover:text-blue-700 dark:text-cyan-400 dark:hover:text-cyan-300 underline underline-offset-4 cursor-pointer disabled:opacity-50 min-h-[44px] px-4"
        >
          Enter Arena
        </button>
      </motion.div>
    </motion.div>
  );
}
