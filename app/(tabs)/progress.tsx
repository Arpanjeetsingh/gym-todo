import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Flame, Brain, Check, ChevronRight, Zap } from 'lucide-react-native';

import { GradientButton } from '@/src/components/GradientButton';
import { adaptPlan } from '@/src/ai/adaptPlan';
import { useAppState } from '@/src/state/AppState';

export default function ProgressScreen() {
  const { currentStreak, workoutLogs, setLogs, plan, profile, setPlan } = useAppState();
  const [replanning, setReplanning] = useState(false);
  const [replanError, setReplanError] = useState<string | null>(null);
  const [lastRationale, setLastRationale] = useState<string | null>(null);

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

  const handleReplan = () => {
    if (!plan) {
      Alert.alert('No plan to adapt', 'Generate a plan first on the Plan tab.');
      return;
    }
    Alert.alert(
      'Adapt your plan?',
      'The AI reads what you actually did this week and rewrites the plan to fit your real behavior. Your current plan will be replaced.',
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
              setReplanError((err as Error).message ?? 'Unknown error');
            } finally {
              setReplanning(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Text className="text-ink text-5xl font-extrabold tracking-tight mb-6">Progress</Text>

        {/* Streak card */}
        <View className="bg-bg-card border border-border-subtle/50 rounded-2xl p-6 flex-row items-center gap-5">
          <LinearGradient
            colors={['#f97316', '#fb923c']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            className="w-16 h-16 rounded-2xl items-center justify-center">
            <Flame color="#fff" size={32} fill="#fff" />
          </LinearGradient>
          <View>
            <Text className="text-ink text-7xl font-extrabold leading-none">
              {currentStreak}
            </Text>
            <Text className="text-ink-dim text-base font-medium mt-1">day streak</Text>
          </View>
        </View>

        {/* Stats row */}
        <View className="flex-row gap-3 mt-4">
          <Stat value={stats.totalWorkouts} label="workouts" />
          <Stat value={stats.last7} label="last 7 days" />
          <Stat value={stats.totalSets} label="total sets" />
        </View>

        {/* AI Adapt button */}
        {plan && stats.totalWorkouts > 0 && (
          <View className="mt-6">
            <GradientButton
              label="Adapt plan to my real behavior"
              variant="ai"
              loading={replanning}
              loadingLabel="Adapting plan…"
              leftIcon={!replanning ? <Brain color="#fff" size={20} /> : undefined}
              onPress={handleReplan}
            />
          </View>
        )}

        {/* Replan error */}
        {replanError && (
          <View className="mt-4 rounded-2xl border border-danger/40 bg-danger/10 p-4">
            <Text className="text-danger font-bold mb-1">Couldn't adapt plan</Text>
            <Text className="text-danger/90 text-xs leading-5">{replanError}</Text>
          </View>
        )}

        {/* AI rationale card */}
        {lastRationale && (
          <View className="mt-4 rounded-2xl border border-border-subtle/50 bg-bg-card overflow-hidden flex-row">
            <LinearGradient
              colors={['#8b5cf6', '#a78bfa']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={{ width: 4 }}
            />
            <View className="p-4 gap-2 flex-1">
              <View className="flex-row items-center gap-2">
                <Zap color="#a78bfa" size={16} />
                <Text className="text-ink text-sm font-bold">What changed</Text>
              </View>
              <Text className="text-ink-muted text-sm italic leading-5">{lastRationale}</Text>
            </View>
          </View>
        )}

        {/* Recent workouts */}
        <View className="flex-row items-center justify-between mt-8 mb-3">
          <Text className="text-ink-dim text-[11px] font-semibold uppercase tracking-[0.2em]">
            Recent
          </Text>
        </View>

        {recentLogs.length === 0 ? (
          <Text className="text-ink-muted text-center text-sm mt-4">
            No completed workouts yet. Log your first set today.
          </Text>
        ) : (
          <View className="gap-2">
            {recentLogs.map((log) => (
              <View
                key={log.workoutId + log.completedAt}
                className="flex-row items-center gap-3 p-3 rounded-xl bg-bg-card/60 border border-border-subtle/30">
                <View
                  className={`w-8 h-8 rounded-lg items-center justify-center ${
                    log.showedUp ? 'bg-success/20' : 'bg-ink-dim/20'
                  }`}>
                  {log.showedUp ? <Check color="#22c55e" size={16} /> : <Text>😴</Text>}
                </View>
                <View className="flex-1">
                  <Text className="text-ink text-sm font-medium" numberOfLines={1}>
                    {workoutTitleById.get(log.workoutId) ?? 'Workout'}
                  </Text>
                  <Text className="text-ink-dim text-xs">
                    {new Date(log.completedAt!).toLocaleDateString(undefined, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </Text>
                </View>
                {log.showedUp && (
                  <View className="bg-success/20 px-2 py-1 rounded-md">
                    <Check color="#22c55e" size={12} />
                  </View>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View className="flex-1 bg-bg-card border border-border-subtle/50 rounded-xl p-4 items-center">
      <Text className="text-ink text-2xl font-extrabold">{value}</Text>
      <Text className="text-ink-dim text-[11px] font-medium mt-1">{label}</Text>
    </View>
  );
}
