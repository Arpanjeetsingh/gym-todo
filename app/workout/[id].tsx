// Workout execution screen.
// Each exercise card has weight + actual-reps inputs (optional). Tapping a set
// pill logs the set. First set tap also marks the workout as "showed up" so
// the streak survives early exits.

import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { X, Check, Clock } from 'lucide-react-native';

import { GradientButton } from '@/src/components/GradientButton';
import { useAppState } from '@/src/state/AppState';
import type { Exercise, SetLog, Workout } from '@/src/types/plan';

function midpointReps(target: string): number {
  const trimmed = target.trim();
  if (/amrap/i.test(trimmed)) return 0;
  const range = trimmed.match(/(\d+)\s*[-–]\s*(\d+)/);
  if (range) return Math.round((parseInt(range[1], 10) + parseInt(range[2], 10)) / 2);
  const single = trimmed.match(/(\d+)/);
  return single ? parseInt(single[1], 10) : 0;
}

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

  const initialWeights = useMemo(() => {
    const map: Record<string, string> = {};
    if (!workout) return map;
    for (const e of workout.exercises) {
      const last = findLastSet(setLogs, e.name);
      if (last?.weightKg != null) map[e.id] = String(last.weightKg);
    }
    return map;
  }, [workout, setLogs]);

  const [weights, setWeights] = useState<Record<string, string>>(initialWeights);
  const [reps, setReps] = useState<Record<string, string>>({});
  const [completed, setCompleted] = useState<Set<string>>(new Set());

  if (!workout) {
    return (
      <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
        <View className="flex-1 items-center justify-center p-8">
          <Text className="text-ink text-base mb-4">Workout not found.</Text>
          <Pressable
            className="bg-bg-card px-6 py-2.5 rounded-xl"
            onPress={() => router.back()}>
            <Text className="text-ink font-semibold">Back</Text>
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
    Alert.alert('Nice work 💪', `${doneCount}/${totalSets} sets logged. Streak preserved.`, [
      { text: 'OK', onPress: () => router.back() },
    ]);
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['bottom']}>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled">
        {/* Header with X */}
        <View className="flex-row items-center justify-between mb-5">
          <Text className="text-ink text-3xl font-extrabold tracking-tight">
            {workout.title}
          </Text>
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-bg-card border border-border-subtle/50 items-center justify-center">
            <X color="#9ab3c7" size={20} />
          </Pressable>
        </View>

        {/* Progress bar */}
        <View className="mb-5">
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-ink-dim text-sm">
              {doneCount} / {totalSets} sets
            </Text>
            <Text className="text-ink text-sm font-bold">{progressPct}%</Text>
          </View>
          <View className="h-3 rounded-full bg-bg-elevated overflow-hidden">
            <LinearGradient
              colors={['#22c55e', '#4ade80']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ height: '100%', width: `${progressPct}%`, borderRadius: 999 }}
            />
          </View>
        </View>

        {/* Exercise cards */}
        <View className="gap-4">
          {workout.exercises.map((e) => {
            const lastSet = findLastSet(setLogs, e.name);
            return (
              <View
                key={e.id}
                className="bg-bg-card border border-border-subtle/50 rounded-2xl p-4 gap-4">
                {/* Header */}
                <View className="flex-row items-start justify-between">
                  <View className="flex-1 pr-2">
                    <Text className="text-ink text-lg font-bold" numberOfLines={1}>
                      {e.name}
                    </Text>
                    <View className="flex-row items-center gap-2 mt-1">
                      <Clock color="#6b7d92" size={12} />
                      <Text className="text-ink-dim text-xs">{e.restSeconds}s rest</Text>
                      {lastSet?.weightKg != null && (
                        <>
                          <Text className="text-ink-faint">·</Text>
                          <Text className="text-ink-dim text-xs">
                            last: {lastSet.weightKg}kg
                          </Text>
                        </>
                      )}
                    </View>
                  </View>
                  <View className="bg-bg-elevated px-3 py-1 rounded-full">
                    <Text className="text-ink-muted text-sm font-semibold">
                      {e.sets} × {e.reps}
                    </Text>
                  </View>
                </View>

                {/* Inputs */}
                <View className="flex-row gap-3">
                  <View className="flex-1 gap-1.5">
                    <Text className="text-ink-dim text-[10px] font-semibold uppercase tracking-wider">
                      Weight (kg)
                    </Text>
                    <TextInput
                      className="h-11 px-3 rounded-xl bg-bg border border-border-subtle text-ink text-base font-semibold"
                      placeholder="—"
                      placeholderTextColor="#4b5c70"
                      keyboardType="numeric"
                      value={weights[e.id] ?? ''}
                      onChangeText={(t) => setWeights((p) => ({ ...p, [e.id]: t }))}
                    />
                  </View>
                  <View className="flex-1 gap-1.5">
                    <Text className="text-ink-dim text-[10px] font-semibold uppercase tracking-wider">
                      Reps actual
                    </Text>
                    <TextInput
                      className="h-11 px-3 rounded-xl bg-bg border border-border-subtle text-ink text-base font-semibold"
                      placeholder={String(midpointReps(e.reps) || '—')}
                      placeholderTextColor="#4b5c70"
                      keyboardType="numeric"
                      value={reps[e.id] ?? ''}
                      onChangeText={(t) => setReps((p) => ({ ...p, [e.id]: t }))}
                    />
                  </View>
                </View>

                {/* Set pills */}
                <View className="flex-row gap-2">
                  {Array.from({ length: e.sets }).map((_, i) => {
                    const key = `${e.id}:${i}`;
                    const isDone = completed.has(key);
                    return (
                      <Pressable
                        key={i}
                        onPress={() => toggleSet(e, i)}
                        className={`flex-1 h-10 rounded-xl items-center justify-center border ${
                          isDone
                            ? 'bg-success/20 border-success/40'
                            : 'bg-bg-elevated border-border-subtle'
                        }`}>
                        {isDone ? (
                          <Check color="#22c55e" size={16} />
                        ) : (
                          <Text className="text-ink-dim text-sm font-semibold">{i + 1}</Text>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>

        {/* Finish CTA */}
        <View className="mt-6">
          <GradientButton label="Finish workout" onPress={handleFinish} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
