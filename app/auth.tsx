import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Check } from 'lucide-react-native';

import { GradientButton } from '@/src/components/GradientButton';
import { signIn, signUp } from '@/src/db/auth';
import { isSupabaseConfigured } from '@/src/db/supabase';

type Mode = 'sign-in' | 'sign-up';

export default function AuthScreen() {
  const [mode, setMode] = useState<Mode>('sign-in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    setInfo(null);
    if (!email.includes('@') || password.length < 6) {
      setError('Enter a valid email and a password of at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const result =
        mode === 'sign-in'
          ? await signIn(email.trim(), password)
          : await signUp(email.trim(), password);
      if (!result.ok) {
        setError(result.error ?? 'Unknown error');
        return;
      }
      if (mode === 'sign-up') {
        setInfo('Account created — sign in below.');
        setMode('sign-in');
        setPassword('');
      } else {
        router.back();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isSignIn = mode === 'sign-in';

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={['bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled">
          {/* Header */}
          <Text className="text-ink text-4xl font-extrabold tracking-tight">
            {isSignIn ? 'Welcome back' : 'Create account'}
          </Text>
          <Text className="text-ink-muted text-base mt-2 mb-6">
            {isSignIn
              ? 'Sign in to sync your plan across devices.'
              : 'Cloud sync, cross-device. Optional — the app works locally without an account.'}
          </Text>

          {/* Supabase not configured warning */}
          {!isSupabaseConfigured && (
            <View className="rounded-2xl border border-yellow-700/40 bg-yellow-900/20 p-4 mb-4">
              <Text className="text-yellow-200 font-bold mb-1">Supabase not configured</Text>
              <Text className="text-yellow-100/80 text-xs leading-5">
                Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env, then restart the dev server.
              </Text>
            </View>
          )}

          {/* Info success card */}
          {info && (
            <View className="flex-row items-center gap-3 p-4 rounded-2xl bg-success/10 border border-success/30 mb-4">
              <View className="w-6 h-6 rounded-full bg-success/20 items-center justify-center">
                <Check color="#22c55e" size={14} />
              </View>
              <Text className="text-success text-sm font-semibold flex-1">{info}</Text>
            </View>
          )}

          {/* Email input */}
          <Text className="text-ink-faint text-[11px] font-semibold uppercase tracking-wider mb-2">
            Email
          </Text>
          <TextInput
            className="h-14 px-4 rounded-xl bg-bg-card border border-border-subtle text-ink text-base font-medium"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            placeholder="you@example.com"
            placeholderTextColor="#4b5c70"
          />

          {/* Password input */}
          <Text className="text-ink-faint text-[11px] font-semibold uppercase tracking-wider mb-2 mt-4">
            Password
          </Text>
          <TextInput
            className="h-14 px-4 rounded-xl bg-bg-card border border-border-subtle text-ink text-base font-medium"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={isSignIn ? 'current-password' : 'new-password'}
            placeholder="••••••••"
            placeholderTextColor="#4b5c70"
          />

          {/* Error */}
          {error && (
            <View className="rounded-2xl border border-danger/40 bg-danger/10 p-3 mt-4">
              <Text className="text-danger/90 text-sm">{error}</Text>
            </View>
          )}

          {/* Submit */}
          <View className="mt-6">
            <GradientButton
              label={isSignIn ? 'Sign in' : 'Create account'}
              loading={submitting}
              loadingLabel={isSignIn ? 'Signing in…' : 'Creating account…'}
              onPress={handleSubmit}
              disabled={!isSupabaseConfigured}
            />
          </View>

          {/* Mode switch */}
          <Pressable
            onPress={() => {
              setMode((m) => (m === 'sign-in' ? 'sign-up' : 'sign-in'));
              setError(null);
              setInfo(null);
            }}
            className="mt-4 py-3 items-center">
            <Text className="text-ink-dim text-sm">
              {isSignIn ? 'No account yet? ' : 'Have an account? '}
              <Text className="text-teal-end font-semibold">
                {isSignIn ? 'Create one.' : 'Sign in.'}
              </Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
