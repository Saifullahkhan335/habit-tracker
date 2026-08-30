import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { Habit } from '../../types';

const SUPPORTED = Platform.OS !== 'web';

if (SUPPORTED) {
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
  if (!SUPPORTED) return false;
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  const result = await Notifications.requestPermissionsAsync();
  return result.granted;
}

function reminderIdentifier(habitId: string): string {
  return `habit-reminder-${habitId}`;
}

export async function scheduleHabitReminder(habit: Habit): Promise<void> {
  if (!SUPPORTED) return;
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
  if (!SUPPORTED) return;
  await Notifications.cancelScheduledNotificationAsync(reminderIdentifier(habitId));
}

export async function cancelAllReminders(): Promise<void> {
  if (!SUPPORTED) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}
