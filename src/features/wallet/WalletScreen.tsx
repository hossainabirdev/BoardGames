import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  PlayCircle,
  Receipt,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Button } from '../../design-system/components/Button';
import {
  CraftAdReelEmblem,
  CraftCoinEmblem,
  CraftCrownCrest,
  CraftFriendsEmblem,
  CraftGiftChestEmblem,
} from '../../design-system/components/GameCraftIcons';
import { EmptyState, LoadingState } from '../../design-system/components/StateViews';
import { soundService } from '../../services/audio/soundService';
import { backendAdapter } from '../../services/backend/backendAdapter';
import { hapticService } from '../../services/haptics/hapticService';
import { AD_FREE_PLANS, COIN_ECONOMY } from '../../shared/constants/economy';
import { buildShareUrl } from '../../shared/utils/appUrl';
import type {
  AdFreePlanId,
  PlayerProfile,
  WalletSnapshot,
} from '../../shared/types/domain';
import { RewardedAdModal } from '../ads/TimedAdModals';

interface WalletScreenProps {
  profile: PlayerProfile;
  wallet: WalletSnapshot | null;
  onOpenAuth: () => void;
}

export function WalletScreen({ profile, wallet: externalWallet, onOpenAuth }: WalletScreenProps) {
  const [wallet, setWallet] = useState<WalletSnapshot | null>(externalWallet);
  const [loading, setLoading] = useState(!externalWallet);
  const [adModalOpen, setAdModalOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [copiedShare, setCopiedShare] = useState(false);
  const [referralInput, setReferralInput] = useState('');

  useEffect(() => {
    if (externalWallet) {
      setWallet(externalWallet);
      setLoading(false);
    }
  }, [externalWallet]);

  useEffect(() => {
    let active = true;
    const syncWallet = async () => {
      await backendAdapter.ensureOnlineSession(profile);
      const snapshot = await backendAdapter.getAuthoritativeWallet();
      if (active) {
        setWallet(snapshot);
        setLoading(false);
      }
    };
    void syncWallet();

    const unsubSession = backendAdapter.onSessionChange(() => {
      void syncWallet();
    });
    const unsubWallet = backendAdapter.onWalletChange((next) => {
      if (active && next) {
        setWallet(next);
        setLoading(false);
      }
    });
    return () => {
      active = false;
      unsubSession();
      unsubWallet();
    };
  }, [profile]);

  if (loading || !wallet) {
    return <LoadingState message="Loading Coin Wallet..." />;
  }

  const isAdFreeActive = Boolean(wallet.adFreeUntil && wallet.adFreeUntil > Date.now());
  const shareUrl = wallet.referralCode
    ? buildShareUrl({ ref: wallet.referralCode })
    : '';

  const handleClaimDaily = async () => {
    soundService.playClick();
    hapticService.tap();
    setFeedback(null);
    setBusyAction('daily');
    await backendAdapter.ensureOnlineSession(profile);
    const res = await backendAdapter.claimDailyReward();
    setBusyAction(null);
    if (res.ok && res.data) {
      setWallet(res.data);
      soundService.playChime();
      hapticService.success();
      setFeedback({
        type: 'ok',
        text: `Daily reward claimed: +${COIN_ECONOMY.DAILY_FREE_REWARD} coins added!`,
      });
    } else {
      setFeedback({
        type: 'err',
        text: res.error?.message ?? 'Unable to claim daily coins.',
      });
    }
  };

  const handleCompleteRewardedAd = async (adSessionId: string) => {
    setFeedback(null);
    await backendAdapter.ensureOnlineSession(profile);
    const res = await backendAdapter.claimRewardedAd(adSessionId);
    setAdModalOpen(false);
    if (res.ok && res.data) {
      setWallet(res.data);
      soundService.playChime();
      hapticService.success();
      setFeedback({
        type: 'ok',
        text: `Rewarded ad finished: +${COIN_ECONOMY.REWARDED_AD_COINS} coins credited!`,
      });
    } else {
      setFeedback({
        type: 'err',
        text: res.error?.message ?? 'Could not credit rewarded ad.',
      });
    }
  };

  const handleSubscribe = async (planId: AdFreePlanId) => {
    soundService.playClick();
    hapticService.tap();
    setFeedback(null);
    setBusyAction(planId);
    await backendAdapter.ensureOnlineSession(profile);
    const res = await backendAdapter.purchaseAdFreePlan(planId);
    setBusyAction(null);
    if (res.ok && res.data) {
      setWallet(res.data);
      soundService.playVictory();
      hapticService.success();
      const plan = AD_FREE_PLANS.find((p) => p.id === planId);
      setFeedback({
        type: 'ok',
        text: `${plan?.label ?? 'Ad-Free'} activated! Ads are now removed everywhere.`,
      });
    } else {
      setFeedback({
        type: 'err',
        text: res.error?.message ?? 'Unable to purchase plan.',
      });
    }
  };

  const handleShareOrCopyLink = async () => {
    soundService.playClick();
    if (!shareUrl) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Join me on BoardVerse!',
          text: `Download BoardVerse and play Ludo, Chess, Carrom & Connect 4!`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      setFeedback({ type: 'ok', text: `Share this link: ${shareUrl}` });
    }
  };

  const handleRedeemReferral = async (e: FormEvent) => {
    e.preventDefault();
    soundService.playClick();
    if (!referralInput.trim()) return;
    setFeedback(null);
    setBusyAction('referral');
    await backendAdapter.ensureOnlineSession(profile);
    const res = await backendAdapter.redeemReferralCode(referralInput.trim());
    setBusyAction(null);
    if (res.ok && res.data) {
      setWallet(res.data.wallet);
      setReferralInput('');
      soundService.playChime();
      hapticService.success();
      setFeedback({
        type: 'ok',
        text: `Referral redeemed! Your friend received +${COIN_ECONOMY.REFERRAL_SHARE_REWARD} coins.`,
      });
    } else {
      setFeedback({
        type: 'err',
        text: res.error?.message ?? 'Could not apply referral code.',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Coin Vault Card */}
      <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200/90 dark:border-slate-800 game-card flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <CraftCoinEmblem size={54} className="shrink-0 drop-shadow-sm" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Coin Vault Balance
            </p>
            <p className="mt-0.5 text-3xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
              {wallet.authoritativeBalance ?? 0} Coins
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                +{wallet.totalEarned ?? 0} Earned
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-rose-600 dark:text-rose-400">
                -{wallet.totalSpent ?? 0} Spent
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {isAdFreeActive && wallet.adFreeUntil ? (
            <div className="px-4 py-2.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2.5">
              <CraftCrownCrest size={30} className="shrink-0" />
              <div>
                <p className="font-bold">Ad-Free Active Everywhere</p>
                <p className="opacity-85 tabular-nums">
                  Valid until {new Date(wallet.adFreeUntil).toLocaleDateString()}
                </p>
              </div>
            </div>
          ) : profile.accountType === 'local_guest' ? (
            <Button variant="primary" size="md" onClick={onOpenAuth}>
              <Sparkles size={15} />
              Sign In for Free 2-Day Ad-Free Trial
            </Button>
          ) : null}
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          <CheckCircle2 size={15} className="shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* 3-Column Lively Coin Earn Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <section className="p-5 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 game-card flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3">
            <CraftGiftChestEmblem size={42} className="shrink-0 drop-shadow-xs" />
            <div>
              <h2 className="text-base font-bold">
                Daily Bonus (+{COIN_ECONOMY.DAILY_FREE_REWARD})
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Claim {COIN_ECONOMY.DAILY_FREE_REWARD} free coins once every 24 hours.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            fullWidth
            disabled={!wallet.canClaimDaily || busyAction === 'daily'}
            onClick={() => void handleClaimDaily()}
          >
            <Gift size={15} />
            {busyAction === 'daily'
              ? 'Claiming...'
              : wallet.canClaimDaily
                ? `Claim +${COIN_ECONOMY.DAILY_FREE_REWARD} Coins`
                : 'Claimed Today'}
          </Button>
        </section>

        <section className="p-5 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 game-card flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-3">
              <CraftAdReelEmblem size={42} className="shrink-0 drop-shadow-xs" />
              <div>
                <h2 className="text-base font-bold">
                  Watch Ad (+{COIN_ECONOMY.REWARDED_AD_COINS})
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Short 5s sponsored clip awards {COIN_ECONOMY.REWARDED_AD_COINS} coins.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
              {wallet.dailyAdClaimsUsed}/{wallet.dailyAdClaimsLimit}
            </span>
          </div>
          <Button
            variant="gold"
            fullWidth
            disabled={wallet.dailyAdClaimsUsed >= wallet.dailyAdClaimsLimit}
            onClick={() => {
              soundService.playClick();
              setAdModalOpen(true);
            }}
          >
            <PlayCircle size={15} />
            {wallet.dailyAdClaimsUsed >= wallet.dailyAdClaimsLimit
              ? 'Daily Cap Reached'
              : `Watch Ad (+${COIN_ECONOMY.REWARDED_AD_COINS} Coins)`}
          </Button>
        </section>

        <section className="p-5 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 game-card flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-3">
              <CraftFriendsEmblem size={42} className="shrink-0 drop-shadow-xs" />
              <div>
                <h2 className="text-base font-bold">
                  Invite (+{COIN_ECONOMY.REFERRAL_SHARE_REWARD})
                </h2>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Earn {COIN_ECONOMY.REFERRAL_SHARE_REWARD} coins per friend who installs & plays.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
              {wallet.referralCount} joined
            </span>
          </div>
          <Button variant="secondary" fullWidth onClick={() => void handleShareOrCopyLink()}>
            {copiedShare ? <Check size={15} className="text-emerald-500" /> : <Copy size={15} />}
            {copiedShare ? 'Invite Link Copied!' : 'Share App Invite Link'}
          </Button>
        </section>
      </div>

      {/* Referral Code Input + Link Strip */}
      <section className="p-5 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-center">
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl || wallet.referralCode || 'Loading share link...'}
              aria-label="Your shareable referral download link"
              className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-200"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={async () => {
                if (!shareUrl) return;
                await navigator.clipboard.writeText(shareUrl).catch(() => {});
                setCopiedShare(true);
                window.setTimeout(() => setCopiedShare(false), 2000);
              }}
            >
              {copiedShare ? <Check size={14} /> : <Copy size={14} />}
              Copy
            </Button>
          </div>

          <form onSubmit={(e) => void handleRedeemReferral(e)} className="flex gap-2">
            <input
              type="text"
              value={referralInput}
              onChange={(e) => setReferralInput(e.target.value)}
              placeholder="Redeem friend's referral code (e.g. BV1A2B3C)"
              className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={!referralInput.trim() || busyAction === 'referral'}
            >
              {busyAction === 'referral' ? 'Applying...' : 'Redeem'}
            </Button>
          </form>
        </div>
      </section>

      {/* Ad-Free Subscriptions */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <CraftCrownCrest size={34} className="shrink-0" />
            <div>
              <h2 className="text-base sm:text-lg font-bold">
                Ad-Free Passes (All Screens & Modes)
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Remove post-match breaks and bottom ad banners everywhere.
              </p>
            </div>
          </div>
          {!wallet.trialClaimed && profile.accountType === 'local_guest' && (
            <Button variant="secondary" size="sm" onClick={onOpenAuth}>
              Claim Free 2-Day Trial
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {AD_FREE_PLANS.map((plan) => {
            const affordable = (wallet.authoritativeBalance ?? 0) >= plan.coinCost;
            const isPopular = plan.id === '30d';
            return (
              <div
                key={plan.id}
                className={`p-5 rounded-2xl bg-white dark:bg-[#11192a] border game-card flex flex-col justify-between gap-4 ${
                  isPopular
                    ? 'border-blue-500/70 ring-1 ring-blue-500/20'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        plan.id === '90d'
                          ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : isPopular
                            ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                            : 'bg-slate-500/10 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Zap size={17} />
                    </span>
                    {plan.badgeText && (
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 whitespace-nowrap">
                        {plan.badgeText}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold">{plan.label}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {plan.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <p className="text-lg font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                    {plan.coinCost} Coins
                  </p>
                  <Button
                    variant={isPopular ? 'primary' : 'secondary'}
                    size="sm"
                    fullWidth
                    disabled={!affordable || busyAction === plan.id}
                    onClick={() => void handleSubscribe(plan.id)}
                  >
                    {busyAction === plan.id
                      ? 'Activating...'
                      : isAdFreeActive
                        ? `Extend +${plan.durationDays}d`
                        : affordable
                          ? `Activate ${plan.label}`
                          : `Need ${plan.coinCost} Coins`}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Coin Rules Overview */}
      <section className="p-4 rounded-2xl bg-slate-100/80 dark:bg-[#11192a]/60 border border-slate-200 dark:border-slate-800 flex items-start gap-3 text-xs text-slate-600 dark:text-slate-400">
        <span className="w-8 h-8 rounded-lg bg-blue-500/12 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
          <Shield size={16} />
        </span>
        <p className="leading-relaxed">
          <strong>Coin Economy:</strong> Online Quick Match costs <strong>{COIN_ECONOMY.ONLINE_MATCH_ENTRY_FEE} coins</strong> (pays <strong>+{COIN_ECONOMY.ONLINE_MATCH_WIN_PAYOUT}</strong> on win, refunded on cancel) · Offline vs AI victory awards <strong>+5 to +30 coins</strong> (Easy +5 · Medium +10 · Hard +18 · Expert +30) · Private Friend Rooms are <strong>free</strong> · Display Name edit costs <strong>{COIN_ECONOMY.DISPLAY_NAME_CHANGE_COST} coins</strong> & Username costs <strong>{COIN_ECONOMY.USERNAME_CHANGE_COST} coins</strong> (1/yr).
        </p>
      </section>

      {/* Transaction Ledger */}
      <section className="space-y-3">
        <h2 className="text-base sm:text-lg font-bold">Transaction Ledger</h2>
        {wallet.transactions.length === 0 ? (
          <EmptyState
            icon={<Receipt size={22} />}
            title="No Coin Transactions Yet"
            description="Claim your daily 15 coins, watch an ad for 40 coins, or win a match to view your ledger."
          />
        ) : (
          <div className="space-y-2.5">
            {wallet.transactions.map((tx) => {
              const isCredit = tx.amount >= 0;
              return (
                <div
                  key={tx.id}
                  className="p-4 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200/90 dark:border-slate-800 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isCredit
                          ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isCredit ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {tx.description}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {new Date(tx.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <p
                      className={`font-bold ${
                        isCredit
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isCredit ? `+${tx.amount}` : tx.amount}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Bal: {tx.balanceAfter}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <RewardedAdModal
        isOpen={adModalOpen}
        onComplete={handleCompleteRewardedAd}
        onCancel={() => setAdModalOpen(false)}
      />
    </div>
  );
}
