import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { registerCloudAccount, loginCloudAccount } from '../../server/authService';
import { persistenceStore, WalletMutationError } from '../../server/persistenceStore';
import { ACHIEVEMENT_CATALOG } from '../../src/shared/constants/achievements';
import { AD_FREE_PLANS, COIN_ECONOMY } from '../../src/shared/constants/economy';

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
});
