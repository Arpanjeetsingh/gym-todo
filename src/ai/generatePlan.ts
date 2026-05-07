// Plan generation.
//
// Two modes, controlled by EXPO_PUBLIC_USE_BACKEND_AI:
//   true  → call the ai-plan Edge Function (key stays server-side)
//   false → call Gemini directly from the client (dev only — key in bundle)
//
// Production should set USE_BACKEND_AI=true. The direct path is kept for
// local dev convenience while the Edge Function isn't deployed.

import { GoogleGenAI } from '@google/genai';

import type { MuscleGroup, PlanGoal, UserProfile, Workout, Exercise } from '../types/plan';
import { invokeAiPlan, USE_BACKEND_AI, type BackendPlanResponse } from './aiClient';

// ─── Direct (dev) path: prompt + key live in client ──────────────────────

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

function getDirectApiKey(): string {
  const key = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
  if (!key) {
    throw new Error(
      'EXPO_PUBLIC_GEMINI_API_KEY is missing. Either deploy the ai-plan Edge Function and set EXPO_PUBLIC_USE_BACKEND_AI=true, or add the Gemini key for direct calls.'
    );
  }
  return key;
}

function makeId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function generatePlanDirect(
  profile: UserProfile,
  goal: PlanGoal
): Promise<BackendPlanResponse> {
  const ai = new GoogleGenAI({ apiKey: getDirectApiKey() });
  const userPrompt = `User profile and goal:\n${JSON.stringify({ profile, goal }, null, 2)}`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: [
      { role: 'user', parts: [{ text: SYSTEM_PROMPT + '\n\n' + userPrompt }] },
    ],
    config: { responseMimeType: 'application/json', temperature: 0.4 },
  });

  const text = response.text;
  if (!text) throw new Error('Gemini returned empty response.');

  let parsed: BackendPlanResponse;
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
  return parsed;
}

// ─── Public API ──────────────────────────────────────────────────────────

export interface GeneratedPlan {
  weeklyTemplate: Workout[];
  rationale: string;
}

export async function generatePlan(
  profile: UserProfile,
  goal: PlanGoal
): Promise<GeneratedPlan> {
  const raw = USE_BACKEND_AI
    ? await invokeAiPlan({ mode: 'generate', payload: { profile, goal } })
    : await generatePlanDirect(profile, goal);

  // Wrap each workout with client-generated metadata.
  const today = new Date();
  const weeklyTemplate: Workout[] = raw.weeklyTemplate.map((w, idx) => {
    const date = new Date(today);
    date.setDate(today.getDate() + idx);
    const exercises: Exercise[] = (w.exercises ?? []).map((e) => ({
      id: makeId(),
      name: e.name,
      muscles: e.muscles as MuscleGroup[],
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

  return { weeklyTemplate, rationale: raw.rationale ?? '' };
}
