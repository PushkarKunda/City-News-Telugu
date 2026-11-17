import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/**
 * Haptics helper — one guarded entry point for every vibration in the app.
 *
 * Call sites used to repeat `if (Platform.OS !== 'web') Haptics.impactAsync(...)`,
 * and several forgot the guard entirely. This module handles the platform check
 * and swallows the rejected promise so a vibration can never break a press
 * handler.
 *
 *   haptics.tap();      // light impact — buttons, cards, tabs
 *   haptics.press();    // medium impact — primary actions
 *   haptics.select();   // selection change — pickers, toggles
 *   haptics.success();  // success notification
 */

const HAPTICS_ENABLED = Platform.OS !== 'web';

function play(action: () => Promise<void>): void {
  if (!HAPTICS_ENABLED) return;
  try {
    action().catch(() => {});
  } catch {
    // Never let a haptic failure bubble up into the UI.
  }
}

export const haptics = {
  tap: () => play(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  press: () => play(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  heavy: () => play(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  select: () => play(() => Haptics.selectionAsync()),
  success: () => play(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => play(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  error: () => play(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
} as const;

export default haptics;
