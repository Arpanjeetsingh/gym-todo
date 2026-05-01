// Workout execution screen.
// Each exercise card has weight + actual-reps inputs (optional). Tapping a set
// pill logs the set with the current input values. First set tap also marks
// the workout as "showed up" so the streak survives early exits.

import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Pressable,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';

import { useAppState } from '@/src/state/AppState';
import type { Exercise, SetLog, Workout } from '@/src/types/plan';

/** Parse "8-10" → 9, "12" → 12, "AMRAP" → 0. */
function midpointReps(target: string): number {
  const trimmed = target.trim();
  if (/amrap/i.test(trimmed)) return 0;
  const range = trimmed.match(/(\d+)\s*[-–]\s*(\d+)/);
  if (range) {
    const lo = parseInt(range[1], 10);
    const hi = parseInt(range[2], 10);
    return Math.round((lo + hi) / 2);
  }
  const single = trimmed.match(/(\d+)/);
  if (single) return parseInt(single[1], 10);
  return 0;
}

/** Most recent SetLog for an exercise, matched by name (survives replans). */
function findLastSet(setLogs: SetLog[], exerciseName: string): SetLog | undefined {
  let best: SetLog | undefined;
  for (const s of setLogs) {
    if (s.exerciseName !== exerciseName) continue;
    if (!best || s.loggedAt > best.loggedAt) best = s;
  }
  return best;
}

export default function WorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { plan, setLogs, logSet, completeWorkout } = useAppState();

  const workout: Workout | null = useMemo(() => {
    if (!plan) return null;
    return plan.weeklyTemplate.find((w) => w.id === id) ?? null;
  }, [plan, id]);

  // Pre-fill weight inputs from the most recent log for that exercise (by name).
  const initialWeights = useMemo(() => {
    const map: Record<string, string> = {};
    if (!workout) return map;
    for (const e of workout.exercises) {
      const last = findLastSet(setLogs, e.name);
      if (last?.weightKg != null) map[e.id] = String(last.weightKg);
    }
    return map;
  }, [workout, setLogs]);

  // Local state
  const [weights, setWeights] = useState<Record<string, string>>(initialWeights);
  const [reps, setReps] = useState<Record<string, string>>({});
  const [completed, setCompleted] = useState<Set<string>>(new Set());

  if (!workout) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <Text style={styles.error}>Workout not found.</Text>
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backBtnText}>Back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const totalSets = workout.exercises.reduce((sum, e) => sum + e.sets, 0);
  const doneCount = completed.size;
  const progressPct = totalSets === 0 ? 0 : Math.round((doneCount / totalSets) * 100);

  const toggleSet = async (exercise: Exercise, setIndex: number) => {
    const key = `${exercise.id}:${setIndex}`;
    const wasCompleted = completed.has(key);

    setCompleted((prev) => {
      const next = new Set(prev);
      if (wasCompleted) next.delete(key);
      else next.add(key);
      return next;
    });

    if (!wasCompleted) {
      const weightStr = weights[exercise.id]?.trim();
      const weightKg = weightStr ? parseFloat(weightStr) : undefined;
      const repsStr = reps[exercise.id]?.trim();
      const repsNum = repsStr ? parseInt(repsStr, 10) : midpointReps(exercise.reps);

      await logSet({
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        workoutId: workout.id,
        setNumber: setIndex + 1,
        reps: Number.isFinite(repsNum) ? repsNum : 0,
        weightKg: Number.isFinite(weightKg as number) ? (weightKg as number) : undefined,
      });

      // First set logged in this workout → mark as showed up.
      if (completed.size === 0) {
        await completeWorkout(workout.id, { showedUp: true });
      }
    }
  };

  const handleFinish = async () => {
    if (doneCount === 0) {
      Alert.alert(
        'No sets logged',
        'Tap at least one set, or use the "tiny win" button on the Today screen.'
      );
      return;
    }
    await completeWorkout(workout.id, { showedUp: true });
    Alert.alert(
      'Nice work 💪',
      `${doneCount}/${totalSets} sets logged. Streak preserved.`,
      [{ text: 'OK', onPress: () => router.back() }]
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{workout.title}</Text>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
        </View>
        <Text style={styles.progressLabel}>
          {doneCount} / {totalSets} sets · {progressPct}%
        </Text>

        {workout.exercises.map((e) => {
          const lastSet = findLastSet(setLogs, e.name);
          return (
            <View key={e.id} style={styles.exerciseCard}>
              <View style={styles.exerciseHeader}>
                <Text style={styles.exerciseName}>{e.name}</Text>
                <Text style={styles.exerciseTarget}>
                  {e.sets} × {e.reps}
                </Text>
              </View>
              <Text style={styles.exerciseRest}>
                {e.restSeconds}s rest
                {lastSet?.weightKg != null
                  ? ` · last: ${lastSet.weightKg}kg`
                  : ''}
              </Text>

              <View style={styles.inputRow}>
                <View style={styles.inputCol}>
                  <Text style={styles.inputLabel}>Weight (kg)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="—"
                    placeholderTextColor="#566"
                    keyboardType="numeric"
                    value={weights[e.id] ?? ''}
                    onChangeText={(t) =>
                      setWeights((prev) => ({ ...prev, [e.id]: t }))
                    }
                  />
                </View>
                <View style={styles.inputCol}>
                  <Text style={styles.inputLabel}>Reps actual</Text>
                  <TextInput
                    style={styles.input}
                    placeholder={String(midpointReps(e.reps) || '—')}
                    placeholderTextColor="#566"
                    keyboardType="numeric"
                    value={reps[e.id] ?? ''}
                    onChangeText={(t) => setReps((prev) => ({ ...prev, [e.id]: t }))}
                  />
                </View>
              </View>

              <View style={styles.setRow}>
                {Array.from({ length: e.sets }).map((_, i) => {
                  const key = `${e.id}:${i}`;
                  const isDone = completed.has(key);
                  return (
                    <Pressable
                      key={i}
                      onPress={() => toggleSet(e, i)}
                      style={[styles.setPill, isDone && styles.setPillDone]}>
                      <Text style={[styles.setPillText, isDone && styles.setPillTextDone]}>
                        {isDone ? '✓' : `${i + 1}`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}

        <Pressable style={styles.finishBtn} onPress={handleFinish}>
          <Text style={styles.finishBtnText}>Finish workout</Text>
        </Pressable>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0b1220' },
  scroll: { padding: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  error: { color: '#fff', fontSize: 16, marginBottom: 16 },
  backBtn: { backgroundColor: '#1a2a40', paddingVertical: 10, paddingHorizontal: 24, borderRadius: 8 },
  backBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  title: { color: '#fff', fontSize: 24, fontWeight: '700', marginBottom: 12 },
  progressBar: {
    height: 8,
    backgroundColor: '#1a2a40',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#5cd87b' },
  progressLabel: { color: '#9ab', fontSize: 12, marginTop: 6, marginBottom: 16 },
  exerciseCard: {
    backgroundColor: '#1a2a40',
    padding: 14,
    borderRadius: 12,
    marginTop: 10,
  },
  exerciseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  exerciseName: { color: '#fff', fontSize: 16, fontWeight: '700', flex: 1, paddingRight: 8 },
  exerciseTarget: { color: '#9ab', fontSize: 13 },
  exerciseRest: { color: '#778', fontSize: 11, marginTop: 2, marginBottom: 12 },
  inputRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  inputCol: { flex: 1 },
  inputLabel: { color: '#778', fontSize: 11, marginBottom: 4, letterSpacing: 0.5 },
  input: {
    backgroundColor: '#0b1220',
    borderWidth: 1,
    borderColor: '#2a3a55',
    color: '#fff',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    fontSize: 15,
  },
  setRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  setPill: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#0b1220',
    borderWidth: 1,
    borderColor: '#2a3a55',
    alignItems: 'center',
    justifyContent: 'center',
  },
  setPillDone: {
    backgroundColor: '#5cd87b',
    borderColor: '#5cd87b',
  },
  setPillText: { color: '#9ab', fontSize: 16, fontWeight: '700' },
  setPillTextDone: { color: '#0b1220' },
  finishBtn: {
    marginTop: 24,
    backgroundColor: '#0a7ea4',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  finishBtnText: { color: '#fff', fontSize: 18, fontWeight: '800' },
});
