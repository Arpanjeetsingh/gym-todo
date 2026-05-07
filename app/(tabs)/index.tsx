import React, { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Flame, Dumbbell, Clock, ChevronRight, Check, Moon } from 'lucide-react-native';

import { GradientButton, OutlineButton } from '@/src/components/GradientButton';
import { useAppState } from '@/src/state/AppState';

export default function TodayScreen() {
  const { loading, plan, planCreatedAt, todayWorkout, completeWorkout, currentStreak, workoutLogs } =
    useAppState();
  const [justLogged, setJustLogged] = useState(false);

  const dateLabel = useMemo(() => {
    return new Date().toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    });
  }, []);

  // Compute "this week so far" — last 7 days, which had a showed-up workout
  const weekDots = useMemo(() => {
    const now = new Date();
    const start = new Date(now);
    start.setDate(now.getDate() - 6); // 7 days ending today

    const showedUpDays = new Set(
      workoutLogs
        .filter((l) => l.showedUp && l.completedAt)
        .map((l) => l.completedAt!.slice(0, 10))
    );

    const days: { letter: string; iso: string; isToday: boolean; done: boolean }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      days.push({
        letter: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
        iso,
        isToday: iso === now.toISOString().slice(0, 10),
        done: showedUpDays.has(iso),
      });
    }
    return days;
  }, [workoutLogs]);

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#0fb6e0" />
        </View>
      </SafeAreaView>
    );
  }

  // EMPTY STATE — no plan yet
  if (!plan || !todayWorkout) {
    return (
      <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
        <View className="flex-1 px-6 items-center justify-center">
          <View className="w-20 h-20 rounded-3xl bg-bg-card border border-border-subtle/50 items-center justify-center mb-6">
            <Flame color="#f97316" size={40} strokeWidth={2.5} />
          </View>
          <Text className="text-3xl font-extrabold text-ink mb-2">No plan yet</Text>
          <Text className="text-ink-muted text-center text-base leading-6 mb-8">
            Tap the muscles you want to train and let the AI build your first week.
          </Text>
          <View className="w-full max-w-xs">
            <GradientButton
              label="Build my plan"
              rightIcon={<ChevronRight color="#fff" size={20} />}
              onPress={() => router.push('/(tabs)/plan')}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const isRestDay = todayWorkout.exercises.length === 0;

  const handleStart = () => {
    router.push({ pathname: '/workout/[id]', params: { id: todayWorkout.id } });
  };

  const handleTinyWin = async () => {
    await completeWorkout(todayWorkout.id, { showedUp: true });
    setJustLogged(true);
    setTimeout(() => setJustLogged(false), 5000);
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        {/* Top row: streak pill + date */}
        <View className="flex-row items-center justify-between mb-8">
          <LinearGradient
            colors={['#f97316', '#fb923c']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            className="flex-row items-center px-3 py-1.5 rounded-full gap-1.5">
            <Flame color="#fff" size={14} fill="#fff" />
            <Text className="text-white text-xs font-bold">
              {currentStreak} day streak
            </Text>
          </LinearGradient>
          <Text className="text-ink-dim text-xs font-medium">{dateLabel}</Text>
        </View>

        {/* TODAY label + huge workout title */}
        <Text className="text-ink-dim text-[11px] font-semibold uppercase tracking-[0.2em] mb-2">
          Today
        </Text>
        <Text className="text-ink text-5xl font-extrabold tracking-tight mb-3">
          {todayWorkout.title}
        </Text>

        {!isRestDay && (
          <View className="flex-row items-center gap-3 mb-8">
            <View className="flex-row items-center gap-1.5">
              <Dumbbell color="#9ab3c7" size={14} />
              <Text className="text-ink-muted text-sm font-medium">
                {todayWorkout.exercises.length} exercises
              </Text>
            </View>
            <Text className="text-ink-faint">·</Text>
            <View className="flex-row items-center gap-1.5">
              <Clock color="#9ab3c7" size={14} />
              <Text className="text-ink-muted text-sm font-medium">
                ~{todayWorkout.estimatedMinutes} min
              </Text>
            </View>
          </View>
        )}

        {/* Rest day variant */}
        {isRestDay ? (
          <View className="bg-bg-card border border-border-subtle/50 rounded-3xl p-8 items-center mb-8">
            <View className="w-16 h-16 rounded-2xl bg-bg-elevated items-center justify-center mb-4">
              <Moon color="#9ab3c7" size={32} />
            </View>
            <Text className="text-ink text-lg font-bold mb-1">Rest day</Text>
            <Text className="text-ink-muted text-sm text-center">
              Recovery is part of the plan. See you tomorrow.
            </Text>
          </View>
        ) : (
          <>
            {/* Primary CTA */}
            <GradientButton
              label="Start workout"
              rightIcon={<ChevronRight color="#fff" size={22} />}
              onPress={handleStart}
            />

            {/* Tiny-win secondary */}
            <View className="mt-3">
              {justLogged ? (
                <View className="h-12 rounded-2xl border border-success-bright bg-success-bright/10 items-center justify-center flex-row gap-2">
                  <Check color="#5cd87b" size={16} />
                  <Text className="text-success-bright text-sm font-semibold">
                    Counted ✓ Streak preserved
                  </Text>
                </View>
              ) : (
                <OutlineButton
                  label="Just did 1 set — count it ✓"
                  onPress={handleTinyWin}
                />
              )}
            </View>
          </>
        )}

        {/* Mini week tracker */}
        <Text className="text-ink-dim text-[11px] font-semibold uppercase tracking-[0.2em] mt-8 mb-3">
          Your week
        </Text>
        <View className="flex-row justify-between bg-bg-card border border-border-subtle/50 rounded-2xl px-4 py-4">
          {weekDots.map((d) => (
            <View key={d.iso} className="items-center gap-2">
              <Text className="text-ink-dim text-[10px] font-bold uppercase">{d.letter}</Text>
              <View
                className={`w-3 h-3 rounded-full ${
                  d.done
                    ? 'bg-success-bright'
                    : d.isToday
                      ? 'border-2 border-teal-end bg-transparent'
                      : 'bg-bg-elevated'
                }`}
              />
            </View>
          ))}
        </View>

        {/* Tip card */}
        <View className="mt-6 bg-bg-card/60 border border-border-subtle/30 rounded-2xl p-4">
          <Text className="text-ink-muted text-xs leading-5">
            <Text className="text-ink-dim font-bold">Tip · </Text>
            Showing up = streak survives. Real progress is built one set at a time.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
