import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { Habit } from '../../types';

// Importing expo-notifications at all crashes the app under Expo Go on
// Android, so the module is never required there. The chain, verified in
// expo-notifications 57.0.15: DevicePushTokenAutoRegistration.fx calls
// addPushTokenListener() at module scope -> warnOfExpoGoPushUsage(), which
// does `throw new Error(...)` when Platform.OS === 'android' and the app is
// running in Expo Go (it only console.warns on iOS). That happens during
// import, so it takes down the whole bundle with "[runtime not ready]"
// before anything renders — no try/catch at the call site can help.
//
// This app only ever schedules LOCAL notifications, which Expo Go does still
// deliver, but there is no way to reach them without importing the module.
// Testing reminders therefore requires a development build or a standalone
// APK, exactly as Expo's own error message says.
const SUPPORTED =
  Platform.OS !== 'web' &&
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

// eslint-disable-next-line @typescript-eslint/no-var-requires
const Notifications: typeof import('expo-notifications') | null = SUPPORTED
  ? require('expo-notifications')
  : null;

// Android won't display a notification that isn't attached to a channel. One
// is created for reminders rather than relying on expo-notifications' unnamed
// "Miscellaneous" fallback, so the habit reminders show up under their own
// name in system settings and at an importance that actually surfaces them.
const ANDROID_CHANNEL_ID = 'habit-reminders';

async function ensureAndroidChannel(): Promise<void> {
  if (!Notifications || Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: 'Habit reminders',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 250, 250, 250],
  });
}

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
  await ensureAndroidChannel();
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted) return true;
  const result = await Notifications.requestPermissionsAsync();
  return result.granted;
}

function habitIdentifierPrefix(habitId: string): string {
  return `habit-reminder-${habitId}`;
}

function reminderIdentifier(habitId: string, index: number): string {
  return `${habitIdentifierPrefix(habitId)}-${index}`;
}

export async function scheduleHabitReminder(habit: Habit): Promise<void> {
  if (!Notifications) return;
  try {
    await ensureAndroidChannel();
    // Always clears first: the habit may have had more reminders a moment ago
    // than it does now, and those extras have to go with it.
    await cancelHabitReminder(habit.id);
    if (habit.reminderTimes.length === 0) return;

    // Scheduling silently does nothing without permission on Android 13+ and
    // on iOS, and the reminder toggle is the only place that asks — so say so
    // rather than leaving a habit that looks scheduled but can never fire.
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) {
      console.warn(`[notifications] not scheduling "${habit.name}": permission not granted`);
      return;
    }

    await Promise.all(
      habit.reminderTimes.map((time, index) => {
        const [hour, minute] = time.split(':').map(Number);
        return Notifications!.scheduleNotificationAsync({
          identifier: reminderIdentifier(habit.id, index),
          content: {
            title: `${habit.emoji} ${habit.name}`,
            body:
              habit.reminderTimes.length > 1
                ? `Time ${index + 1} of ${habit.reminderTimes.length} today — log it now?`
                : "Don't forget — you set this intention earlier. Log it now?",
          },
          // DAILY, not CALENDAR: CalendarTriggerInput is iOS-only, so a
          // CALENDAR trigger never fires on Android. DAILY repeats at
          // hour:minute on both platforms, which is all a reminder needs.
          trigger: {
            type: Notifications!.SchedulableTriggerInputTypes.DAILY,
            hour,
            minute,
            channelId: ANDROID_CHANNEL_ID,
          },
        });
      })
    );
  } catch (error) {
    // Callers fire-and-forget this, so without a catch a scheduling failure
    // is an unhandled rejection nobody ever sees.
    console.warn(`[notifications] failed to schedule reminders for "${habit.name}":`, error);
  }
}

// Re-registers every habit's reminders from scratch. Called once after the
// app hydrates: reminders live in the OS, not in app state, so ones already
// registered by an older build keep whatever (possibly broken) trigger they
// were created with until something re-schedules them.
export async function rescheduleAllReminders(habits: Habit[]): Promise<void> {
  if (!Notifications) return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    // Clears orphans too — reminders belonging to habits that no longer exist.
    await Promise.all(
      scheduled
        .filter((n) => n.identifier.startsWith('habit-reminder-'))
        .map((n) => Notifications!.cancelScheduledNotificationAsync(n.identifier))
    );
    for (const habit of habits) {
      if (habit.reminderTimes.length > 0) await scheduleHabitReminder(habit);
    }
  } catch (error) {
    console.warn('[notifications] failed to re-register reminders:', error);
  }
}

// Fires a one-off notification a few seconds out. Exposed for Developer
// tools: the only way to confirm on a real device that permission, channel
// and delivery all work without waiting for a reminder to come round.
export async function sendTestNotification(): Promise<string> {
  if (!Notifications) {
    return Platform.OS === 'web'
      ? 'Notifications do not run on web — try a device build.'
      : 'Notifications are unavailable in Expo Go — try a development build.';
  }
  try {
    const granted = await requestPermissions();
    if (!granted) return 'Permission denied — enable notifications for this app in system settings.';
    await Notifications.scheduleNotificationAsync({
      content: { title: '🔔 Test reminder', body: 'Notifications are working.' },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 5,
        repeats: false,
        channelId: ANDROID_CHANNEL_ID,
      },
    });
    return 'Scheduled — it should arrive in about 5 seconds.';
  } catch (error) {
    return `Failed: ${String(error)}`;
  }
}

// How many habit reminders the OS currently holds. A habit whose reminders
// were set but which reports 0 here never made it past scheduling.
export async function countScheduledReminders(): Promise<number> {
  if (!Notifications) return 0;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return scheduled.filter((n) => n.identifier.startsWith('habit-reminder-')).length;
}

export async function cancelHabitReminder(habitId: string): Promise<void> {
  if (!Notifications) return;
  // Cancels by prefix rather than by a known set of identifiers, because how
  // many this habit had scheduled isn't knowable from the habit's new state.
  // The bare prefix is the identifier single-reminder builds used, so those
  // get cleaned up too.
  const prefix = habitIdentifierPrefix(habitId);
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier === prefix || n.identifier.startsWith(`${prefix}-`))
      .map((n) => Notifications!.cancelScheduledNotificationAsync(n.identifier))
  );
}

export async function cancelAllReminders(): Promise<void> {
  if (!Notifications) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}
