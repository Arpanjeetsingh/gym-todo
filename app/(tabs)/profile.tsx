import React, { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { signOut } from '@/src/db/auth';
import { fireTestNotification } from '@/src/notifications/scheduler';
import { useAppState } from '@/src/state/AppState';
import type { ExperienceLevel } from '@/src/types/plan';

const EXPERIENCE_OPTIONS: ExperienceLevel[] = ['beginner', 'intermediate', 'advanced'];
const DAYS_PER_WEEK_OPTIONS = [2, 3, 4, 5, 6] as const;
const SESSION_MINUTES_OPTIONS = [30, 45, 60, 75, 90] as const;
const HOUR_OPTIONS = [6, 7, 8, 9, 12, 17, 18, 19, 20, 21] as const;
const LEAD_OPTIONS = [5, 15, 30, 60] as const;

export default function ProfileScreen() {
  const {
    user,
    profile,
    updateProfile,
    notificationSettings,
    updateNotificationSettings,
  } = useAppState();
  const [savingNotif, setSavingNotif] = useState(false);

  const handleSignOut = () => {
    Alert.alert('Sign out?', 'Local data on this device is kept. Cloud sync stops.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          const result = await signOut();
          if (!result.ok) Alert.alert('Sign out failed', result.error ?? '');
        },
      },
    ]);
  };

  const formatTime = (h: number, m: number) =>
    `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

  const handleToggle = async (enabled: boolean) => {
    setSavingNotif(true);
    try {
      const result = await updateNotificationSettings({ enabled });
      if (enabled) {
        Alert.alert(
          'Reminders enabled',
          result.scheduledCount > 0
            ? `${result.scheduledCount} reminders scheduled for the next 7 days.`
            : 'No reminders scheduled (rest days only or no plan yet).'
        );
      }
    } catch (err) {
      Alert.alert('Failed to save', (err as Error).message);
    } finally {
      setSavingNotif(false);
    }
  };

  const handleTest = async () => {
    const result = await fireTestNotification();
    if (!result.ok) {
      Alert.alert('Test failed', result.reason ?? 'Unknown error');
    } else {
      Alert.alert(
        'Test queued',
        Platform.OS === 'web'
          ? 'Browser notification fired (if permission granted).'
          : 'A test notification will fire in ~10 seconds. Lock your phone to verify the lock-screen alert.'
      );
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.h1}>Profile</Text>
        <Text style={styles.sub}>
          Be honest. The plan is built around your *real* schedule, not your aspirational one.
        </Text>

        <View style={styles.section}>
          <Text style={styles.label}>Experience level</Text>
          <View style={styles.row}>
            {EXPERIENCE_OPTIONS.map((opt) => (
              <Pressable
                key={opt}
                onPress={() => updateProfile({ experience: opt })}
                style={[styles.chip, profile.experience === opt && styles.chipActive]}>
                <Text
                  style={[
                    styles.chipText,
                    profile.experience === opt && styles.chipTextActive,
                  ]}>
                  {opt}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Days per week (realistic)</Text>
          <View style={styles.row}>
            {DAYS_PER_WEEK_OPTIONS.map((d) => (
              <Pressable
                key={d}
                onPress={() => updateProfile({ daysPerWeek: d })}
                style={[styles.chip, profile.daysPerWeek === d && styles.chipActive]}>
                <Text
                  style={[
                    styles.chipText,
                    profile.daysPerWeek === d && styles.chipTextActive,
                  ]}>
                  {d}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Session length (minutes)</Text>
          <View style={styles.row}>
            {SESSION_MINUTES_OPTIONS.map((m) => (
              <Pressable
                key={m}
                onPress={() => updateProfile({ sessionMinutes: m })}
                style={[styles.chip, profile.sessionMinutes === m && styles.chipActive]}>
                <Text
                  style={[
                    styles.chipText,
                    profile.sessionMinutes === m && styles.chipTextActive,
                  ]}>
                  {m}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Body metrics (optional)</Text>
          <View style={styles.metricRow}>
            <View style={styles.metricCol}>
              <Text style={styles.metricLabel}>Height (cm)</Text>
              <TextInput
                style={styles.metricInput}
                value={profile.heightCm?.toString() ?? ''}
                onChangeText={(t) => {
                  const n = parseInt(t, 10);
                  updateProfile({ heightCm: Number.isFinite(n) ? n : undefined });
                }}
                keyboardType="numeric"
                placeholder="—"
                placeholderTextColor="#566"
              />
            </View>
            <View style={styles.metricCol}>
              <Text style={styles.metricLabel}>Weight (kg)</Text>
              <TextInput
                style={styles.metricInput}
                value={profile.weightKg?.toString() ?? ''}
                onChangeText={(t) => {
                  const n = parseFloat(t);
                  updateProfile({ weightKg: Number.isFinite(n) ? n : undefined });
                }}
                keyboardType="numeric"
                placeholder="—"
                placeholderTextColor="#566"
              />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.notifHeader}>
            <Text style={styles.label}>Workout reminders</Text>
            <Switch
              value={notificationSettings.enabled}
              onValueChange={handleToggle}
              disabled={savingNotif}
              trackColor={{ false: '#1a2a40', true: '#0a7ea4' }}
            />
          </View>
          <Text style={styles.helperText}>
            Local notification before your usual workout time. Skips rest days. Best on
            iOS/Android — web support is flaky.
          </Text>

          <Text style={styles.subLabel}>Workout time</Text>
          <View style={styles.row}>
            {HOUR_OPTIONS.map((h) => (
              <Pressable
                key={h}
                onPress={() => updateNotificationSettings({ hour: h })}
                style={[
                  styles.chip,
                  notificationSettings.hour === h && styles.chipActive,
                ]}>
                <Text
                  style={[
                    styles.chipText,
                    notificationSettings.hour === h && styles.chipTextActive,
                  ]}>
                  {formatTime(h, 0)}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.subLabel}>Notify how early</Text>
          <View style={styles.row}>
            {LEAD_OPTIONS.map((m) => (
              <Pressable
                key={m}
                onPress={() => updateNotificationSettings({ leadMinutes: m })}
                style={[
                  styles.chip,
                  notificationSettings.leadMinutes === m && styles.chipActive,
                ]}>
                <Text
                  style={[
                    styles.chipText,
                    notificationSettings.leadMinutes === m && styles.chipTextActive,
                  ]}>
                  {m} min
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable style={styles.testBtn} onPress={handleTest}>
            <Text style={styles.testBtnText}>Send test notification (10s)</Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Account</Text>
          {user ? (
            <>
              <View style={styles.integrationRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.integrationName}>Signed in</Text>
                  <Text style={styles.integrationStatus} numberOfLines={1}>
                    {user.email ?? user.id}
                  </Text>
                </View>
                <Pressable onPress={handleSignOut}>
                  <Text style={styles.signOutText}>Sign out</Text>
                </Pressable>
              </View>
              <Text style={styles.helperText}>
                Cloud sync of plans + logs lands in the next update. For now, signing in
                only validates the account.
              </Text>
            </>
          ) : (
            <>
              <View style={styles.integrationRow}>
                <Text style={styles.integrationName}>Not signed in</Text>
                <Pressable
                  style={styles.smallBtn}
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  onPress={() => router.push('/auth' as any)}>
                  <Text style={styles.smallBtnText}>Sign in</Text>
                </Pressable>
              </View>
              <Text style={styles.helperText}>
                The app works fully offline without an account. Sign in to enable cloud
                sync and cross-device access (coming soon).
              </Text>
            </>
          )}

          <View style={styles.integrationRow}>
            <Text style={styles.integrationName}>Google Calendar</Text>
            <Text style={styles.integrationStatus}>Not connected</Text>
          </View>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0b1220' },
  scroll: { padding: 24 },
  h1: { color: '#fff', fontSize: 28, fontWeight: '700' },
  sub: { color: '#9ab', fontSize: 14, marginTop: 4, marginBottom: 16, lineHeight: 20 },
  section: { marginTop: 20 },
  label: { color: '#fff', fontSize: 14, fontWeight: '600', marginBottom: 8 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: '#1a2a40',
  },
  chipActive: { backgroundColor: '#0a7ea4' },
  chipText: { color: '#9ab', fontWeight: '600', textTransform: 'capitalize' },
  chipTextActive: { color: '#fff' },
  metricRow: { flexDirection: 'row', gap: 12 },
  metricCol: { flex: 1 },
  metricLabel: { color: '#9ab', fontSize: 12, marginBottom: 4 },
  metricInput: {
    backgroundColor: '#1a2a40',
    color: '#fff',
    padding: 12,
    borderRadius: 8,
    fontSize: 16,
  },
  integrationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1a2a40',
  },
  integrationName: { color: '#fff', fontSize: 14, fontWeight: '500' },
  integrationStatus: { color: '#9ab', fontSize: 13 },
  notifHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  helperText: { color: '#778', fontSize: 12, marginBottom: 12, lineHeight: 18 },
  subLabel: { color: '#9ab', fontSize: 12, marginTop: 12, marginBottom: 6, letterSpacing: 0.5 },
  testBtn: {
    marginTop: 16,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#1a2a40',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a3a55',
  },
  testBtnText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  smallBtn: {
    backgroundColor: '#0a7ea4',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  smallBtnText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  signOutText: { color: '#a66', fontSize: 13, fontWeight: '600' },
});
