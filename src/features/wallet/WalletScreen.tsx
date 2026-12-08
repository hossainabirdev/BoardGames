import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  CreditCard,
  Gift,
  Globe,
  PlayCircle,
  Receipt,
  Shield,
  ShieldCheck,
  Smartphone,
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
import { Modal } from '../../design-system/components/Modal';
import { EmptyState, LoadingState } from '../../design-system/components/StateViews';
import { soundService } from '../../services/audio/soundService';
import {
  backendAdapter,
  type MonthlyPassReceipt,
  type PaymentGatewayConfig,
} from '../../services/backend/backendAdapter';
import { hapticService } from '../../services/haptics/hapticService';
import {
  AD_FREE_PLANS,
  COIN_ECONOMY,
  PAID_MONTHLY_PASSES,
  SUPPORTED_CURRENCIES,
  formatCurrencyPrice,
  getCurrencyForCountry,
  type PaidMonthlyPassPackage,
} from '../../shared/constants/economy';
import { buildShareUrl } from '../../shared/utils/appUrl';
import type {
  AdFreePlanId,
  CurrencyCode,
  PaymentMethodKind,
  PlayerProfile,
  WalletSnapshot,
} from '../../shared/types/domain';
import { RewardedAdModal } from '../ads/TimedAdModals';

interface WalletScreenProps {
  profile: PlayerProfile;
  wallet: WalletSnapshot | null;
  onOpenAuth: () => void;
}

const PAYMENT_METHODS: readonly {
  id: PaymentMethodKind;
  title: string;
  subtitle: string;
  icon: typeof CreditCard;
}[] = [
  {
    id: 'google_pay',
    title: 'Google Pay',
    subtitle: 'Fast international Google wallet checkout',
    icon: Smartphone,
  },
  {
    id: 'card',
    title: 'Debit / Credit Card',
    subtitle: 'Visa, Mastercard & Amex international billing',
    icon: CreditCard,
  },
  {
    id: 'international_bank',
    title: 'International Bank',
    subtitle: 'Verified online bank transfer & regional pay',
    icon: Building2,
  },
];

function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `mp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function WalletScreen({ profile, wallet: externalWallet, onOpenAuth }: WalletScreenProps) {
  const [wallet, setWallet] = useState<WalletSnapshot | null>(externalWallet);
  const [loading, setLoading] = useState(!externalWallet);
  const [adModalOpen, setAdModalOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [referralInput, setReferralInput] = useState('');

  const [paymentConfig, setPaymentConfig] = useState<PaymentGatewayConfig | null>(null);
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(() =>
    getCurrencyForCountry(profile.countryCode),
  );
  const [checkoutPass, setCheckoutPass] = useState<PaidMonthlyPassPackage | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodKind>('google_pay');
  const [checkoutIdemKey, setCheckoutIdemKey] = useState<string>('');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [lastReceipt, setLastReceipt] = useState<MonthlyPassReceipt | null>(null);

  useEffect(() => {
    setSelectedCurrency(getCurrencyForCountry(profile.countryCode));
  }, [profile.countryCode]);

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
      const [snapshot, cfgRes] = await Promise.all([
        backendAdapter.getAuthoritativeWallet(),
        backendAdapter.getPaymentConfig(),
      ]);
      if (!active) return;
      setWallet(snapshot);
      if (cfgRes.ok && cfgRes.data) {
        setPaymentConfig(cfgRes.data);
      }
      setLoading(false);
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
    return <LoadingState message="Loading Coin Vault..." />;
  }

  const isAdFreeActive = Boolean(wallet.adFreeUntil && wallet.adFreeUntil > Date.now());
  const shareUrl = wallet.referralCode ? buildShareUrl({ ref: wallet.referralCode }) : '';
  const adLimit = paymentConfig?.dailyAdLimit ?? wallet.dailyAdClaimsLimit ?? COIN_ECONOMY.REWARDED_AD_DAILY_LIMIT;
  const adDurationSec =
    paymentConfig?.adDurationSeconds ?? COIN_ECONOMY.REWARDED_AD_DURATION_SECONDS;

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
        text: `Daily reward claimed: +${COIN_ECONOMY.DAILY_FREE_REWARD} coins added.`,
      });
    } else {
      setFeedback({
        type: 'err',
        text: res.error?.message ?? 'Unable to claim daily coins.',
      });
    }
  };

  const handleCompleteRewardedAd = async (
    adSessionId: string,
    signature: string,
  ): Promise<{ ok: boolean; errorMessage?: string }> => {
    setFeedback(null);
    await backendAdapter.ensureOnlineSession(profile);
    const res = await backendAdapter.claimRewardedAd(adSessionId, signature);
    if (res.ok && res.data) {
      setWallet(res.data);
      setAdModalOpen(false);
      soundService.playChime();
      hapticService.success();
      setFeedback({
        type: 'ok',
        text: `AdMob ad verified: +${COIN_ECONOMY.REWARDED_AD_COINS} coins credited (${res.data.dailyAdClaimsUsed}/${res.data.dailyAdClaimsLimit} today).`,
      });
      return { ok: true };
    }
    const errText = res.error?.message ?? 'Could not verify rewarded ad.';
    return { ok: false, errorMessage: errText };
  };

  const handleOpenPassCheckout = (pass: PaidMonthlyPassPackage) => {
    soundService.playClick();
    hapticService.tap();
    if (profile.accountType === 'local_guest') {
      setFeedback({
        type: 'err',
        text: 'Sign in with your BoardVerse account or Google first so your Monthly Pass & bonus coins save safely.',
      });
      onOpenAuth();
      return;
    }
    setCheckoutError(null);
    setCheckoutIdemKey(makeIdempotencyKey());
    setCheckoutPass(pass);
  };

  const handleConfirmMonthlyPassPurchase = async () => {
    if (!checkoutPass) return;
    soundService.playClick();
    hapticService.tap();
    setCheckoutError(null);
    setBusyAction(`checkout_${checkoutPass.id}`);

    await backendAdapter.ensureOnlineSession(profile);
    const res = await backendAdapter.purchaseMonthlyPassCheckout({
      passId: checkoutPass.id,
      paymentMethod,
      currencyCode: selectedCurrency,
      idempotencyKey: checkoutIdemKey,
    });
    setBusyAction(null);

    if (res.ok && res.data) {
      setWallet(res.data.wallet);
      setLastReceipt(res.data.receipt);
      setCheckoutPass(null);
      soundService.playVictory();
      hapticService.success();
      setFeedback({
        type: 'ok',
        text: `${res.data.receipt.label} active! ${res.data.receipt.adFreeDays} days Ad-Free & +${res.data.receipt.bonusCoins} coins added (${res.data.receipt.localPriceFormatted}).`,
      });
    } else {
      setCheckoutError(res.error?.message ?? 'Unable to process Monthly Pass checkout.');
    }
  };

  const handleSubscribeCoins = async (planId: AdFreePlanId) => {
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
        text: `${plan?.label ?? 'Ad-Free'} activated using coins.`,
      });
    } else {
      setFeedback({
        type: 'err',
        text: res.error?.message ?? 'Unable to redeem coin pass.',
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
          text: 'Play Ludo, Chess, Carrom & Connect 4 on BoardVerse!',
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy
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

  const checkoutPrice = checkoutPass
    ? formatCurrencyPrice(checkoutPass.usdPrice, selectedCurrency)
    : null;

  return (
    <div className="space-y-7">
      {/* 1. Vault Balance Header */}
      <section className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200/90 dark:border-slate-800 game-card flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <CraftCoinEmblem size={54} className="shrink-0 drop-shadow-sm" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Coin Vault Balance
            </p>
            <p className="mt-0.5 text-3xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
              {(wallet.authoritativeBalance ?? 0).toLocaleString()} Coins
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                +{(wallet.totalEarned ?? 0).toLocaleString()} Earned
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-rose-600 dark:text-rose-400">
                -{(wallet.totalSpent ?? 0).toLocaleString()} Spent
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {isAdFreeActive && wallet.adFreeUntil ? (
            <div className="px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2.5">
              <CraftCrownCrest size={30} className="shrink-0" />
              <div>
                <p className="font-bold">Ad-Free Pass Active</p>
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
          ) : (
            <div className="text-xs text-slate-500 dark:text-slate-400 text-left lg:text-right">
              <p className="font-semibold text-slate-700 dark:text-slate-200">Standard Ad-Supported</p>
              <p>Upgrade below to remove all ads + claim bonus coins</p>
            </div>
          )}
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

      {lastReceipt && (
        <section className="px-4 py-3.5 rounded-2xl bg-blue-500/8 border border-blue-500/25 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <ShieldCheck size={17} className="text-blue-600 dark:text-blue-400 shrink-0" />
            <div>
              <p className="font-bold text-slate-900 dark:text-slate-100">
                Last Pass Receipt · {lastReceipt.label} ({lastReceipt.localPriceFormatted})
              </p>
              <p className="text-slate-600 dark:text-slate-400 font-mono">
                Ref: {lastReceipt.receiptId} · +{lastReceipt.bonusCoins} coins &amp; {lastReceipt.adFreeDays}d Ad-Free
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLastReceipt(null)}
            className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium cursor-pointer"
          >
            Dismiss
          </button>
        </section>
      )}

      {/* 2. Monthly Pass & Coin Bundles (Starting at $2.00 USD) */}
      <section className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CraftCrownCrest size={36} className="shrink-0" />
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                Monthly Pass &amp; Coin Bundles
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Ad-free gameplay plus bonus coins starting at $2.00 USD · Pay in your local currency.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 shrink-0">
            <Globe size={14} className="text-slate-500" />
            <span className="font-medium">Currency</span>
            <select
              aria-label="Select billing currency"
              value={selectedCurrency}
              onChange={(e) => setSelectedCurrency(e.target.value as CurrencyCode)}
              className="min-h-[38px] px-2.5 rounded-xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {SUPPORTED_CURRENCIES.map((cur) => (
                <option key={cur.code} value={cur.code}>
                  {cur.code} ({cur.symbol}) — {cur.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PAID_MONTHLY_PASSES.map((pass) => {
            const localized = formatCurrencyPrice(pass.usdPrice, selectedCurrency);
            const isFeatured = pass.id === 'monthly_pro';
            return (
              <div
                key={pass.id}
                className={`p-5 rounded-2xl bg-white dark:bg-[#11192a] border game-card flex flex-col justify-between gap-4 ${
                  isFeatured
                    ? 'border-blue-500/75 ring-1 ring-blue-500/20'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {pass.label}
                    </h3>
                    {pass.badgeText && (
                      <span
                        className={`text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${
                          isFeatured
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {pass.badgeText}
                      </span>
                    )}
                  </div>

                  <div>
                    <p className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                      {localized.formatted}
                    </p>
                    {selectedCurrency !== 'USD' && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        Base price ${pass.usdPrice.toFixed(2)} USD
                      </p>
                    )}
                  </div>

                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    <li className="flex items-center gap-2">
                      <Check size={14} className="text-emerald-500 shrink-0" />
                      <span>{pass.durationDays} days 100% Ad-Free everywhere</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Coins size={14} className="text-amber-500 shrink-0" />
                      <span className="font-semibold tabular-nums">
                        +{pass.bonusCoins.toLocaleString()} Bonus Coins included
                      </span>
                    </li>
                  </ul>
                </div>

                <Button
                  variant={isFeatured ? 'primary' : 'gold'}
                  size="md"
                  fullWidth
                  onClick={() => handleOpenPassCheckout(pass)}
                >
                  {isAdFreeActive
                    ? `Extend +${pass.durationDays}d Pass`
                    : `Get Pass (${localized.currency.symbol}${localized.currency.decimals === 0 ? localized.amount.toLocaleString() : localized.amount.toFixed(localized.currency.decimals)})`}
                </Button>
              </div>
            );
          })}
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-slate-600 dark:text-slate-300">Accepted Methods:</span>
          <span>Google Pay</span>
          <span aria-hidden="true">·</span>
          <span>Debit &amp; Credit Cards (Visa / Mastercard / Amex)</span>
          <span aria-hidden="true">·</span>
          <span>International Bank</span>
          {paymentConfig && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                {paymentConfig.billingMode === 'live_gateway'
                  ? 'Live Billing Active'
                  : 'Sandbox Checkout Preview'}
              </span>
            </>
          )}
        </p>
      </section>

      {/* 3. Earn Free Coins (Daily + AdMob 10/day + Friends) */}
      <section className="space-y-3">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
          Earn Free Coins
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 game-card flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3">
              <CraftGiftChestEmblem size={42} className="shrink-0 drop-shadow-xs" />
              <div>
                <h3 className="text-base font-bold">
                  Daily Bonus (+{COIN_ECONOMY.DAILY_FREE_REWARD})
                </h3>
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
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 game-card flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-3">
                <CraftAdReelEmblem size={42} className="shrink-0 drop-shadow-xs" />
                <div>
                  <h3 className="text-base font-bold">
                    AdMob Video (+{COIN_ECONOMY.REWARDED_AD_COINS})
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Watch full {adDurationSec}s ad to earn {COIN_ECONOMY.REWARDED_AD_COINS} coins. Up to {adLimit}/day.
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                {wallet.dailyAdClaimsUsed}/{adLimit}
              </span>
            </div>
            <Button
              variant="gold"
              fullWidth
              disabled={wallet.dailyAdClaimsUsed >= adLimit}
              onClick={() => {
                soundService.playClick();
                hapticService.tap();
                setAdModalOpen(true);
              }}
            >
              <PlayCircle size={15} />
              {wallet.dailyAdClaimsUsed >= adLimit
                ? `Daily Cap (${adLimit}/${adLimit})`
                : `Watch Ad (+${COIN_ECONOMY.REWARDED_AD_COINS} Coins)`}
            </Button>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 game-card flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-3">
                <CraftFriendsEmblem size={42} className="shrink-0 drop-shadow-xs" />
                <div>
                  <h3 className="text-base font-bold">
                    Invite (+{COIN_ECONOMY.REFERRAL_SHARE_REWARD})
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Earn {COIN_ECONOMY.REFERRAL_SHARE_REWARD} coins per friend who joins &amp; plays.
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                {wallet.referralCount} joined
              </span>
            </div>
            <Button variant="secondary" fullWidth onClick={() => void handleShareOrCopyLink()}>
              {copiedShare ? <Check size={15} className="text-emerald-500" /> : <Copy size={15} />}
              {copiedShare ? 'Invite Link Copied' : 'Share Invite Link'}
            </Button>
          </div>
        </div>

        {/* Referral Link & Code Redemption Strip */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-center">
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

      {/* 4. Redeem Earned Coins for Ad-Free */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
              Redeem Coins for Ad-Free Days
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Prefer spending free earned coins? Unlock ad-free time without any payment.
            </p>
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
                className="p-5 rounded-2xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-800 game-card flex flex-col justify-between gap-4"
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
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {plan.badgeText}
                    </span>
                  </div>
                  <h3 className="text-base font-bold">{plan.label}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {plan.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <p className="text-lg font-extrabold tabular-nums text-amber-600 dark:text-amber-400">
                    {plan.coinCost.toLocaleString()} Coins
                  </p>
                  <Button
                    variant={isPopular ? 'primary' : 'secondary'}
                    size="sm"
                    fullWidth
                    disabled={!affordable || busyAction === plan.id}
                    onClick={() => void handleSubscribeCoins(plan.id)}
                  >
                    {busyAction === plan.id
                      ? 'Activating...'
                      : isAdFreeActive
                        ? `Extend +${plan.durationDays}d`
                        : affordable
                          ? `Redeem ${plan.label}`
                          : `Need ${plan.coinCost} Coins`}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Economy Rules & Transaction Ledger */}
      <section className="p-4 rounded-2xl bg-slate-100/80 dark:bg-[#11192a]/60 border border-slate-200 dark:border-slate-800 flex items-start gap-3 text-xs text-slate-600 dark:text-slate-400">
        <span className="w-8 h-8 rounded-lg bg-blue-500/12 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
          <Shield size={16} />
        </span>
        <p className="leading-relaxed">
          <strong>Coin Economy:</strong> Online Quick Match entry is{' '}
          <strong>{COIN_ECONOMY.ONLINE_MATCH_ENTRY_FEE} coins</strong> (pays{' '}
          <strong>+{COIN_ECONOMY.ONLINE_MATCH_WIN_PAYOUT}</strong> on win, refunded on cancel) · Offline vs AI win awards{' '}
          <strong>+5 to +30 coins</strong> (Easy +5 · Medium +10 · Hard +18 · Expert +30) · Private Friend Rooms are{' '}
          <strong>free</strong> · Display Name edit costs{' '}
          <strong>{COIN_ECONOMY.DISPLAY_NAME_CHANGE_COST} coins</strong> &amp; Username costs{' '}
          <strong>{COIN_ECONOMY.USERNAME_CHANGE_COST} coins</strong> (1/yr).
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base sm:text-lg font-bold">Transaction Ledger</h2>
        {wallet.transactions.length === 0 ? (
          <EmptyState
            icon={<Receipt size={22} />}
            title="No Coin Transactions Yet"
            description="Claim daily coins, watch an AdMob video, or win a match to see your history."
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
                      Bal: {tx.balanceAfter.toLocaleString()}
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

      {/* Monthly Pass Checkout Modal */}
      <Modal
        isOpen={Boolean(checkoutPass)}
        onClose={() => {
          if (busyAction?.startsWith('checkout_')) return;
          setCheckoutPass(null);
        }}
        title={checkoutPass ? checkoutPass.label : 'Monthly Pass Checkout'}
        subtitle={
          checkoutPass
            ? `${checkoutPass.durationDays} Days Ad-Free + ${checkoutPass.bonusCoins.toLocaleString()} Bonus Coins`
            : undefined
        }
        maxWidthClass="max-w-lg"
      >
        {checkoutPass && checkoutPrice && (
          <div className="space-y-5">
            {/* Order Summary */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total Due
                </p>
                <p className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                  {checkoutPrice.formatted}
                </p>
                {selectedCurrency !== 'USD' && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Equivalent to ${checkoutPass.usdPrice.toFixed(2)} USD
                  </p>
                )}
              </div>
              <select
                aria-label="Change checkout currency"
                value={selectedCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value as CurrencyCode)}
                className="min-h-[38px] px-2.5 rounded-xl bg-white dark:bg-[#11192a] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100"
              >
                {SUPPORTED_CURRENCIES.map((cur) => (
                  <option key={cur.code} value={cur.code}>
                    {cur.code} ({cur.symbol})
                  </option>
                ))}
              </select>
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Select Payment Method
              </p>
              <div className="space-y-2">
                {PAYMENT_METHODS.map((method) => {
                  const Icon = method.icon;
                  const active = paymentMethod === method.id;
                  return (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => {
                        soundService.playClick();
                        setPaymentMethod(method.id);
                      }}
                      className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-500/8 border-blue-500 ring-1 ring-blue-500/25'
                          : 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <Icon size={17} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {method.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {method.subtitle}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          active
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {active && <Check size={12} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Honest Gateway Notice */}
            <div className="p-3.5 rounded-xl bg-slate-100/90 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-400">
              <ShieldCheck size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                {paymentConfig?.billingMode === 'live_gateway'
                  ? 'Encrypted gateway checkout active. Card & Google Pay details stay strictly inside your payment provider.'
                  : 'Sandbox Checkout Preview: activates your Monthly Pass & bonus coins for testing without collecting raw card details.'}
              </p>
            </div>

            {checkoutError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {checkoutError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <Button
                variant="ghost"
                fullWidth
                disabled={Boolean(busyAction?.startsWith('checkout_'))}
                onClick={() => setCheckoutPass(null)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                fullWidth
                disabled={Boolean(busyAction?.startsWith('checkout_'))}
                onClick={() => void handleConfirmMonthlyPassPurchase()}
              >
                {busyAction?.startsWith('checkout_')
                  ? 'Confirming Pass...'
                  : `Confirm ${checkoutPrice.formatted}`}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
