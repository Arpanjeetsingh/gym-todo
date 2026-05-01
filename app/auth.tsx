import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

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
      const result = mode === 'sign-in'
        ? await signIn(email.trim(), password)
        : await signUp(email.trim(), password);
      if (!result.ok) {
        setError(result.error ?? 'Unknown error');
        return;
      }
      if (mode === 'sign-up') {
        setInfo(
          'Account created. If email confirmation is on in your Supabase project, check your inbox before signing in.'
        );
        setMode('sign-in');
        setPassword('');
      } else {
        // signed in — onAuthChange in AppState will pick it up
        router.back();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Text style={styles.h1}>{mode === 'sign-in' ? 'Sign in' : 'Create account'}</Text>
          <Text style={styles.sub}>
            Cloud sync, cross-device. Optional — the app works locally without an account.
          </Text>

          {!isSupabaseConfigured && (
            <View style={styles.warningBox}>
              <Text style={styles.warningTitle}>Supabase not configured</Text>
              <Text style={styles.warningText}>
                Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env, then restart the dev server.
              </Text>
            </View>
          )}

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            placeholder="you@example.com"
            placeholderTextColor="#566"
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
            placeholder="at least 6 characters"
            placeholderTextColor="#566"
          />

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}
          {info && (
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>{info}</Text>
            </View>
          )}

          <Pressable
            style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
            onPress={handleSubmit}
            disabled={submitting || !isSupabaseConfigured}>
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitBtnText}>
                {mode === 'sign-in' ? 'Sign in' : 'Create account'}
              </Text>
            )}
          </Pressable>

          <Pressable
            style={styles.switchBtn}
            onPress={() => {
              setMode((m) => (m === 'sign-in' ? 'sign-up' : 'sign-in'));
              setError(null);
              setInfo(null);
            }}>
            <Text style={styles.switchText}>
              {mode === 'sign-in'
                ? "No account yet? Create one."
                : 'Have an account? Sign in.'}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0b1220' },
  scroll: { padding: 24 },
  h1: { color: '#fff', fontSize: 28, fontWeight: '700' },
  sub: { color: '#9ab', fontSize: 14, marginTop: 4, marginBottom: 16, lineHeight: 20 },
  label: { color: '#9ab', fontSize: 12, marginBottom: 6, marginTop: 12, letterSpacing: 0.5 },
  input: {
    backgroundColor: '#1a2a40',
    color: '#fff',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    fontSize: 15,
  },
  submitBtn: {
    marginTop: 24,
    backgroundColor: '#0a7ea4',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  switchBtn: { marginTop: 12, paddingVertical: 12, alignItems: 'center' },
  switchText: { color: '#9ab', fontSize: 13, fontWeight: '500' },
  errorBox: {
    marginTop: 12,
    backgroundColor: '#3a1818',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#a33',
  },
  errorText: { color: '#ffd6d6', fontSize: 13 },
  infoBox: {
    marginTop: 12,
    backgroundColor: '#18331f',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2a8a4a',
  },
  infoText: { color: '#bff5cc', fontSize: 13 },
  warningBox: {
    marginBottom: 12,
    backgroundColor: '#3a2818',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#a73',
  },
  warningTitle: { color: '#ffe4b3', fontWeight: '700', marginBottom: 4 },
  warningText: { color: '#fff0d6', fontSize: 13, lineHeight: 18 },
});
