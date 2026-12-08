class HapticService {
  private enabled = true;

  configure(enabled: boolean) {
    this.enabled = enabled;
  }

  tap() {
    if (!this.enabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(12);
    }
  }

  success() {
    if (!this.enabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([15, 40, 25]);
    }
  }
}

export const hapticService = new HapticService();
