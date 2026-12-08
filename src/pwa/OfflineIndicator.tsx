import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

interface OfflineIndicatorProps {
  onPlayOffline?: () => void;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ onPlayOffline }) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[72px] lg:bottom-4 left-3 right-3 sm:right-auto sm:max-w-md sm:left-4 z-50 flex items-center justify-between gap-2.5 rounded-xl bg-amber-500/95 px-3 py-2 text-xs font-semibold text-slate-950 shadow-lg border border-amber-300/60 backdrop-blur-xs"
    >
      <div className="flex items-center gap-2 min-w-0">
        <WifiOff size={15} className="shrink-0" />
        <span className="truncate">
          No internet — Online features paused. Play vs AI or Pass &amp; Play.
        </span>
      </div>
      {onPlayOffline && (
        <button
          type="button"
          onClick={onPlayOffline}
          className="px-2.5 py-1 rounded-lg bg-slate-950 text-white text-[11px] font-bold shrink-0 cursor-pointer hover:bg-slate-800"
        >
          Play Offline
        </button>
      )}
    </div>
  );
};
