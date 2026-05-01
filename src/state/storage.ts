// Typed AsyncStorage wrapper. One file owns all storage keys and (de)serialization.
// If the schema changes, bump SCHEMA_VERSION and migrate.

import AsyncStorage from '@react-native-async-storage/async-storage';

import type { GeneratedPlan } from '../ai/generatePlan';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  type NotificationSettings,
} from '../notifications/scheduler';
import type { UserProfile, WorkoutLog, SetLog } from '../types/plan';

const SCHEMA_VERSION = 1;
const NS = `gym-todo:v${SCHEMA_VERSION}`;

const KEYS = {
  plan: `${NS}:plan`,
  planCreatedAt: `${NS}:planCreatedAt`,
  profile: `${NS}:profile`,
  workoutLogs: `${NS}:workoutLogs`,
  setLogs: `${NS}:setLogs`,
  notificationSettings: `${NS}:notificationSettings`,
} as const;

// --- Plan ---

export async function loadPlan(): Promise<{ plan: GeneratedPlan; createdAt: string } | null> {
  const [planRaw, createdAt] = await Promise.all([
    AsyncStorage.getItem(KEYS.plan),
    AsyncStorage.getItem(KEYS.planCreatedAt),
  ]);
  if (!planRaw || !createdAt) return null;
  try {
    return { plan: JSON.parse(planRaw) as GeneratedPlan, createdAt };
  } catch {
    return null;
  }
}

export async function savePlan(plan: GeneratedPlan): Promise<string> {
  const createdAt = new Date().toISOString();
  await Promise.all([
    AsyncStorage.setItem(KEYS.plan, JSON.stringify(plan)),
    AsyncStorage.setItem(KEYS.planCreatedAt, createdAt),
  ]);
  return createdAt;
}

export async function clearPlan(): Promise<void> {
  await Promise.all([
    AsyncStorage.removeItem(KEYS.plan),
    AsyncStorage.removeItem(KEYS.planCreatedAt),
  ]);
}

// --- Profile ---

export const DEFAULT_PROFILE: UserProfile = {
  id: 'local-user',
  experience: 'intermediate',
  daysPerWeek: 4,
  sessionMinutes: 45,
};

export async function loadProfile(): Promise<UserProfile> {
  const raw = await AsyncStorage.getItem(KEYS.profile);
  if (!raw) return DEFAULT_PROFILE;
  try {
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  await AsyncStorage.setItem(KEYS.profile, JSON.stringify(profile));
}

// --- Logs ---

export async function loadWorkoutLogs(): Promise<WorkoutLog[]> {
  const raw = await AsyncStorage.getItem(KEYS.workoutLogs);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as WorkoutLog[];
  } catch {
    return [];
  }
}

export async function saveWorkoutLogs(logs: WorkoutLog[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.workoutLogs, JSON.stringify(logs));
}

export async function loadSetLogs(): Promise<SetLog[]> {
  const raw = await AsyncStorage.getItem(KEYS.setLogs);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as SetLog[];
  } catch {
    return [];
  }
}

export async function saveSetLogs(logs: SetLog[]): Promise<void> {
  await AsyncStorage.setItem(KEYS.setLogs, JSON.stringify(logs));
}

// --- Notification settings ---

export async function loadNotificationSettings(): Promise<NotificationSettings> {
  const raw = await AsyncStorage.getItem(KEYS.notificationSettings);
  if (!raw) return DEFAULT_NOTIFICATION_SETTINGS;
  try {
    return { ...DEFAULT_NOTIFICATION_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_NOTIFICATION_SETTINGS;
  }
}

export async function saveNotificationSettings(
  settings: NotificationSettings
): Promise<void> {
  await AsyncStorage.setItem(KEYS.notificationSettings, JSON.stringify(settings));
}

export async function clearAll(): Promise<void> {
  await AsyncStorage.multiRemove(Object.values(KEYS));
}
