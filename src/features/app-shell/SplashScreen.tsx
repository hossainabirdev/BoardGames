import { useEffect } from 'react';
import { BrandGameLogo } from '../../design-system/components/GameCraftIcons';

interface SplashScreenProps {
  reducedMotion?: boolean;
  onDismiss: () => void;
}

export function SplashScreen({ reducedMotion = false, onDismiss }: SplashScreenProps) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, reducedMotion ? 260 : 1150);
    return () => window.clearTimeout(timer);
  }, [onDismiss, reducedMotion]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#f3f5fa] dark:bg-[#080e1a] text-slate-900 dark:text-slate-100 px-6"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center text-center max-w-sm">
        <div className="relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className="absolute -inset-3 rounded-[28%] bg-gradient-to-tr from-blue-500/40 via-fuchsia-500/30 to-amber-400/40 blur-xl animate-pulse"
          />
          <BrandGameLogo
            size={108}
            className="relative ring-2 ring-amber-400/55 shadow-2xl"
          />
        </div>
        <h1 className="mt-5 text-3xl font-bold tracking-tight font-display">BoardGames</h1>
        <p className="mt-1.5 text-sm font-medium text-slate-500 dark:text-slate-400">
          Ludo · Chess · Carrom · Connect 4
        </p>
        <div className="mt-6 h-1.5 w-40 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-blue-600 via-fuchsia-500 to-amber-500 animate-pulse" />
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="mt-5 text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 underline underline-offset-4 cursor-pointer min-h-[44px] px-4"
        >
          Enter Arena
        </button>
      </div>
    </div>
  );
}
