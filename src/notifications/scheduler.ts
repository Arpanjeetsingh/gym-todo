// Notification scheduling.
//
// Web caveat: expo-notifications has limited web support. On web, permission
// requests + scheduling silently no-op or warn. The "right" platforms are iOS
// and Android, ideally tested via a development build (Expo Go works for local
// notifications but not push).
//
// We schedule LOCAL notifications only — no push server, no token registry.
// This keeps the app fully offline-capable for reminders.

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

import type { GeneratedPlan } from '../ai/generatePlan';
import type { Workout } from '../types/plan';

export interface NotificationSettings {
  enabled: boolean;
  hour: number;          // 0-23, local time of day to start the workout
  minute: number;        // 0-59
  leadMinutes: number;   // notify N minutes BEFORE the time above
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: false,
  hour: 18,        // 6pm default
  minute: 0,
  leadMinutes: 30, // half-hour heads-up
};

/**
 * Configure how notifications behave when received while the app is foregrounded.
 * Call once at app start.
 */
export function configureNotificationHandler(): void {
  // Web doesn't implement setNotificationHandler properly in all SDK versions;
  // guard to avoid runtime warnings in the browser.
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/** Ask the user for permission. Returns true if granted. */
export async function requestPermission(): Promise<boolean> {
  if (Platform.OS === 'web') {
    // Browser permission. Returns 'granted' | 'denied' | 'default'.
    if (typeof Notification === 'undefined') return false;
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    const result = await Notification.requestPermission();
    return result === 'granted';
  }
  const settings = await Notifications.getPermissionsAsync();
  if (settings.granted) return true;
  if (!settings.canAskAgain) return false;
  const ask = await Notifications.requestPermissionsAsync();
  return ask.granted;
}

/** Cancel every notification we've scheduled. Idempotent. */
export async function cancelAllReminders(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}

/**
 * Schedule reminders for the next 7 days based on the plan.
 * Skips rest days (workouts with empty exercises[]).
 *
 * Workouts rotate through plan.weeklyTemplate by day index. The day-0 workout
 * is the one that maps to "today" (matches AppState.pickTodayWorkout logic).
 */
export async function scheduleNextWeek(
  plan: GeneratedPlan,
  planCreatedAt: string,
  settings: NotificationSettings
): Promise<{ scheduledCount: number }> {
  if (!settings.enabled) return { scheduledCount: 0 };
  if (Platform.OS === 'web') {
    // We can't reliably background-schedule on web. Skip silently.
    return { scheduledCount: 0 };
  }
  if (plan.weeklyTemplate.length === 0) return { scheduledCount: 0 };

  await cancelAllReminders();

  const created = new Date(planCreatedAt);
  const now = new Date();
  const daysSinceCreated = Math.floor(
    (now.getTime() - created.getTime()) / 86400000
  );

  let scheduled = 0;

  for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
    const idx = (daysSinceCreated + dayOffset) % plan.weeklyTemplate.length;
    const workout: Workout = plan.weeklyTemplate[idx];
    if (!workout || workout.exercises.length === 0) continue; // rest day

    // Compute fire time: today (or today+offset) at hh:mm minus leadMinutes.
    const target = new Date();
    target.setDate(now.getDate() + dayOffset);
    target.setHours(settings.hour, settings.minute, 0, 0);
    const fireAt = new Date(target.getTime() - settings.leadMinutes * 60_000);

    // Skip if the firing time is in the past (i.e. we're past today's reminder).
    if (fireAt.getTime() <= now.getTime()) continue;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: `Workout in ${settings.leadMinutes} min: ${workout.title}`,
        body: `${workout.exercises.length} exercises · ~${workout.estimatedMinutes} min. Tap to start.`,
        data: { workoutId: workout.id },
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: fireAt,
      },
    });
    scheduled++;
  }

  return { scheduledCount: scheduled };
}

/**
 * Fire a one-off test notification ~10 seconds from now so the user can
 * verify the whole pipeline (permission, channel, sound) works.
 */
export async function fireTestNotification(): Promise<{ ok: boolean; reason?: string }> {
  const granted = await requestPermission();
  if (!granted) return { ok: false, reason: 'Permission denied.' };

  if (Platform.OS === 'web') {
    if (typeof Notification === 'undefined') {
      return { ok: false, reason: 'Web Notification API unavailable.' };
    }
    new Notification('GYM Todo test', {
      body: "If you see this, web notifications work. (They're flaky on web — phone is more reliable.)",
    });
    return { ok: true };
  }

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'GYM Todo test',
      body: 'Notifications are working 🔥',
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 10,
      repeats: false,
    },
  });
  return { ok: true };
}
