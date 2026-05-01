// AppState — single Context that owns plan, profile, logs, and derived state
// like "today's workout" and "current streak". All screens read from here.

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import type { User } from '@supabase/supabase-js';

import type { GeneratedPlan } from '../ai/generatePlan';
import { getCurrentSession, onAuthChange } from '../db/auth';
import {
  configureNotificationHandler,
  scheduleNextWeek,
  type NotificationSettings,
} from '../notifications/scheduler';
import type { SetLog, UserProfile, Workout, WorkoutLog } from '../types/plan';
import * as storage from './storage';

interface AppStateValue {
  // raw state
  loading: boolean;
  user: User | null;
  plan: GeneratedPlan | null;
  planCreatedAt: string | null;
  profile: UserProfile;
  workoutLogs: WorkoutLog[];
  setLogs: SetLog[];
  notificationSettings: NotificationSettings;

  // derived
  todayWorkout: Workout | null;
  currentStreak: number;

  // mutations
  setPlan: (plan: GeneratedPlan) => Promise<void>;
  clearPlan: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  logSet: (entry: Omit<SetLog, 'id' | 'loggedAt'>) => Promise<void>;
  completeWorkout: (workoutId: string, opts?: { showedUp?: boolean; difficulty?: 1 | 2 | 3 | 4 | 5 }) => Promise<void>;
  updateNotificationSettings: (
    patch: Partial<NotificationSettings>
  ) => Promise<{ scheduledCount: number }>;
}

const AppStateContext = createContext<AppStateValue | null>(null);

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Pick today's workout from the plan's weekly template.
 * Index = (days since plan created) mod 7.
 */
function pickTodayWorkout(plan: GeneratedPlan | null, planCreatedAt: string | null): Workout | null {
  if (!plan || !planCreatedAt) return null;
  const created = new Date(planCreatedAt);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - created.getTime()) / 86400000);
  if (diffDays < 0) return plan.weeklyTemplate[0] ?? null;
  const idx = diffDays % plan.weeklyTemplate.length;
  return plan.weeklyTemplate[idx] ?? null;
}

/**
 * Streak = consecutive days (ending today) with at least one logged workout
 * where showedUp=true. Today doesn't break the streak if it hasn't happened yet.
 */
function computeStreak(logs: WorkoutLog[]): number {
  if (logs.length === 0) return 0;

  const showedUpDays = new Set(
    logs
      .filter((l) => l.showedUp && l.completedAt)
      .map((l) => l.completedAt!.slice(0, 10))
  );

  let streak = 0;
  const cursor = new Date();
  // Start from today; if today not logged, streak still includes earlier days
  // up to the most recent logged day (forgiving).
  let allowSkipToday = true;
  for (let i = 0; i < 365; i++) {
    const day = cursor.toISOString().slice(0, 10);
    if (showedUpDays.has(day)) {
      streak += 1;
      allowSkipToday = false;
    } else if (allowSkipToday && i === 0) {
      // today missing — okay, don't break yet
    } else {
      break;
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [plan, setPlanState] = useState<GeneratedPlan | null>(null);
  const [planCreatedAt, setPlanCreatedAt] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile>(storage.DEFAULT_PROFILE);
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>([]);
  const [setLogs, setSetLogs] = useState<SetLog[]>([]);
  const [notificationSettings, setNotificationSettings] =
    useState<NotificationSettings>({
      enabled: false,
      hour: 18,
      minute: 0,
      leadMinutes: 30,
    });

  // Hydrate from AsyncStorage on mount + configure notification handler + subscribe to auth
  useEffect(() => {
    configureNotificationHandler();
    let cancelled = false;
    (async () => {
      const [planResult, prof, wLogs, sLogs, notifSettings, session] = await Promise.all([
        storage.loadPlan(),
        storage.loadProfile(),
        storage.loadWorkoutLogs(),
        storage.loadSetLogs(),
        storage.loadNotificationSettings(),
        getCurrentSession(),
      ]);
      if (cancelled) return;
      if (planResult) {
        setPlanState(planResult.plan);
        setPlanCreatedAt(planResult.createdAt);
      }
      setProfile(prof);
      setWorkoutLogs(wLogs);
      setSetLogs(sLogs);
      setNotificationSettings(notifSettings);
      setUser(session?.user ?? null);
      setLoading(false);
    })();

    // Listen for auth changes (sign in / sign out from anywhere)
    const unsubscribe = onAuthChange((nextUser) => {
      setUser(nextUser);
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const setPlan = useCallback(
    async (next: GeneratedPlan) => {
      const createdAt = await storage.savePlan(next);
      setPlanState(next);
      setPlanCreatedAt(createdAt);
      // Re-schedule reminders if user has notifications on. Fire-and-forget.
      if (notificationSettings.enabled) {
        void scheduleNextWeek(next, createdAt, notificationSettings).catch((err) =>
          console.warn('[notifications] reschedule on plan save failed:', err)
        );
      }
    },
    [notificationSettings]
  );

  const clearPlan = useCallback(async () => {
    await storage.clearPlan();
    setPlanState(null);
    setPlanCreatedAt(null);
  }, []);

  const updateNotificationSettings = useCallback(
    async (patch: Partial<NotificationSettings>) => {
      const next = { ...notificationSettings, ...patch };
      await storage.saveNotificationSettings(next);
      setNotificationSettings(next);
      if (next.enabled && plan && planCreatedAt) {
        return scheduleNextWeek(plan, planCreatedAt, next);
      }
      // Disabled — no-op (caller can call cancelAllReminders separately if needed).
      return { scheduledCount: 0 };
    },
    [notificationSettings, plan, planCreatedAt]
  );

  const updateProfile = useCallback(async (patch: Partial<UserProfile>) => {
    setProfile((prev) => {
      const merged = { ...prev, ...patch };
      void storage.saveProfile(merged);
      return merged;
    });
  }, []);

  const logSet = useCallback(async (entry: Omit<SetLog, 'id' | 'loggedAt'>) => {
    const full: SetLog = {
      ...entry,
      id: makeId(),
      loggedAt: new Date().toISOString(),
    };
    setSetLogs((prev) => {
      const next = [...prev, full];
      void storage.saveSetLogs(next);
      return next;
    });
  }, []);

  const completeWorkout = useCallback(
    async (
      workoutId: string,
      opts: { showedUp?: boolean; difficulty?: 1 | 2 | 3 | 4 | 5 } = {}
    ) => {
      setWorkoutLogs((prev) => {
        const existing = prev.find((l) => l.workoutId === workoutId);
        const completedAt = new Date().toISOString();
        const showedUp = opts.showedUp ?? true;
        let next: WorkoutLog[];
        if (existing) {
          next = prev.map((l) =>
            l.workoutId === workoutId
              ? { ...l, completedAt, showedUp, perceivedDifficulty: opts.difficulty }
              : l
          );
        } else {
          next = [
            ...prev,
            {
              workoutId,
              startedAt: completedAt,
              completedAt,
              showedUp,
              perceivedDifficulty: opts.difficulty,
            },
          ];
        }
        void storage.saveWorkoutLogs(next);
        return next;
      });
    },
    []
  );

  const todayWorkout = useMemo(
    () => pickTodayWorkout(plan, planCreatedAt),
    [plan, planCreatedAt]
  );
  const currentStreak = useMemo(() => computeStreak(workoutLogs), [workoutLogs]);

  const value: AppStateValue = {
    loading,
    user,
    plan,
    planCreatedAt,
    profile,
    workoutLogs,
    setLogs,
    notificationSettings,
    todayWorkout,
    currentStreak,
    setPlan,
    clearPlan,
    updateProfile,
    logSet,
    completeWorkout,
    updateNotificationSettings,
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used inside <AppStateProvider>');
  return ctx;
}
