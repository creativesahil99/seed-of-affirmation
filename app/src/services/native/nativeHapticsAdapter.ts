import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { isNativePlatform } from './platform';

export type HapticCue = 'repetition' | 'stage-up' | 'water' | 'celebrate';

export interface HapticsAdapter {
  trigger(cue: HapticCue, motionEnabled: boolean): void;
}

/**
 * Optional native haptics adapter.
 * No-op on web and strictly respects the user's `motion` preference.
 */
export function createHapticsAdapter(): HapticsAdapter {
  return {
    trigger(cue, motionEnabled) {
      if (!motionEnabled || !isNativePlatform()) return;
      try {
        switch (cue) {
          case 'repetition':
            void Haptics.impact({ style: ImpactStyle.Light });
            break;
          case 'stage-up':
          case 'water':
            void Haptics.impact({ style: ImpactStyle.Medium });
            break;
          case 'celebrate':
            void Haptics.notification({ type: NotificationType.Success });
            break;
        }
      } catch {
        // Never fail UI if haptics hardware is unavailable
      }
    },
  };
}
