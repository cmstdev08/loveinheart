import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export async function triggerHaptic(style: 'light' | 'medium' | 'heavy' | 'success' | 'warning' = 'light') {
  try {
    if (Capacitor.isNativePlatform()) {
      if (style === 'success') {
        await Haptics.notification({ type: NotificationType.Success });
      } else if (style === 'warning') {
        await Haptics.notification({ type: NotificationType.Warning });
      } else {
        const map: Record<'light' | 'medium' | 'heavy', ImpactStyle> = {
          light: ImpactStyle.Light,
          medium: ImpactStyle.Medium,
          heavy: ImpactStyle.Heavy,
        };
        await Haptics.impact({ style: map[style] });
      }
      return;
    }

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      const duration = style === 'heavy' ? 40 : style === 'medium' ? 20 : 10;
      navigator.vibrate(duration);
    }
  } catch {
    // Haptics not supported on this device/browser
  }
}
