import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { Habit } from '../../types';

// expo-notifications registers a push-token listener as a side effect of
// being imported at all, and that listener throws in Expo Go on SDK 53+
// (remote push was removed from Expo Go) — crashing the whole app before
// it even renders. We only ever use local scheduled notifications here, so
// skip importing the module entirely under Expo Go instead of a dev build.
const SUPPORTED =
  Platform.OS !== 'web' &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

// eslint-disable-next-line @typescript-eslint/no-var-requires
const Notifications: typeof import('expo-notifications') | null = SUPPORTED
  ? require('expo-notifications')
  : null;

if (Notifications) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function requestPermissions(): Promise<boolean> {
  if (!Notifications) return false;
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  const result = await Notifications.requestPermissionsAsync();
  return result.granted;
}

function reminderIdentifier(habitId: string): string {
  return `habit-reminder-${habitId}`;
}

export async function scheduleHabitReminder(habit: Habit): Promise<void> {
  if (!Notifications) return;
  await cancelHabitReminder(habit.id);
  if (!habit.reminderTime) return;
  const [hour, minute] = habit.reminderTime.split(':').map(Number);
  await Notifications.scheduleNotificationAsync({
    identifier: reminderIdentifier(habit.id),
    content: {
      title: `${habit.emoji} ${habit.name}`,
      body: "Don't forget — you set this intention earlier. Log it now?",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.CALENDAR,
      hour,
      minute,
      repeats: true,
    },
  });
}

export async function cancelHabitReminder(habitId: string): Promise<void> {
  if (!Notifications) return;
  await Notifications.cancelScheduledNotificationAsync(reminderIdentifier(habitId));
}

export async function cancelAllReminders(): Promise<void> {
  if (!Notifications) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}
