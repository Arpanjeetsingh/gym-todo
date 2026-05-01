// Plan generation via Gemini.
//
// SECURITY TODO: This call currently runs on the client because the key is
// exposed via EXPO_PUBLIC_GEMINI_API_KEY. That's fine for personal dev (the
// key only lives in your dev-server bundle), but BEFORE building a release
// binary, move this to a Supabase Edge Function and drop the EXPO_PUBLIC_
// prefix from the env var.

import { GoogleGenAI } from '@google/genai';

import type { MuscleGroup, PlanGoal, UserProfile, Workout, Exercise } from '../types/plan';

const SYSTEM_PROMPT = `You are a strength coach designing a workout plan for someone with ADHD.

Hard rules:
- Output STRICT JSON. No prose, no markdown, no code fences.
- Plans must respect the user's *realistic* days/week and session length, not their aspirational version.
- Use compound lifts as the spine; isolation only as accessories.
- Reps in string form ("8-10", "AMRAP") so the user has a range, not a fixed number.
- Sessions must fit within the user's stated minutes including rest.
- Build a SINGLE WEEK template (the caller will replicate it). Include rest days as workouts with title="Rest" and empty exercises[].
- Each workout has: title (e.g. "Push Day"), estimatedMinutes, and an exercises array.
- Each exercise: name, muscles (array of muscle group strings), sets (number), reps (string), restSeconds (number), and optional weightKg, notes.

Output schema:
{
  "weeklyTemplate": [
    {
      "title": "Push Day",
      "estimatedMinutes": 45,
      "exercises": [
        {
          "name": "Incline Dumbbell Press",
          "muscles": ["chest", "shoulders", "triceps"],
          "sets": 3,
          "reps": "8-10",
          "restSeconds": 90
        }
      ]
    }
  ],
  "rationale": "1-2 sentences on why this split works for the goal."
}`;

interface GeminiPlanResponse {
  weeklyTemplate: Array<{
    title: string;
    estimatedMinutes: number;
    exercises: Array<{
      name: string;
      muscles: MuscleGroup[];
      sets: number;
      reps: string;
      restSeconds: number;
      weightKg?: number;
      notes?: string;
    }>;
  }>;
  rationale: string;
}

export interface GeneratedPlan {
  weeklyTemplate: Workout[];
  rationale: string;
}

function getApiKey(): string {
  const key = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (!key) {
    throw new Error(
      'EXPO_PUBLIC_GEMINI_API_KEY is missing. Add it to .env and restart the dev server.'
    );
  }
  return key;
}

function makeId(): string {
  // crypto.randomUUID is available in modern RN/web; fallback for older envs.
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function generatePlan(
  profile: UserProfile,
  goal: PlanGoal
): Promise<GeneratedPlan> {
  const ai = new GoogleGenAI({ apiKey: getApiKey() });

  const userPrompt = `User profile and goal:\n${JSON.stringify({ profile, goal }, null, 2)}`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: [
      { role: 'user', parts: [{ text: SYSTEM_PROMPT + '\n\n' + userPrompt }] },
    ],
    config: {
      responseMimeType: 'application/json',
      temperature: 0.4,
    },
  });

  const text = response.text;
  if (!text) throw new Error('Gemini returned empty response.');

  let parsed: GeminiPlanResponse;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    throw new Error(
      `Could not parse plan JSON: ${(err as Error).message}\n\nRaw output:\n${text.slice(0, 500)}`
    );
  }

  if (!Array.isArray(parsed.weeklyTemplate)) {
    throw new Error('Gemini response missing weeklyTemplate array.');
  }

  // Wrap each workout with client-generated metadata.
  const today = new Date();
  const weeklyTemplate: Workout[] = parsed.weeklyTemplate.map((w, idx) => {
    const date = new Date(today);
    date.setDate(today.getDate() + idx);
    const exercises: Exercise[] = (w.exercises ?? []).map((e) => ({
      id: makeId(),
      name: e.name,
      muscles: e.muscles,
      sets: e.sets,
      reps: e.reps,
      restSeconds: e.restSeconds,
      weightKg: e.weightKg,
      notes: e.notes,
    }));
    return {
      id: makeId(),
      date: date.toISOString().slice(0, 10),
      title: w.title,
      exercises,
      estimatedMinutes: w.estimatedMinutes,
    };
  });

  return {
    weeklyTemplate,
    rationale: parsed.rationale ?? '',
  };
}
