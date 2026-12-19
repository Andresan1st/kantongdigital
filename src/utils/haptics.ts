import * as Haptics from 'expo-haptics';

// Haptics are a nicety: never let them throw.
export const tapHaptic = () => Haptics.selectionAsync().catch(() => {});
export const successHaptic = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
export const warningHaptic = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
