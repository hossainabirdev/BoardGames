import type { ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './Button';
import { BrandGameLogo } from './GameCraftIcons';

export function LoadingState({ message = 'Loading local workspace...' }: { message?: string }) {
  return (
    <div
      className="flex flex-col items-center justify-center py-16 px-4 text-center"
      role="status"
      aria-live="polite"
    >
      <div className="relative flex items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute -inset-2 rounded-[26%] bg-gradient-to-tr from-blue-500/35 via-fuchsia-500/25 to-amber-400/35 blur-md animate-pulse"
        />
        <BrandGameLogo
          size={72}
          className="relative ring-2 ring-amber-400/50 shadow-xl"
        />
      </div>
      <div className="mt-5 flex items-center gap-2.5">
        <span className="h-4 w-4 rounded-full border-2 border-slate-300 dark:border-slate-700 border-t-blue-500 animate-spin shrink-0" />
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{message}</p>
      </div>
    </div>
  );
}

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="game-card flex flex-col items-center justify-center py-12 px-6 text-center rounded-2xl border border-slate-200/90 dark:border-cyan-400/15 bg-white/85 dark:bg-[#0d1629]/85">
      <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800/90 border border-slate-200/80 dark:border-cyan-400/20 text-slate-500 dark:text-cyan-300 flex items-center justify-center shadow-xs">
        {icon}
      </div>
      <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Unable to load section',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center py-12 px-6 text-center rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/25 shadow-sm"
    >
      <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-900/40 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center justify-center">
        <AlertTriangle size={22} />
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
        {message}
      </p>
      {onRetry && (
        <div className="mt-5">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw size={15} />
            Retry
          </Button>
        </div>
      )}
    </div>
  );
}
