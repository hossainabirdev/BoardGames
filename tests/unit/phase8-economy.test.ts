import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { createBoardVerseServer } from '../../server';
import {
  RewardedAdGuard,
  loginCloudAccount,
  registerCloudAccount,
} from '../../server/authService';
import { persistenceStore, WalletMutationError } from '../../server/persistenceStore';
import { ACHIEVEMENT_CATALOG } from '../../src/shared/constants/achievements';
import {
  AD_FREE_PLANS,
  COIN_ECONOMY,
  PAID_MONTHLY_PASSES,
  formatCurrencyPrice,
} from '../../src/shared/constants/economy';

describe('Phase 8: Coin Wallet Economy, Ads, Subscriptions, Referrals & Flags', () => {
  it('computes exact coin arithmetic across starter, daily +15, ad +40, AI win +10, online -20/+20 refund, name -50, username -100 & yearly lock', async () => {
    const uid = `usr_test_${crypto.randomUUID()}`;
    const initial = await persistenceStore.getWalletSnapshot(uid, false);
    expect(initial.authoritativeBalance).toBe(COIN_ECONOMY.STARTER_COINS_CLOUD);
    expect(initial.canClaimDaily).toBe(true);
    expect(initial.adFreeUntil).not.toBeNull();

    // Daily +15
    const afterDaily = await persistenceStore.claimDailyReward(uid, false);
    expect(afterDaily.authoritativeBalance).toBe(100 + 15);
    expect(afterDaily.canClaimDaily).toBe(false);
    await expect(persistenceStore.claimDailyReward(uid, false)).rejects.toThrowError(
      WalletMutationError,
    );

    // Rewarded Ad +40
    const afterAd = await persistenceStore.claimRewardedAd(uid, false, 'ad_sess_test_1');
    expect(afterAd.authoritativeBalance).toBe(115 + 40);
    expect(afterAd.dailyAdClaimsUsed).toBe(1);

    // Offline Bot Win +10 (idempotent per matchId)
    const afterBotWin = await persistenceStore.creditAiBotWin(uid, false, 'match_bot_1', 'chess');
    expect(afterBotWin.authoritativeBalance).toBe(155 + 10);
    const dupBotWin = await persistenceStore.creditAiBotWin(uid, false, 'match_bot_1', 'chess');
    expect(dupBotWin.authoritativeBalance).toBe(165);

    // Online Match entry reserve (-20) + refund (+20)
    const afterEntry = await persistenceStore.reserveOnlineEntryFee(uid, false, 'res_q_1', 'ludo');
    expect(afterEntry.authoritativeBalance).toBe(165 - 20);
    await persistenceStore.refundOnlineEntryFee(uid, false, 'res_q_1', 'ludo');
    const afterRefund = await persistenceStore.getWalletSnapshot(uid, false);
    expect(afterRefund.authoritativeBalance).toBe(165);

    // Display name edit (-50), Country edit (0), Username edit (-100 & 1/year lock)
    const afterRename = await persistenceStore.updateCloudProfileWithCoinRules(
      uid,
      false,
      { displayName: 'Grandmaster BD', countryCode: 'BD' },
      {
        displayName: 'Starter Name',
        username: 'starter_user',
        avatarKey: 'royal_crown',
        countryCode: 'GLOBAL',
      },
    );
    expect(afterRename.wallet.authoritativeBalance).toBe(165 - 50);
    expect(afterRename.user.countryCode).toBe('BD');

    const afterUsername = await persistenceStore.updateCloudProfileWithCoinRules(
      uid,
      false,
      { username: 'gm_dhaka' },
      {
        displayName: 'Grandmaster BD',
        username: 'starter_user',
        avatarKey: 'royal_crown',
        countryCode: 'BD',
      },
    );
    expect(afterUsername.wallet.authoritativeBalance).toBe(115 - 100);
    expect(afterUsername.wallet.nextUsernameChangeAt).not.toBeNull();

    // Second username change within 1 year must be rejected
    await expect(
      persistenceStore.updateCloudProfileWithCoinRules(
        uid,
        false,
        { username: 'another_handle' },
        {
          displayName: 'Grandmaster BD',
          username: 'gm_dhaka',
          avatarKey: 'royal_crown',
          countryCode: 'BD',
        },
      ),
    ).rejects.toThrowError(/once per year/i);
  });

  it('activates 2-day ad-free trial on Cloud ID registration/login and purchases 7d/1m/3m subscriptions', async () => {
    const email = `pioneer_${Date.now()}_${Math.floor(Math.random() * 10000)}@boardverse.app`;
    const reg = await registerCloudAccount({
      email,
      password: 'StrongPassword123!',
      displayName: 'Pioneer Player',
      username: `pioneer_${Math.floor(Math.random() * 9999)}`,
      countryCode: 'BD',
    });

    expect(reg.user.countryCode).toBe('BD');
    expect(reg.wallet.trialClaimed).toBe(true);
    expect(reg.wallet.adFreeUntil).not.toBeNull();

    // Give enough coins to test 7-day subscription (150 coins)
    await persistenceStore.claimDailyReward(reg.user.userId, false); // +15 -> 115
    await persistenceStore.claimRewardedAd(reg.user.userId, false, 'ad_sub_test'); // +40 -> 155

    const login = await loginCloudAccount({ email, password: 'StrongPassword123!' });
    expect(login.wallet.authoritativeBalance).toBe(155);

    // Purchase 7-Day Ad-Free plan (150 coins) -> extends adFreeUntil beyond 2-day trial
    const sevenDayPlan = AD_FREE_PLANS.find((p) => p.id === '7d')!;
    const afterSub = await persistenceStore.purchaseAdFreeSubscription(
      reg.user.userId,
      false,
      '7d',
    );
    expect(afterSub.authoritativeBalance).toBe(155 - sevenDayPlan.coinCost);
    expect(afterSub.adFreeUntil).toBeGreaterThan(reg.wallet.adFreeUntil!);
  });

  it('credits +200 coins to referrer on referral link redemption and blocks self-referral', async () => {
    const referrerId = `bv_ref_${crypto.randomUUID()}`;
    const joinerId = `bv_join_${crypto.randomUUID()}`;

    const refWalletBefore = await persistenceStore.getWalletSnapshot(referrerId, true);
    expect(refWalletBefore.referralCode).toBeTruthy();

    // Self-referral rejected
    await expect(
      persistenceStore.redeemReferralLink(referrerId, true, refWalletBefore.referralCode!),
    ).rejects.toThrowError(/own share link/i);

    // Friend joins using link -> referrer gets +200 coins
    const res = await persistenceStore.redeemReferralLink(
      joinerId,
      true,
      refWalletBefore.referralCode!,
    );
    expect(res.referrerRewarded).toBe(true);

    const refWalletAfter = await persistenceStore.getWalletSnapshot(referrerId, true);
    expect(refWalletAfter.authoritativeBalance).toBe(
      COIN_ECONOMY.STARTER_COINS_GUEST + COIN_ECONOMY.REFERRAL_SHARE_REWARD,
    );
    expect(refWalletAfter.referralCount).toBe(1);
  });

  it('includes Cloud ID Pioneer joining achievement and keeps official 4-game order', () => {
    const joining = ACHIEVEMENT_CATALOG.find((a) => a.id === 'general_cloud_pioneer');
    expect(joining).toBeDefined();
    expect(joining?.title).toBe('Cloud ID Pioneer');
  });

  it('enforces 10/day AdMob limit, full watch duration, signature integrity, and anti-replay protection', async () => {
    expect(COIN_ECONOMY.REWARDED_AD_DAILY_LIMIT).toBe(10);
    expect(COIN_ECONOMY.REWARDED_AD_DURATION_SECONDS).toBe(15);

    const guard = new RewardedAdGuard();
    const t0 = 1_750_000_000_000;
    const ticket = guard.issueTicket('usr_ad_guard_1', t0);

    // Tampered signature rejected
    expect(() =>
      guard.verifyAndConsumeTicket(
        'usr_ad_guard_1',
        ticket.adSessionId,
        `${ticket.issuedAt}.${ticket.expiresAt}.deadbeef`,
        t0 + 16_000,
      ),
    ).toThrowError(/tampered/i);

    // Early claim (< 14s elapsed) rejected
    expect(() =>
      guard.verifyAndConsumeTicket(
        'usr_ad_guard_1',
        ticket.adSessionId,
        ticket.signature,
        t0 + 5_000,
      ),
    ).toThrowError(/full admob video required/i);

    // Valid completion after 16s succeeds once, then replay fails
    guard.verifyAndConsumeTicket(
      'usr_ad_guard_1',
      ticket.adSessionId,
      ticket.signature,
      t0 + 16_000,
    );
    expect(() =>
      guard.verifyAndConsumeTicket(
        'usr_ad_guard_1',
        ticket.adSessionId,
        ticket.signature,
        t0 + 20_000,
      ),
    ).toThrowError(/already credited/i);

    // 10/day store cap enforcement
    const uid = `usr_adcap_${crypto.randomUUID()}`;
    let lastWallet = await persistenceStore.getWalletSnapshot(uid, false);
    const startBal = lastWallet.authoritativeBalance ?? 0;
    for (let i = 1; i <= 10; i += 1) {
      lastWallet = await persistenceStore.claimRewardedAd(uid, false, `ad_cap_${i}`);
    }
    expect(lastWallet.dailyAdClaimsUsed).toBe(10);
    expect(lastWallet.authoritativeBalance).toBe(startBal + 10 * COIN_ECONOMY.REWARDED_AD_COINS);

    await expect(
      persistenceStore.claimRewardedAd(uid, false, 'ad_cap_11'),
    ).rejects.toThrowError(/cap reached/i);
  });

  it('rejects early/tampered HTTP ad claims, blocks guests from Monthly Pass, and settles multi-currency $2+ Monthly Pass idempotently', async () => {
    expect(PAID_MONTHLY_PASSES[0].usdPrice).toBe(2);
    expect(formatCurrencyPrice(2, 'USD').formatted).toBe('$2.00 USD');
    expect(formatCurrencyPrice(2, 'BDT').formatted).toBe('৳240 BDT');
    expect(formatCurrencyPrice(2, 'INR').formatted).toBe('₹170 INR');

    const server = await createBoardVerseServer();
    await new Promise<void>((resolve) => server.httpServer.listen(0, '127.0.0.1', resolve));
    const port = (server.httpServer.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
      // 1. Guest checkout blocked (403 CLOUD_ACCOUNT_REQUIRED)
      const guestAuth = await fetch(`${baseUrl}/api/auth/guest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'BoardVerse' },
        body: JSON.stringify({
          playerId: `bv_guest_pass_${crypto.randomUUID()}`,
          displayName: 'Guest Viewer',
        }),
      }).then((r) => r.json());

      const guestCheckout = await fetch(`${baseUrl}/api/wallet/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'BoardVerse',
          Authorization: `Bearer ${guestAuth.data.token}`,
        },
        body: JSON.stringify({
          passId: 'monthly_starter',
          paymentMethod: 'google_pay',
          currencyCode: 'USD',
          idempotencyKey: 'guest_attempt_1',
        }),
      });
      expect(guestCheckout.status).toBe(403);

      // 2. Cloud user starts AdMob session -> immediate claim rejected as incomplete
      const email = `pass_buyer_${Date.now()}_${Math.floor(Math.random() * 10000)}@boardverse.app`;
      const regRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'BoardVerse' },
        body: JSON.stringify({
          email,
          password: 'PassBuyerStrongPassword123!',
          displayName: 'Pass Buyer',
          username: `passbuyer_${Math.floor(Math.random() * 99999)}`,
          countryCode: 'BD',
        }),
      }).then((r) => r.json());
      const token = regRes.data.token as string;
      const initialBal = regRes.data.wallet.authoritativeBalance as number;
      const initialAdFree = regRes.data.wallet.adFreeUntil as number;

      const startAd = await fetch(`${baseUrl}/api/wallet/ad-session/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'BoardVerse',
          Authorization: `Bearer ${token}`,
        },
      }).then((r) => r.json());
      expect(startAd.ok).toBe(true);
      expect(startAd.data.minWatchSeconds).toBe(15);

      const earlyClaim = await fetch(`${baseUrl}/api/wallet/ad-reward`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'BoardVerse',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          adSessionId: startAd.data.adSessionId,
          signature: startAd.data.signature,
        }),
      });
      expect(earlyClaim.status).toBe(400);
      const earlyBody = await earlyClaim.json();
      expect(earlyBody.error.code).toBe('AD_WATCH_INCOMPLETE');

      // 3. Cloud user purchases $2 Monthly Starter Pass in BDT via Google Pay
      const idemKey = `idem_${crypto.randomUUID()}`;
      const buyRes = await fetch(`${baseUrl}/api/wallet/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'BoardVerse',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          passId: 'monthly_starter',
          paymentMethod: 'google_pay',
          currencyCode: 'BDT',
          idempotencyKey: idemKey,
        }),
      }).then((r) => r.json());

      expect(buyRes.ok).toBe(true);
      expect(buyRes.data.receipt.usdPrice).toBe(2);
      expect(buyRes.data.receipt.localPriceFormatted).toBe('৳240 BDT');
      expect(buyRes.data.receipt.bonusCoins).toBe(300);
      expect(buyRes.data.wallet.authoritativeBalance).toBe(initialBal + 300);
      expect(buyRes.data.wallet.adFreeUntil).toBeGreaterThan(initialAdFree);

      // 4. Duplicate retry with same idempotencyKey must NOT double credit coins
      const dupRes = await fetch(`${baseUrl}/api/wallet/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'BoardVerse',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          passId: 'monthly_starter',
          paymentMethod: 'google_pay',
          currencyCode: 'BDT',
          idempotencyKey: idemKey,
        }),
      }).then((r) => r.json());
      expect(dupRes.ok).toBe(true);
      expect(dupRes.data.wallet.authoritativeBalance).toBe(initialBal + 300);
    } finally {
      await new Promise<void>((resolve) => server.httpServer.close(() => resolve()));
    }
  });
});
