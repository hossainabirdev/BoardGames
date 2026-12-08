import { useEffect, useState } from 'react';
import { CheckCircle2, Coins, Crown, PlayCircle, Sparkles, X } from 'lucide-react';
import { Button } from '../../design-system/components/Button';
import { COIN_ECONOMY } from '../../shared/constants/economy';

interface RewardedAdModalProps {
  isOpen: boolean;
  onComplete: (adSessionId: string) => Promise<void>;
  onCancel: () => void;
}

const REWARDED_DURATION_SEC = 5;

export function RewardedAdModal({
  isOpen,
  onComplete,
  onCancel,
}: RewardedAdModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(REWARDED_DURATION_SEC);
  const [claiming, setClaiming] = useState(false);
  const [adSessionId, setAdSessionId] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setSecondsLeft(REWARDED_DURATION_SEC);
    setClaiming(false);
    setAdSessionId(`ad_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`);

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const readyToClaim = secondsLeft === 0;
  const progressPct =
    ((REWARDED_DURATION_SEC - secondsLeft) / REWARDED_DURATION_SEC) * 100;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
            <PlayCircle size={16} />
            <span>Sponsored Rewarded Ad</span>
          </div>
          <span className="text-xs font-mono font-bold tabular-nums bg-black/25 px-2.5 py-0.5 rounded-lg">
            {readyToClaim ? 'Reward Ready' : `${secondsLeft}s`}
          </span>
        </div>

        <div className="p-6 space-y-5 text-center">
          <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-50 via-indigo-50 to-amber-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Coins size={26} />
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Earn +{COIN_ECONOMY.REWARDED_AD_COINS} Virtual Coins
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Play BoardVerse Ludo, Chess, Carrom, and Connect 4 across online tables or invite friends for +200 coins.
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {readyToClaim
                ? 'Ad completed — claim your +40 coin reward now.'
                : `Please watch for ${secondsLeft} more second${secondsLeft === 1 ? '' : 's'}...`}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <Button variant="ghost" fullWidth onClick={onCancel} disabled={claiming}>
              <X size={15} />
              Close
            </Button>
            <Button
              variant="gold"
              fullWidth
              disabled={!readyToClaim || claiming}
              onClick={async () => {
                setClaiming(true);
                await onComplete(adSessionId);
                setClaiming(false);
              }}
            >
              <CheckCircle2 size={15} />
              {claiming ? 'Crediting...' : `Claim +${COIN_ECONOMY.REWARDED_AD_COINS} Coins`}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PostMatchInterstitialModalProps {
  isOpen: boolean;
  onContinueHome: () => void;
  onGoAdFree: () => void;
}

const INTERSTITIAL_DURATION_SEC = 4;

export function PostMatchInterstitialModal({
  isOpen,
  onContinueHome,
  onGoAdFree,
}: PostMatchInterstitialModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(INTERSTITIAL_DURATION_SEC);

  useEffect(() => {
    if (!isOpen) return;
    setSecondsLeft(INTERSTITIAL_DURATION_SEC);
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const canDismiss = secondsLeft === 0;
  const progressPct =
    ((INTERSTITIAL_DURATION_SEC - secondsLeft) / INTERSTITIAL_DURATION_SEC) * 100;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-3 bg-slate-900 text-white flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold uppercase tracking-wider text-slate-300">
            Sponsored Break
          </span>
          <span className="font-mono font-bold tabular-nums px-2 py-0.5 rounded bg-white/10">
            {canDismiss ? 'Ready' : `${secondsLeft}s`}
          </span>
        </div>

        <div className="p-6 space-y-5 text-center">
          <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-600/10 via-indigo-500/10 to-amber-500/10 border border-blue-500/20 space-y-2">
            <div className="w-11 h-11 mx-auto rounded-2xl bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Sparkles size={22} />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Skip All Match-End Ads
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Sign in with a Cloud ID for a free 2-day Ad-Free trial, or unlock 7-day, 1-month, and 3-month Ad-Free passes in Wallet.
            </p>
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <Button variant="secondary" fullWidth onClick={onGoAdFree}>
              <Crown size={15} className="text-amber-500" />
              Go Ad-Free
            </Button>
            <Button
              variant="primary"
              fullWidth
              disabled={!canDismiss}
              onClick={onContinueHome}
            >
              {canDismiss ? 'Continue to Home' : `Wait ${secondsLeft}s...`}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
