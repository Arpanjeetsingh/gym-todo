import React, { useState } from 'react';
import { StyleSheet, Text, View, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { useAppState } from '@/src/state/AppState';

// Today screen — the ADHD-friendly entry point.
// One screen, one CTA. No menus. The plan dictates what's next.

export default function TodayScreen() {
  const { loading, plan, todayWorkout, completeWorkout, currentStreak } = useAppState();
  const [justLogged, setJustLogged] = useState(false);

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator color="#0a7ea4" />
        </View>
      </SafeAreaView>
    );
  }

  if (!plan || !todayWorkout) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.empty}>
          <Text style={styles.flame}>🔥</Text>
          <Text style={styles.h1}>No plan yet</Text>
          <Text style={styles.sub}>
            Head to the Plan tab, pick the muscles you want to train, and let the AI
            build your first week.
          </Text>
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
    // Auto-hide after a few seconds so the button comes back if they want to undo by reload.
    setTimeout(() => setJustLogged(false), 5000);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.container}>
        <View style={styles.streakRow}>
          <Text style={styles.streakNum}>{currentStreak}</Text>
          <Text style={styles.streakLabel}>day streak 🔥</Text>
        </View>

        <Text style={styles.label}>TODAY</Text>
        <Text style={styles.title}>{todayWorkout.title}</Text>
        {!isRestDay && (
          <Text style={styles.meta}>
            {todayWorkout.exercises.length} exercises · ~{todayWorkout.estimatedMinutes} min
          </Text>
        )}

        {isRestDay ? (
          <View style={styles.restCard}>
            <Text style={styles.restEmoji}>😴</Text>
            <Text style={styles.restText}>Rest day. Recovery is part of the plan.</Text>
          </View>
        ) : (
          <>
            <Pressable style={styles.startBtn} onPress={handleStart}>
              <Text style={styles.startBtnText}>Start</Text>
            </Pressable>

            {justLogged ? (
              <View style={styles.tinyWinConfirm}>
                <Text style={styles.tinyWinConfirmText}>
                  Counted ✅ Streak preserved.
                </Text>
              </View>
            ) : (
              <Pressable style={styles.tinyWinBtn} onPress={handleTinyWin}>
                <Text style={styles.tinyWinText}>Just did 1 set — count it ✅</Text>
              </Pressable>
            )}
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0b1220' },
  container: { flex: 1, padding: 24, justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: {
    flex: 1,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flame: { fontSize: 56, marginBottom: 16 },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 24,
  },
  streakNum: { color: '#fff', fontSize: 32, fontWeight: '800' },
  streakLabel: { color: '#9ab', fontSize: 14, letterSpacing: 1 },
  label: { color: '#9ab', fontSize: 12, letterSpacing: 2, marginBottom: 6 },
  title: { color: '#fff', fontSize: 36, fontWeight: '800' },
  meta: { color: '#9ab', fontSize: 14, marginTop: 8 },
  h1: { color: '#fff', fontSize: 24, fontWeight: '700', textAlign: 'center' },
  sub: { color: '#9ab', fontSize: 15, textAlign: 'center', marginTop: 8, lineHeight: 22 },
  startBtn: {
    marginTop: 32,
    backgroundColor: '#0a7ea4',
    paddingVertical: 18,
    borderRadius: 14,
    alignItems: 'center',
  },
  startBtnText: { color: '#fff', fontSize: 20, fontWeight: '800', letterSpacing: 1 },
  tinyWinBtn: {
    marginTop: 16,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: '#1a2a40',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  tinyWinText: { color: '#9ab', fontSize: 14, fontWeight: '500' },
  tinyWinConfirm: {
    marginTop: 16,
    backgroundColor: 'rgba(92, 216, 123, 0.12)',
    borderWidth: 1,
    borderColor: '#5cd87b',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  tinyWinConfirmText: { color: '#5cd87b', fontSize: 14, fontWeight: '600' },
  restCard: {
    marginTop: 32,
    padding: 24,
    backgroundColor: '#1a2a40',
    borderRadius: 14,
    alignItems: 'center',
  },
  restEmoji: { fontSize: 56, marginBottom: 8 },
  restText: { color: '#9ab', fontSize: 15, textAlign: 'center' },
});
