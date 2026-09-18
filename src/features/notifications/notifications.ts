import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { Habit } from '../../types';

// expo-notifications' barrel import is fatal under Expo Go on Android. The
// chain, verified in expo-notifications 57.0.15: index.js pulls in
// DevicePushTokenAutoRegistration.fx, which calls addPushTokenListener() at
// module scope -> warnOfExpoGoPushUsage(), which does `throw new Error(...)`
// when Platform.OS === 'android' and the app is running in Expo Go (it only
// console.warns on iOS). That happens during import, so it takes down the
// whole bundle with "[runtime not ready]" before anything renders — no
// try/catch at the call site can help.
//
// But what Expo removed from Expo Go in SDK 53 is PUSH notifications, and
// that throw is push-specific too — it only reaches us because a module-scope
// side effect drags it into the barrel. This app never touches push: it
// schedules LOCAL notifications and nothing else. So under Expo Go on Android
// the handful of submodules it actually needs are required directly, which
// skips index.js and the side effect with it. None of them import
// TokenEmitter, DevicePushTokenAutoRegistration.fx or warnOfExpoGoPushUsage —
// each pulls in only expo-modules-core and its own native proxy.
//
// Everywhere else — a dev build, a standalone APK, Expo Go on iOS — the normal
// barrel import is used. It's the supported entry point, and reaching into
// build/ internals is only worth doing where the barrel can't load at all.
const IN_EXPO_GO = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const NEEDS_LOCAL_ONLY_SHIM = IN_EXPO_GO && Platform.OS === 'android';

// The slice of the API this file uses. That it's all local-notification
// surface is what makes the shim below a complete substitute rather than a
// partial one — if something push-shaped ever gets added here, it won't
// typecheck against the Expo Go path.
type NotificationsApi = Pick<
  typeof import('expo-notifications'),
  | 'setNotificationHandler'
  | 'setNotificationChannelAsync'
  | 'setNotificationCategoryAsync'
  | 'getPermissionsAsync'
  | 'requestPermissionsAsync'
  | 'scheduleNotificationAsync'
  | 'getAllScheduledNotificationsAsync'
  | 'cancelScheduledNotificationAsync'
  | 'cancelAllScheduledNotificationsAsync'
  | 'addNotificationResponseReceivedListener'
  | 'getLastNotificationResponse'
  | 'clearLastNotificationResponse'
  | 'AndroidImportance'
  | 'SchedulableTriggerInputTypes'
>;

/* eslint-disable @typescript-eslint/no-var-requires */
function loadNotifications(): NotificationsApi | null {
  if (Platform.OS === 'web') return null;
  if (!NEEDS_LOCAL_ONLY_SHIM) return require('expo-notifications');
  try {
    // Metro picks the .android.js / .native.js variant of each of these paths
    // exactly as it would when resolving them through the barrel.
    return {
      ...require('expo-notifications/build/Notifications.types'),
      ...require('expo-notifications/build/NotificationChannelManager.types'),
      ...require('expo-notifications/build/NotificationsHandler'),
      ...require('expo-notifications/build/NotificationPermissions'),
      ...require('expo-notifications/build/NotificationsEmitter'),
      ...require('expo-notifications/build/setNotificationChannelAsync'),
      ...require('expo-notifications/build/setNotificationCategoryAsync'),
      ...require('expo-notifications/build/scheduleNotificationAsync'),
      ...require('expo-notifications/build/getAllScheduledNotificationsAsync'),
      ...require('expo-notifications/build/cancelScheduledNotificationAsync'),
      ...require('expo-notifications/build/cancelAllScheduledNotificationsAsync'),
    } as NotificationsApi;
  } catch (error) {
    // Every native proxy above is a requireNativeModule() call, so this is
    // what an Expo Go that ships no local-notification module would look like.
    // Falling back to null keeps the app working, minus reminders.
    console.warn('[notifications] local notifications unavailable under Expo Go:', error);
    return null;
  }
}
/* eslint-enable @typescript-eslint/no-var-requires */

const Notifications = loadNotifications();

// Android won't display a notification that isn't attached to a channel. One
// is created for reminders rather than relying on expo-notifications' unnamed
// "Miscellaneous" fallback, so the habit reminders show up under their own
// name in system settings and at an importance that actually surfaces them.
const ANDROID_CHANNEL_ID = 'habit-reminders';

// The action buttons a reminder carries are defined once, as a "category"
// the OS has to know about before it delivers a notification referencing it.
//
// These identifiers are camelCase, unlike the kebab-case used for the channel
// and the scheduling identifiers below, because expo-notifications warns that
// a category identifier containing ":" or "-" may not work as expected.
const REMINDER_CATEGORY_ID = 'habitReminder';
const ACTION_LOG = 'logHabit';
const ACTION_SNOOZE = 'snoozeReminder';

// Marks a notification as one of ours, so a response listener can tell a
// habit reminder apart from anything else that might arrive.
const REMINDER_DATA_KIND = 'habitReminder';

export const SNOOZE_MINUTES = 15;

// What a user did with a reminder, once the raw response has been matched to
// a habit. A plain tap on the notification body isn't reported: it already
// opens the app, and there's no further action to take.
export type ReminderAction = {
  habitId: string;
  action: 'log' | 'snooze';
};

async function ensureAndroidChannel(): Promise<void> {
  if (!Notifications || Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: 'Habit reminders',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    vibrationPattern: [0, 250, 250, 250],
  });
}

let categoryReady: Promise<void> | null = null;

// Registered once per app run and then reused: the OS holds onto the category
// across launches, and re-registering it before every schedule call would put
// a write to it in flight while a notification referencing it is delivered.
async function ensureReminderCategory(): Promise<void> {
  if (!Notifications) return;
  if (!categoryReady) {
    categoryReady = Notifications.setNotificationCategoryAsync(REMINDER_CATEGORY_ID, [
      {
        identifier: ACTION_LOG,
        buttonTitle: 'Log it',
        options: {
          // Foregrounding the app is what makes this button trustworthy.
          // With `false` the OS hands the response to JS instead, and that
          // never happens when the app has been killed rather than merely
          // backgrounded (see NotificationAction.opensAppToForeground) — the
          // button would silently do nothing and the habit would go unlogged.
          // A brief app launch is a much smaller cost than a dropped log.
          opensAppToForeground: true,
        },
      },
      {
        identifier: ACTION_SNOOZE,
        buttonTitle: `Snooze ${SNOOZE_MINUTES}m`,
        options: {
          // The opposite trade-off, for the opposite stakes: snoozing without
          // leaving the lock screen is the whole point of the button, and a
          // killed app that drops the snooze loses nothing the user recorded
          // — the habit is still untouched and tomorrow's reminder still fires.
          opensAppToForeground: false,
          isDestructive: false,
        },
      },
    ])
      .then(() => undefined)
      .catch((error) => {
        // Failing here costs the buttons, not the reminder, so it must not
        // take scheduling down with it. Clearing the promise lets the next
        // schedule try again rather than caching the failure for the session.
        categoryReady = null;
        console.warn('[notifications] failed to register reminder actions:', error);
      });
  }
  await categoryReady;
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
  await ensureReminderCategory();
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

// Snoozed copies sit under the same per-habit prefix as the daily reminders
// on purpose: cancelHabitReminder and rescheduleAllReminders both sweep by
// that prefix, so a snooze can't outlive the habit it belongs to. The
// timestamp keeps two snoozes in a row from overwriting each other, and
// "snooze" can never collide with the numeric index above.
function snoozeIdentifier(habitId: string): string {
  return `${habitIdentifierPrefix(habitId)}-snooze-${Date.now()}`;
}

// Everything a reminder needs to show its action buttons and to be traced
// back to its habit when one of them is pressed.
function reminderContent(habit: Habit, body: string) {
  return {
    title: `${habit.emoji} ${habit.name}`,
    body,
    data: { kind: REMINDER_DATA_KIND, habitId: habit.id },
    categoryIdentifier: REMINDER_CATEGORY_ID,
  };
}

export async function scheduleHabitReminder(habit: Habit): Promise<void> {
  if (!Notifications) return;
  try {
    await ensureAndroidChannel();
    await ensureReminderCategory();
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
          content: reminderContent(
            habit,
            habit.reminderTimes.length > 1
              ? `Time ${index + 1} of ${habit.reminderTimes.length} today — log it now?`
              : "Don't forget — you set this intention earlier. Log it now?"
          ),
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

// Puts one extra copy of a habit's reminder a few minutes out, in response to
// the Snooze button. It carries the same actions as the original, so the
// second showing can be logged or snoozed again.
export async function snoozeHabitReminder(
  habit: Habit,
  minutes: number = SNOOZE_MINUTES
): Promise<void> {
  if (!Notifications) return;
  try {
    await ensureAndroidChannel();
    await ensureReminderCategory();
    const { granted } = await Notifications.getPermissionsAsync();
    if (!granted) return;
    await Notifications.scheduleNotificationAsync({
      identifier: snoozeIdentifier(habit.id),
      content: reminderContent(habit, `Snoozed — ready to log it now?`),
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.round(minutes * 60),
        repeats: false,
        channelId: ANDROID_CHANNEL_ID,
      },
    });
  } catch (error) {
    console.warn(`[notifications] failed to snooze "${habit.name}":`, error);
  }
}

function parseReminderResponse(
  response: import('expo-notifications').NotificationResponse
): ReminderAction | null {
  const data = response.notification.request.content.data as
    | Record<string, unknown>
    | null
    | undefined;
  if (!data || data.kind !== REMINDER_DATA_KIND) return null;
  const habitId = typeof data.habitId === 'string' ? data.habitId : null;
  if (!habitId) return null;
  switch (response.actionIdentifier) {
    case ACTION_LOG:
      return { habitId, action: 'log' };
    case ACTION_SNOOZE:
      return { habitId, action: 'snooze' };
    // DEFAULT_ACTION_IDENTIFIER (a tap on the notification itself) and the
    // dismiss action both land here: opening the app is the whole response.
    default:
      return null;
  }
}

// Identifies one press. The scheduling identifier alone isn't enough — a
// DAILY reminder keeps its identifier every day — so the delivery time and
// the button pressed are part of the key.
function responseKey(response: import('expo-notifications').NotificationResponse): string {
  const { notification, actionIdentifier } = response;
  return `${notification.request.identifier}|${notification.date}|${actionIdentifier}`;
}

// Calls `handler` whenever a reminder's action button is pressed, including a
// press that happened while the app wasn't running. Returns an unsubscribe.
export function addReminderActionListener(
  handler: (action: ReminderAction) => void
): () => void {
  if (!Notifications) return () => {};
  const handled = new Set<string>();

  const deliver = (response: import('expo-notifications').NotificationResponse) => {
    const key = responseKey(response);
    if (handled.has(key)) return;
    handled.add(key);
    const action = parseReminderResponse(response);
    if (action) handler(action);
  };

  // A button pressed while the app was killed is already waiting here by the
  // time this runs: the listener below only sees responses that arrive after
  // it is registered, so a cold start launched by "Log it" would otherwise
  // drop the very press that opened the app.
  const initial = Notifications.getLastNotificationResponse();
  if (initial) {
    deliver(initial);
    // Without this the same press replays every time a listener is attached
    // again — on a sign-out and back in, for instance.
    Notifications.clearLastNotificationResponse();
  }

  const sub = Notifications.addNotificationResponseReceivedListener(deliver);
  return () => sub.remove();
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
//
// Given a habit it sends that habit's real reminder, action buttons and all,
// so the buttons can be exercised too — a test notification with dead buttons
// wouldn't tell you whether the live ones work.
export async function sendTestNotification(habit?: Habit): Promise<string> {
  if (!Notifications) {
    return Platform.OS === 'web'
      ? 'Notifications do not run on web — try a device build.'
      : 'Notifications are unavailable in this Expo Go build — try a development build.';
  }
  try {
    const granted = await requestPermissions();
    if (!granted) return 'Permission denied — enable notifications for this app in system settings.';
    await Notifications.scheduleNotificationAsync({
      content: habit
        ? reminderContent(habit, 'Test reminder — the buttons below are live.')
        : { title: '🔔 Test reminder', body: 'Notifications are working.' },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 5,
        repeats: false,
        channelId: ANDROID_CHANNEL_ID,
      },
    });
    return habit
      ? `Scheduled for "${habit.name}" — it should arrive in about 5 seconds.`
      : 'Scheduled — it should arrive in about 5 seconds.';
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
