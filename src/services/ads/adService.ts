export interface AdPlatformStatus {
  platform: 'web' | 'android_capacitor';
  isBannerSupported: boolean;
  isRewardedSupported: boolean;
  testBannerUnitId: string;
  testRewardedUnitId: string;
  // Production AdMob IDs registered 9 Dec 2026 (unpublished app "BoardGames").
  // Real ad serving still needs the native Android shell (Mobile Ads SDK) —
  // the IDs alone do not show real ads in the TWA build.
  appId: string;
  productionRewardedUnitId: string;
  unavailableReason: string;
}

class AdService {
  // Official Google AdMob Android Test Unit IDs (development only)
  private readonly testBannerUnitId = 'ca-app-pub-3940256099942544/6300978111';
  private readonly testRewardedUnitId = 'ca-app-pub-3940256099942544/5224354917';

  // Production AdMob IDs — AdMob app "BoardGames" (Android, unpublished),
  // rewarded ad unit "BoardGames Rewarded" (1 Coins), created 9 Dec 2026.
  private readonly appId = 'ca-app-pub-7159795612176093~1461976546';
  private readonly productionRewardedUnitId =
    'ca-app-pub-7159795612176093/5243815594';

  getStatus(): AdPlatformStatus {
    const isNativeCapacitor =
      typeof window !== 'undefined' &&
      Boolean(
        (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
          .Capacitor?.isNativePlatform?.(),
      );

    if (isNativeCapacitor) {
      return {
        platform: 'android_capacitor',
        isBannerSupported: false, // Enabled in Phase 8 AdMob plugin setup
        isRewardedSupported: false,
        testBannerUnitId: this.testBannerUnitId,
        testRewardedUnitId: this.testRewardedUnitId,
        appId: this.appId,
        productionRewardedUnitId: this.productionRewardedUnitId,
        unavailableReason:
          'AdMob native plugin and server-side reward verification activate in Phase 8.',
      };
    }

    return {
      platform: 'web',
      isBannerSupported: false,
      isRewardedSupported: false,
      testBannerUnitId: this.testBannerUnitId,
      testRewardedUnitId: this.testRewardedUnitId,
      appId: this.appId,
      productionRewardedUnitId: this.productionRewardedUnitId,
      unavailableReason:
        'Rewarded ads and native AdMob banners require the Android Capacitor runtime and Phase 8 SSV verification.',
    };
  }
}

export const adService = new AdService();
