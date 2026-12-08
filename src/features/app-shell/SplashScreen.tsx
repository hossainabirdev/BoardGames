import { CraftCrownCrest } from '../../design-system/components/GameCraftIcons';

interface SplashScreenProps {
  onDismiss: () => void;
}

export function SplashScreen({ onDismiss }: SplashScreenProps) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#f3f5fa] dark:bg-[#080e1a] text-slate-900 dark:text-slate-100 px-6">
      <div className="flex flex-col items-center text-center max-w-sm">
        <div className="drop-shadow-lg">
          <CraftCrownCrest size={68} />
        </div>
        <h1 className="mt-4 text-3xl font-bold tracking-tight">BoardVerse</h1>
        <p className="mt-1.5 text-sm font-medium text-slate-500 dark:text-slate-400">
          Ludo · Chess · Carrom · Connect 4
        </p>
        <div className="mt-6 h-1.5 w-36 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-blue-600 to-amber-500 animate-pulse" />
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
