import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { InstallGuideModal } from './InstallGuideModal';
import { usePWAInstall } from './usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  iconOnlyOnXs?: boolean;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  iconOnlyOnXs = false,
  className = '',
}) => {
  const { canNativePrompt, isInstalled, isIOS, isMobile, browserKind, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (canNativePrompt) {
      const accepted = await install();
      if (!accepted) {
        return;
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label="Install BoardGames App"
        title="Install BoardGames App"
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white border border-emerald-700 border-b-[3px] border-b-emerald-800 font-semibold shadow-sm transition-all cursor-pointer active:translate-y-[1px] active:border-b shrink-0 ${
          compact
            ? iconOnlyOnXs
              ? 'min-h-[32px] min-w-[32px] px-1.5 sm:px-2 text-[10px]'
              : 'min-h-[32px] px-2 text-[10px]'
            : 'min-h-[38px] px-3 text-xs'
        } ${className}`}
      >
        <Download size={compact ? 13 : 14} className="shrink-0" />
        <span className={compact && iconOnlyOnXs ? 'hidden sm:inline' : ''}>
          {compact ? 'Install' : 'Install App'}
        </span>
      </button>

      <InstallGuideModal
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
        isMobile={isMobile}
        isIOS={isIOS}
        browserKind={browserKind}
      />
    </>
  );
};
