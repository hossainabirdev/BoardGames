export interface AdPlatformStatus {
  platform: 'web' | 'android_capacitor';
  isBannerSupported: boolean;
  isRewardedSupported: boolean;
  testBannerUnitId: string;
  testRewardedUnitId: string;
  unavailableReason: string;
}

class AdService {
  // Official Google AdMob Android Test Unit IDs (development only)
  private readonly testBannerUnitId = 'ca-app-pub-3940256099942544/6300978111';
  private readonly testRewardedUnitId = 'ca-app-pub-3940256099942544/5224354917';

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
      unavailableReason:
        'Rewarded ads and native AdMob banners require the Android Capacitor runtime and Phase 8 SSV verification.',
    };
  }
}

export const adService = new AdService();
