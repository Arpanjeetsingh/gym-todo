// Supabase client. Sessions persist via AsyncStorage on native, localStorage on web.
// The anon key is safe to ship to clients — RLS policies in db/schema.sql do
// the actual access control.

import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

if (!isSupabaseConfigured) {
  console.warn(
    '[supabase] EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY missing. ' +
      'Auth + DB calls will fail until .env is filled and the dev server restarted.'
  );
}

export const supabase = createClient(
  url ?? 'http://localhost',
  anonKey ?? 'placeholder-anon-key',
  {
    auth: {
      // Use AsyncStorage on native; supabase-js falls back to localStorage on web.
      storage: Platform.OS === 'web' ? undefined : AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      // detectSessionInUrl is needed for OAuth redirect flows on web; harmless on native.
      detectSessionInUrl: Platform.OS === 'web',
    },
  }
);
