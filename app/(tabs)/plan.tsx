import React, { useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Sparkles, X, Clock, Dumbbell, Moon, ChevronRight } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { BodyDiagram } from '@/src/components/BodyDiagram';
import { GradientButton } from '@/src/components/GradientButton';
import { generatePlan } from '@/src/ai/generatePlan';
import { useAppState } from '@/src/state/AppState';
import type { MuscleGroup } from '@/src/types/plan';

const TIMEFRAME_OPTIONS = [4, 8, 12, 16] as const;

export default function PlanScreen() {
  const { plan, setPlan, clearPlan, profile } = useAppState();
  const [selected, setSelected] = useState<MuscleGroup[]>([]);
  const [weeks, setWeeks] = useState<number>(8);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleMuscle = (muscle: MuscleGroup) => {
    setSelected((prev) =>
      prev.includes(muscle) ? prev.filter((m) => m !== muscle) : [...prev, muscle]
    );
  };

  const handleGenerate = async () => {
    if (selected.length === 0) {
      Alert.alert('Pick at least one muscle', 'Tap on the body to choose what to train.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await generatePlan(profile, {
        targetMuscles: selected,
        timeframeWeeks: weeks,
        notes: notes.trim() || undefined,
      });
      await setPlan(result);
      setSelected([]);
      setNotes('');
    } catch (err) {
      const msg = (err as Error).message ?? 'Unknown error';
      setError(msg);
      console.error('[generatePlan] failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    Alert.alert('Clear current plan?', 'Your saved plan will be removed. Logs are kept.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => clearPlan() },
    ]);
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        {/* Header */}
        <Text className="text-ink text-5xl font-extrabold tracking-tight">Build a plan</Text>
        <Text className="text-ink-muted text-base font-medium mt-1 mb-6">
          Tap the muscles you want to train
        </Text>

        {/* Body diagram card */}
        <View className="bg-bg-card border border-border-subtle/50 rounded-3xl p-4">
          <BodyDiagram selected={selected} onToggle={toggleMuscle} />

          {selected.length > 0 && (
            <View className="flex-row flex-wrap gap-2 pt-4 border-t border-border-subtle/50 mt-4">
              {selected.map((muscle) => (
                <Pressable key={muscle} onPress={() => toggleMuscle(muscle)}>
                  <LinearGradient
                    colors={['#0a7ea4', '#0fb6e0']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full">
                    <Text className="text-white text-xs font-semibold capitalize">
                      {muscle}
                    </Text>
                    <X color="#fff" size={12} />
                  </LinearGradient>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        {/* Timeframe */}
        <Text className="text-ink-dim text-[11px] font-semibold uppercase tracking-[0.2em] mt-6 mb-3">
          Timeframe
        </Text>
        <View className="flex-row gap-2">
          {TIMEFRAME_OPTIONS.map((w) => {
            const active = weeks === w;
            return (
              <Pressable key={w} onPress={() => setWeeks(w)} className="flex-1">
                {active ? (
                  <LinearGradient
                    colors={['#0a7ea4', '#0fb6e0']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    className="py-2.5 rounded-full items-center">
                    <Text className="text-white text-sm font-semibold">{w} weeks</Text>
                  </LinearGradient>
                ) : (
                  <View className="py-2.5 rounded-full items-center bg-bg-card border border-border-subtle/50">
                    <Text className="text-ink-muted text-sm font-semibold">{w} weeks</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        {/* Notes */}
        <Text className="text-ink-dim text-[11px] font-semibold uppercase tracking-[0.2em] mt-6 mb-3">
          Notes (optional)
        </Text>
        <TextInput
          className="bg-bg-card border border-border-subtle/50 rounded-2xl px-4 py-3 text-ink text-sm min-h-[80px]"
          placeholder="e.g. bad knees, no squats; only 30 min sessions"
          placeholderTextColor="#6b7d92"
          value={notes}
          onChangeText={setNotes}
          multiline
          textAlignVertical="top"
        />

        {/* Generate CTA */}
        <View className="mt-6">
          <GradientButton
            label={plan ? 'Generate new plan' : 'Generate plan'}
            loading={loading}
            loadingLabel="Building plan…"
            leftIcon={!loading ? <Sparkles color="#fff" size={18} /> : undefined}
            onPress={handleGenerate}
          />
        </View>

        {/* Clear plan */}
        {plan && (
          <Pressable onPress={handleClear} className="mt-3 py-2 items-center">
            <Text className="text-danger text-xs font-medium">Clear current plan</Text>
          </Pressable>
        )}

        {/* Error */}
        {error && (
          <View className="mt-4 rounded-2xl border border-danger/40 bg-danger/10 p-4">
            <Text className="text-danger font-bold mb-1">Couldn't generate plan</Text>
            <Text className="text-danger/90 text-xs leading-5">{error}</Text>
          </View>
        )}

        {/* Result */}
        {plan && (
          <View className="mt-8 gap-4">
            {/* Result header */}
            <View className="bg-bg-card border border-border-subtle/50 rounded-2xl p-5 gap-3">
              <View className="flex-row items-center justify-between">
                <Text className="text-ink text-xl font-extrabold">
                  Your week ({plan.weeklyTemplate.length} workouts)
                </Text>
                <View className="flex-row items-center gap-1.5 px-2.5 py-1 rounded-full bg-ai-start/20 border border-ai-start/40">
                  <Sparkles color="#a78bfa" size={12} />
                  <Text className="text-ai-end text-[10px] font-semibold uppercase tracking-wider">
                    AI
                  </Text>
                </View>
              </View>
              {plan.rationale ? (
                <Text className="text-ink-dim text-sm italic leading-5">{plan.rationale}</Text>
              ) : null}
            </View>

            {/* Workout cards */}
            {plan.weeklyTemplate.map((w, i) => {
              const isRest = w.exercises.length === 0;
              const day = new Date();
              day.setDate(day.getDate() + i);
              const dayLabel = day.toLocaleDateString(undefined, { weekday: 'long' });

              if (isRest) {
                return (
                  <View
                    key={w.id}
                    className="rounded-2xl border border-border-subtle/50 bg-bg-card/60 p-4 flex-row items-center gap-3">
                    <View className="w-10 h-10 rounded-xl bg-bg-elevated items-center justify-center">
                      <Moon color="#6b7d92" size={20} />
                    </View>
                    <View>
                      <Text className="text-ink-dim text-[11px] font-semibold uppercase tracking-[0.2em]">
                        {dayLabel}
                      </Text>
                      <Text className="text-ink-muted text-lg font-bold">Rest Day 😴</Text>
                    </View>
                  </View>
                );
              }

              return (
                <View
                  key={w.id}
                  className="rounded-2xl border border-border-subtle/50 bg-bg-card p-4 gap-3">
                  <View className="flex-row items-center justify-between">
                    <View>
                      <Text className="text-ink-dim text-[11px] font-semibold uppercase tracking-[0.2em]">
                        {dayLabel}
                      </Text>
                      <Text className="text-ink text-lg font-bold">{w.title}</Text>
                    </View>
                    <View className="flex-row items-center gap-1.5">
                      <Clock color="#9ab3c7" size={14} />
                      <Text className="text-ink-muted text-sm">~{w.estimatedMinutes} min</Text>
                    </View>
                  </View>

                  <View className="gap-1">
                    {w.exercises.map((e, exIdx) => (
                      <View
                        key={e.id}
                        className={`flex-row items-center justify-between py-2 ${
                          exIdx > 0 ? 'border-t border-border-subtle/30' : ''
                        }`}>
                        <View className="flex-row items-center gap-2 flex-1">
                          <Dumbbell color="#6b7d92" size={14} />
                          <Text className="text-ink-muted text-sm font-medium" numberOfLines={1}>
                            {e.name}
                          </Text>
                        </View>
                        <Text className="text-ink-dim text-xs font-semibold">
                          {e.sets} × {e.reps}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
