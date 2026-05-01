import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { adaptPlan } from '@/src/ai/adaptPlan';
import { useAppState } from '@/src/state/AppState';

export default function ProgressScreen() {
  const {
    currentStreak,
    workoutLogs,
    setLogs,
    plan,
    profile,
    setPlan,
  } = useAppState();
  const [replanning, setReplanning] = useState(false);
  const [replanError, setReplanError] = useState<string | null>(null);
  const [lastRationale, setLastRationale] = useState<string | null>(null);

  const handleReplan = () => {
    if (!plan) {
      Alert.alert('No plan to adapt', 'Generate a plan first on the Plan tab.');
      return;
    }
    Alert.alert(
      'Adapt your plan?',
      'The AI will read what you actually did this week and rewrite the plan to fit your real behavior. Your current plan will be replaced.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Adapt',
          onPress: async () => {
            setReplanning(true);
            setReplanError(null);
            try {
              const next = await adaptPlan(profile, plan, workoutLogs, setLogs);
              await setPlan(next);
              setLastRationale(next.rationale || null);
            } catch (err) {
              const msg = (err as Error).message ?? 'Unknown error';
              setReplanError(msg);
              console.error('[adaptPlan] failed:', err);
            } finally {
              setReplanning(false);
            }
          },
        },
      ]
    );
  };

  const stats = useMemo(() => {
    const totalWorkouts = workoutLogs.filter((l) => l.completedAt).length;
    const totalSets = setLogs.length;
    const last7 = workoutLogs.filter((l) => {
      if (!l.completedAt) return false;
      const days = (Date.now() - new Date(l.completedAt).getTime()) / 86400000;
      return days < 7;
    }).length;
    return { totalWorkouts, totalSets, last7 };
  }, [workoutLogs, setLogs]);

  // Recent logs sorted newest first
  const recentLogs = useMemo(() => {
    return [...workoutLogs]
      .filter((l) => l.completedAt)
      .sort((a, b) => (a.completedAt! > b.completedAt! ? -1 : 1))
      .slice(0, 10);
  }, [workoutLogs]);

  const workoutTitleById = useMemo(() => {
    const map = new Map<string, string>();
    plan?.weeklyTemplate.forEach((w) => map.set(w.id, w.title));
    return map;
  }, [plan]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.h1}>Progress</Text>

        <View style={styles.streakCard}>
          <Text style={styles.streakNum}>{currentStreak}</Text>
          <Text style={styles.streakLabel}>day streak 🔥</Text>
        </View>

        <View style={styles.statsRow}>
          <Stat value={stats.totalWorkouts} label="workouts" />
          <Stat value={stats.last7} label="last 7 days" />
          <Stat value={stats.totalSets} label="total sets" />
        </View>

        {plan && stats.totalWorkouts > 0 && (
          <Pressable
            style={[styles.replanBtn, replanning && styles.replanBtnDisabled]}
            onPress={handleReplan}
            disabled={replanning}>
            {replanning ? (
              <View style={styles.btnRow}>
                <ActivityIndicator color="#fff" />
                <Text style={styles.replanBtnText}>  Adapting plan…</Text>
              </View>
            ) : (
              <Text style={styles.replanBtnText}>🧠 Adapt plan to my real behavior</Text>
            )}
          </Pressable>
        )}

        {replanError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorTitle}>Couldn't adapt plan</Text>
            <Text style={styles.errorMsg}>{replanError}</Text>
          </View>
        )}

        {lastRationale && (
          <View style={styles.rationaleBox}>
            <Text style={styles.rationaleTitle}>What changed</Text>
            <Text style={styles.rationaleText}>{lastRationale}</Text>
          </View>
        )}

        <Text style={styles.h2}>Recent</Text>
        {recentLogs.length === 0 ? (
          <Text style={styles.empty}>No completed workouts yet. Log your first set today.</Text>
        ) : (
          recentLogs.map((log) => (
            <View key={log.workoutId + log.completedAt} style={styles.logRow}>
              <View>
                <Text style={styles.logTitle}>
                  {workoutTitleById.get(log.workoutId) ?? 'Workout'}
                </Text>
                <Text style={styles.logDate}>
                  {new Date(log.completedAt!).toLocaleDateString(undefined, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </Text>
              </View>
              <Text style={styles.logBadge}>{log.showedUp ? '✓' : '—'}</Text>
            </View>
          ))
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0b1220' },
  scroll: { padding: 24 },
  h1: { color: '#fff', fontSize: 28, fontWeight: '700', marginBottom: 16 },
  h2: { color: '#fff', fontSize: 18, fontWeight: '700', marginTop: 24, marginBottom: 8 },
  streakCard: {
    padding: 24,
    backgroundColor: '#1a2a40',
    borderRadius: 16,
    alignItems: 'center',
  },
  streakNum: { color: '#fff', fontSize: 64, fontWeight: '800' },
  streakLabel: { color: '#9ab', fontSize: 14, letterSpacing: 1 },
  statsRow: { flexDirection: 'row', gap: 8, marginTop: 16 },
  stat: {
    flex: 1,
    padding: 16,
    backgroundColor: '#1a2a40',
    borderRadius: 12,
    alignItems: 'center',
  },
  statValue: { color: '#fff', fontSize: 24, fontWeight: '800' },
  statLabel: { color: '#9ab', fontSize: 11, marginTop: 4, textAlign: 'center' },
  empty: { color: '#9ab', textAlign: 'center', marginTop: 16, fontSize: 14 },
  replanBtn: {
    marginTop: 16,
    backgroundColor: '#5a3aa3',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  replanBtnDisabled: { opacity: 0.6 },
  btnRow: { flexDirection: 'row', alignItems: 'center' },
  replanBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  errorBox: {
    marginTop: 12,
    backgroundColor: '#3a1818',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#a33',
  },
  errorTitle: { color: '#ffb3b3', fontWeight: '700', marginBottom: 4 },
  errorMsg: { color: '#ffd6d6', fontSize: 13, lineHeight: 18 },
  rationaleBox: {
    marginTop: 12,
    backgroundColor: '#1a2a40',
    padding: 14,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#5a3aa3',
  },
  rationaleTitle: { color: '#c4b5fd', fontSize: 13, fontWeight: '700', marginBottom: 4 },
  rationaleText: { color: '#fff', fontSize: 14, lineHeight: 20 },
  logRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1a2a40',
  },
  logTitle: { color: '#fff', fontSize: 15, fontWeight: '600' },
  logDate: { color: '#9ab', fontSize: 12, marginTop: 2 },
  logBadge: { color: '#5cd87b', fontSize: 18, fontWeight: '700' },
});
