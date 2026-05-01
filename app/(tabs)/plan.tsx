import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BodyDiagram } from '@/src/components/BodyDiagram';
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
      // Clear the inputs after a successful save.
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
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.h1}>Build a plan</Text>
        <Text style={styles.sub}>Tap the muscles you want to train.</Text>

        <BodyDiagram selected={selected} onToggle={toggleMuscle} />

        <View style={styles.section}>
          <Text style={styles.h2}>Timeframe</Text>
          <View style={styles.timeframeRow}>
            {TIMEFRAME_OPTIONS.map((w) => (
              <Pressable
                key={w}
                onPress={() => setWeeks(w)}
                style={[styles.timeChip, weeks === w && styles.timeChipActive]}>
                <Text style={[styles.timeChipText, weeks === w && styles.timeChipTextActive]}>
                  {w} weeks
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.h2}>Notes (optional)</Text>
          <TextInput
            style={styles.textInput}
            placeholder="e.g. bad knees, no squats; only 30 min sessions"
            placeholderTextColor="#888"
            value={notes}
            onChangeText={setNotes}
            multiline
          />
        </View>

        <Pressable
          style={[styles.generateBtn, loading && styles.generateBtnDisabled]}
          onPress={handleGenerate}
          disabled={loading}>
          {loading ? (
            <View style={styles.btnRow}>
              <ActivityIndicator color="#fff" />
              <Text style={styles.generateBtnText}>  Building plan…</Text>
            </View>
          ) : (
            <Text style={styles.generateBtnText}>
              {plan ? 'Generate new plan' : 'Generate plan'}
            </Text>
          )}
        </Pressable>

        {plan && (
          <Pressable style={styles.clearBtn} onPress={handleClear}>
            <Text style={styles.clearBtnText}>Clear current plan</Text>
          </Pressable>
        )}

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorTitle}>Couldn't generate plan</Text>
            <Text style={styles.errorMsg}>{error}</Text>
          </View>
        )}

        {plan && (
          <View style={styles.resultBox}>
            <Text style={styles.resultTitle}>Your week ({plan.weeklyTemplate.length} workouts)</Text>
            {plan.rationale ? <Text style={styles.rationale}>{plan.rationale}</Text> : null}

            {plan.weeklyTemplate.map((w) => (
              <View key={w.id} style={styles.workoutCard}>
                <View style={styles.workoutHeader}>
                  <Text style={styles.workoutTitle}>{w.title}</Text>
                  <Text style={styles.workoutMeta}>~{w.estimatedMinutes} min</Text>
                </View>
                {w.exercises.length === 0 ? (
                  <Text style={styles.restText}>Rest day</Text>
                ) : (
                  w.exercises.map((e) => (
                    <View key={e.id} style={styles.exerciseRow}>
                      <Text style={styles.exerciseName}>{e.name}</Text>
                      <Text style={styles.exerciseMeta}>
                        {e.sets} × {e.reps} · {e.restSeconds}s rest
                      </Text>
                    </View>
                  ))
                )}
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0b1220' },
  scroll: { padding: 16 },
  h1: { fontSize: 28, fontWeight: '700', color: '#fff' },
  sub: { fontSize: 14, color: '#9ab', marginTop: 4, marginBottom: 8 },
  h2: { fontSize: 16, fontWeight: '600', color: '#fff', marginBottom: 8 },
  section: { marginTop: 16 },
  timeframeRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  timeChip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: '#1a2a40',
  },
  timeChipActive: { backgroundColor: '#0a7ea4' },
  timeChipText: { color: '#9ab', fontWeight: '600' },
  timeChipTextActive: { color: '#fff' },
  textInput: {
    backgroundColor: '#1a2a40',
    color: '#fff',
    padding: 12,
    borderRadius: 8,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  generateBtn: {
    marginTop: 24,
    backgroundColor: '#0a7ea4',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  generateBtnDisabled: { opacity: 0.6 },
  btnRow: { flexDirection: 'row', alignItems: 'center' },
  generateBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  clearBtn: {
    marginTop: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  clearBtnText: { color: '#a66', fontSize: 13, fontWeight: '500' },
  errorBox: {
    marginTop: 16,
    backgroundColor: '#3a1818',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#a33',
  },
  errorTitle: { color: '#ffb3b3', fontWeight: '700', marginBottom: 4 },
  errorMsg: { color: '#ffd6d6', fontSize: 13, lineHeight: 18 },
  resultBox: { marginTop: 24 },
  resultTitle: { color: '#fff', fontSize: 18, fontWeight: '700', marginBottom: 4 },
  rationale: { color: '#9ab', fontSize: 13, marginBottom: 12, lineHeight: 18, fontStyle: 'italic' },
  workoutCard: {
    backgroundColor: '#1a2a40',
    padding: 14,
    borderRadius: 12,
    marginTop: 10,
  },
  workoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  workoutTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  workoutMeta: { color: '#9ab', fontSize: 12 },
  restText: { color: '#5cd87b', fontSize: 14, fontStyle: 'italic' },
  exerciseRow: { paddingVertical: 4 },
  exerciseName: { color: '#fff', fontSize: 14 },
  exerciseMeta: { color: '#9ab', fontSize: 12, marginTop: 2 },
});
