import { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { toastService, type ToastItem, type ToastTone } from '../../services/notifications/toastService';

const TONE_STYLE: Record<
  ToastTone,
  {
    container: string;
    iconWrap: string;
    icon: typeof Info;
  }
> = {
  success: {
    container:
      'bg-white/95 dark:bg-[#0b1726]/95 border-emerald-300/90 dark:border-emerald-400/40 dark:shadow-[0_12px_30px_-10px_rgba(16,185,129,0.35)] text-slate-900 dark:text-emerald-50',
    iconWrap: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
    icon: CheckCircle2,
  },
  error: {
    container:
      'bg-white/95 dark:bg-[#190c1a]/95 border-rose-300/90 dark:border-rose-400/45 dark:shadow-[0_12px_30px_-10px_rgba(244,63,94,0.35)] text-slate-900 dark:text-rose-50',
    iconWrap: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
    icon: AlertCircle,
  },
  warning: {
    container:
      'bg-white/95 dark:bg-[#18130a]/95 border-amber-300/90 dark:border-amber-400/45 dark:shadow-[0_12px_30px_-10px_rgba(245,158,11,0.35)] text-slate-900 dark:text-amber-50',
    iconWrap: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
    icon: AlertTriangle,
  },
  info: {
    container:
      'bg-white/95 dark:bg-[#0b1325]/95 border-blue-200 dark:border-cyan-400/35 dark:shadow-[0_12px_30px_-10px_rgba(34,211,238,0.3)] text-slate-900 dark:text-cyan-50',
    iconWrap: 'bg-blue-500/12 dark:bg-cyan-500/15 text-blue-600 dark:text-cyan-300',
    icon: Info,
  },
};

export function ToastViewport() {
  const [toasts, setToasts] = useState<ToastItem[]>(() => toastService.getToasts());

  useEffect(() => {
    return toastService.subscribe(setToasts);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Notifications"
      className="fixed top-16 right-3 sm:right-5 z-[90] flex flex-col gap-2 w-[min(92vw,340px)] pointer-events-none"
    >
      {toasts.map((item) => {
        const meta = TONE_STYLE[item.tone];
        const Icon = meta.icon;
        return (
          <div
            key={item.id}
            className={`pointer-events-auto flex items-start gap-2.5 p-3 rounded-2xl border backdrop-blur-md shadow-xl transition-all ${meta.container}`}
          >
            <span
              className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${meta.iconWrap}`}
            >
              <Icon size={15} />
            </span>
            <p className="flex-1 text-xs font-semibold leading-snug pt-0.5 break-words">
              {item.message}
            </p>
            <button
              type="button"
              onClick={() => toastService.dismiss(item.id)}
              aria-label="Dismiss notification"
              className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 shrink-0 cursor-pointer"
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
