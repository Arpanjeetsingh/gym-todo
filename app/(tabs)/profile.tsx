import React, { useState } from 'react';
import { Alert, Platform, ScrollView, Text, TextInput, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { LogOut, Bell } from 'lucide-react-native';

import { OutlineButton } from '@/src/components/GradientButton';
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

  const handleToggleReminders = async () => {
    const next = !notificationSettings.enabled;
    setSavingNotif(true);
    try {
      const result = await updateNotificationSettings({ enabled: next });
      if (next) {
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
    <SafeAreaView className="flex-1 bg-bg" edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Text className="text-ink text-5xl font-extrabold tracking-tight mb-6">Profile</Text>

        {/* Account card */}
        <View className="bg-bg-card border border-border-subtle/50 rounded-2xl p-4 flex-row items-center justify-between">
          {user ? (
            <>
              <View className="flex-1 mr-3">
                <Text className="text-ink text-sm font-semibold" numberOfLines={1}>
                  {user.email}
                </Text>
                <Text className="text-ink-dim text-xs mt-0.5">Signed in</Text>
              </View>
              <Pressable
                onPress={handleSignOut}
                className="flex-row items-center gap-2 active:opacity-60">
                <LogOut color="#f87171" size={16} />
                <Text className="text-danger text-sm font-semibold">Sign out</Text>
              </Pressable>
            </>
          ) : (
            <>
              <View className="flex-1 mr-3">
                <Text className="text-ink text-sm font-semibold">Not signed in</Text>
                <Text className="text-ink-dim text-xs mt-0.5">Local-only mode</Text>
              </View>
              <Pressable onPress={() => router.push('/auth')} className="active:opacity-60">
                <Text className="text-teal-end text-sm font-semibold">Sign in</Text>
              </Pressable>
            </>
          )}
        </View>

        <Text className="text-ink-muted text-sm leading-5 mt-4 mb-1">
          Be honest. The plan is built around your real schedule.
        </Text>

        {/* Experience level */}
        <Section label="Experience level">
          <View className="flex-row gap-2">
            {EXPERIENCE_OPTIONS.map((level) => (
              <Chip
                key={level}
                label={level}
                active={profile.experience === level}
                onPress={() => updateProfile({ experience: level })}
                fullWidth
                capitalize
              />
            ))}
          </View>
        </Section>

        {/* Days per week */}
        <Section label="Days per week">
          <View className="flex-row gap-2">
            {DAYS_PER_WEEK_OPTIONS.map((days) => (
              <Chip
                key={days}
                label={String(days)}
                active={profile.daysPerWeek === days}
                onPress={() => updateProfile({ daysPerWeek: days })}
                fullWidth
              />
            ))}
          </View>
        </Section>

        {/* Session length */}
        <Section label="Session length (minutes)">
          <View className="flex-row gap-2">
            {SESSION_MINUTES_OPTIONS.map((mins) => (
              <Chip
                key={mins}
                label={String(mins)}
                active={profile.sessionMinutes === mins}
                onPress={() => updateProfile({ sessionMinutes: mins })}
                fullWidth
              />
            ))}
          </View>
        </Section>

        {/* Body metrics */}
        <Section label="Body metrics">
          <View className="flex-row gap-3">
            <View className="flex-1 gap-1.5">
              <Text className="text-ink-faint text-[10px] font-semibold uppercase tracking-wider">
                Height (cm)
              </Text>
              <TextInput
                className="h-12 px-4 rounded-xl bg-bg-card border border-border-subtle text-ink text-base font-semibold"
                keyboardType="numeric"
                placeholder="—"
                placeholderTextColor="#4b5c70"
                value={profile.heightCm?.toString() ?? ''}
                onChangeText={(t) => {
                  const n = parseInt(t, 10);
                  updateProfile({ heightCm: Number.isFinite(n) ? n : undefined });
                }}
              />
            </View>
            <View className="flex-1 gap-1.5">
              <Text className="text-ink-faint text-[10px] font-semibold uppercase tracking-wider">
                Weight (kg)
              </Text>
              <TextInput
                className="h-12 px-4 rounded-xl bg-bg-card border border-border-subtle text-ink text-base font-semibold"
                keyboardType="numeric"
                placeholder="—"
                placeholderTextColor="#4b5c70"
                value={profile.weightKg?.toString() ?? ''}
                onChangeText={(t) => {
                  const n = parseFloat(t);
                  updateProfile({ weightKg: Number.isFinite(n) ? n : undefined });
                }}
              />
            </View>
          </View>
        </Section>

        {/* Workout reminders */}
        <View className="mt-6">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-ink-dim text-[11px] font-semibold uppercase tracking-[0.2em]">
              Workout reminders
            </Text>
            <Pressable
              onPress={handleToggleReminders}
              disabled={savingNotif}
              className={`w-12 h-7 rounded-full p-1 ${
                notificationSettings.enabled ? 'bg-teal-end' : 'bg-border-subtle'
              }`}>
              <View
                className={`w-5 h-5 rounded-full bg-white ${
                  notificationSettings.enabled ? 'ml-auto' : ''
                }`}
              />
            </Pressable>
          </View>

          {notificationSettings.enabled && (
            <View className="bg-bg-card border border-border-subtle/50 rounded-2xl p-4 gap-4">
              <Text className="text-ink-dim text-xs">
                Get a notification before your scheduled workout. Best on iOS/Android.
              </Text>

              <View>
                <Text className="text-ink-faint text-[10px] font-semibold uppercase tracking-wider mb-2">
                  Reminder time
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {HOUR_OPTIONS.map((h) => (
                    <Chip
                      key={h}
                      label={formatTime(h, 0)}
                      active={notificationSettings.hour === h}
                      onPress={() => updateNotificationSettings({ hour: h })}
                      small
                    />
                  ))}
                </View>
              </View>

              <View>
                <Text className="text-ink-faint text-[10px] font-semibold uppercase tracking-wider mb-2">
                  Notify me (mins before)
                </Text>
                <View className="flex-row gap-2">
                  {LEAD_OPTIONS.map((m) => (
                    <Chip
                      key={m}
                      label={String(m)}
                      active={notificationSettings.leadMinutes === m}
                      onPress={() => updateNotificationSettings({ leadMinutes: m })}
                      small
                    />
                  ))}
                </View>
              </View>

              <OutlineButton
                label="Send test notification (10s)"
                leftIcon={<Bell color="#9ab3c7" size={14} />}
                onPress={handleTest}
              />
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="mt-6">
      <Text className="text-ink-dim text-[11px] font-semibold uppercase tracking-[0.2em] mb-3">
        {label}
      </Text>
      {children}
    </View>
  );
}

interface ChipProps {
  label: string;
  active: boolean;
  onPress: () => void;
  fullWidth?: boolean;
  capitalize?: boolean;
  small?: boolean;
}

function Chip({ label, active, onPress, fullWidth, capitalize, small }: ChipProps) {
  const py = small ? 'py-2' : 'py-2.5';
  const px = small ? 'px-3' : 'px-4';
  const textSize = small ? 'text-xs' : 'text-sm';
  const wrapperClass = fullWidth ? 'flex-1' : '';

  return (
    <Pressable onPress={onPress} className={wrapperClass}>
      {active ? (
        <LinearGradient
          colors={['#0a7ea4', '#0fb6e0']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          className={`${py} ${fullWidth ? '' : px} rounded-full items-center`}>
          <Text
            className={`text-white ${textSize} font-semibold ${capitalize ? 'capitalize' : ''}`}>
            {label}
          </Text>
        </LinearGradient>
      ) : (
        <View
          className={`${py} ${fullWidth ? '' : px} rounded-full items-center bg-bg-card border border-border-subtle/50`}>
          <Text
            className={`text-ink-muted ${textSize} font-semibold ${capitalize ? 'capitalize' : ''}`}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
