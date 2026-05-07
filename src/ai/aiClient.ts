// Thin client for the ai-plan Edge Function.
// Wraps supabase.functions.invoke so the user's JWT is auto-attached.
//
// In dev, the same module supports a "direct" mode (call Gemini from the
// client) controlled by EXPO_PUBLIC_USE_BACKEND_AI. Production should always
// be true; dev can flip to false if the function isn't deployed yet.

import { supabase } from '../db/supabase';

export const USE_BACKEND_AI = process.env.EXPO_PUBLIC_USE_BACKEND_AI === 'true';

export interface BackendPlanResponse {
  weeklyTemplate: Array<{
    title: string;
    estimatedMinutes: number;
    exercises: Array<{
      name: string;
      muscles: string[];
      sets: number;
      reps: string;
      restSeconds: number;
      weightKg?: number;
      notes?: string;
    }>;
  }>;
  rationale: string;
}

interface InvokeOptions {
  mode: 'generate' | 'adapt';
  payload: Record<string, unknown>;
}

/**
 * Invoke the ai-plan Edge Function. Throws an Error with a user-friendly
 * message if anything fails.
 */
export async function invokeAiPlan({
  mode,
  payload,
}: InvokeOptions): Promise<BackendPlanResponse> {
  // Verify the user is signed in — Edge Function requires a JWT
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) {
    throw new Error(
      'Sign in required to use AI plan generation (the API key lives server-side).'
    );
  }

  const { data, error } = await supabase.functions.invoke<BackendPlanResponse | { error: string }>(
    'ai-plan',
    {
      body: { mode, ...payload },
    }
  );

  if (error) {
    throw new Error(`Edge Function error: ${error.message}`);
  }

  if (!data) {
    throw new Error('Edge Function returned no data.');
  }

  if ('error' in data && typeof data.error === 'string') {
    throw new Error(data.error);
  }

  if (!('weeklyTemplate' in data)) {
    throw new Error('Edge Function response missing weeklyTemplate.');
  }

  return data as BackendPlanResponse;
}
