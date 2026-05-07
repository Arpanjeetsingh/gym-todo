// Adaptive replan: server (or client) reads what the user actually did and
// rewrites the weekly template to match real behavior.
//
// Same dual-mode shape as generatePlan: backend Edge Function vs direct call,
// controlled by EXPO_PUBLIC_USE_BACKEND_AI.

import { GoogleGenAI } from '@google/genai';

import type {
  Exercise,
  MuscleGroup,
  SetLog,
  UserProfile,
  Workout,
  WorkoutLog,
} from '../types/plan';
import { invokeAiPlan, USE_BACKEND_AI, type BackendPlanResponse } from './aiClient';
import type { GeneratedPlan } from './generatePlan';

// ─── Direct (dev) path ───────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a strength coach revising a workout plan based on the user's REAL behavior over the past week or two. The user has ADHD and struggles with consistency.

Your job: read what they planned vs what they actually did, and produce a new weekly template that fits their real life — not their aspirational version.

Hard rules:
- Output STRICT JSON. No prose, no markdown, no code fences.
- Same schema as the original plan: weeklyTemplate (array of workouts) + rationale.
- The rationale MUST explicitly explain what changed and WHY, referring to the user's actual behavior. Be direct but not judgmental ("you skipped legs 2 weeks running, so we cut it to 1×/week and front-load it Monday when motivation is highest").
- Adaptation principles:
  * If they consistently SKIP a day → either drop it, move it, or shorten it
  * If they consistently FINISH workouts in less time than estimated → they can handle more volume; add a set or harder accessories
  * If they do the "tiny win" (showed up but didn't finish) repeatedly → workouts are too long; cut by 30%
  * If they're hitting most sets → progress them (heavier, +reps, or harder variation)
  * If a SPECIFIC exercise is consistently skipped → swap it for an alternative targeting same muscles
  * Preserve the user's stated days/week and session length as the *upper bound*
- Use compound lifts as the spine; isolation second.
- Reps in string form ("8-10", "AMRAP").
- Each workout: title, estimatedMinutes, exercises[].
- Each exercise: name, muscles[], sets, reps, restSeconds, optional weightKg, optional notes.

Output schema:
{
  "weeklyTemplate": [ { "title": "...", "estimatedMinutes": 45, "exercises": [...] }, ... ],
  "rationale": "1-3 sentences explaining what changed and why."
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

/**
 * Build a compact behavior summary for the AI to reason over.
 * (Used in BOTH paths — sent to the Edge Function or built in-place for direct call.)
 */
function summarizeBehavior(
  plan: GeneratedPlan,
  workoutLogs: WorkoutLog[],
  setLogs: SetLog[]
): unknown {
  const setsByWorkout = new Map<string, SetLog[]>();
  for (const s of setLogs) {
    const arr = setsByWorkout.get(s.workoutId) ?? [];
    arr.push(s);
    setsByWorkout.set(s.workoutId, arr);
  }

  const workoutLogByWorkoutId = new Map<string, WorkoutLog>();
  for (const w of workoutLogs) workoutLogByWorkoutId.set(w.workoutId, w);

  return plan.weeklyTemplate.map((w) => {
    const log = workoutLogByWorkoutId.get(w.id);
    const plannedSets = w.exercises.reduce((sum, e) => sum + e.sets, 0);
    const workoutSetLogs = setsByWorkout.get(w.id) ?? [];
    const loggedSets = workoutSetLogs.length;
    const exerciseCoverage = w.exercises.map((e) => {
      const logged = workoutSetLogs.filter((s) => s.exerciseId === e.id);
      const weightsUsed = logged.map((s) => s.weightKg).filter((x): x is number => x != null);
      const repsActual = logged.map((s) => s.reps).filter((r) => r > 0);
      return {
        exercise: e.name,
        plannedSets: e.sets,
        plannedReps: e.reps,
        loggedSets: logged.length,
        skipped: logged.length === 0,
        avgWeightKg:
          weightsUsed.length > 0
            ? Math.round((weightsUsed.reduce((a, b) => a + b, 0) / weightsUsed.length) * 10) / 10
            : null,
        avgRepsActual:
          repsActual.length > 0
            ? Math.round(repsActual.reduce((a, b) => a + b, 0) / repsActual.length)
            : null,
      };
    });
    return {
      workout: w.title,
      isRest: w.exercises.length === 0,
      showedUp: log?.showedUp ?? false,
      finished: !!log?.completedAt && loggedSets >= plannedSets * 0.8,
      plannedSets,
      loggedSets,
      perceivedDifficulty: log?.perceivedDifficulty ?? null,
      exerciseCoverage,
    };
  });
}

async function adaptPlanDirect(
  profile: UserProfile,
  currentPlan: GeneratedPlan,
  workoutLogs: WorkoutLog[],
  setLogs: SetLog[]
): Promise<BackendPlanResponse> {
  const ai = new GoogleGenAI({ apiKey: getDirectApiKey() });
  const behaviorSummary = summarizeBehavior(currentPlan, workoutLogs, setLogs);

  const userPrompt = `User profile:
${JSON.stringify(profile, null, 2)}

Original rationale for current plan:
${currentPlan.rationale || '(none)'}

Current weekly template:
${JSON.stringify(
  currentPlan.weeklyTemplate.map((w) => ({
    title: w.title,
    estimatedMinutes: w.estimatedMinutes,
    exercises: w.exercises.map((e) => ({
      name: e.name,
      sets: e.sets,
      reps: e.reps,
      muscles: e.muscles,
    })),
  })),
  null,
  2
)}

What actually happened (per planned workout):
${JSON.stringify(behaviorSummary, null, 2)}`;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: [{ role: 'user', parts: [{ text: SYSTEM_PROMPT + '\n\n' + userPrompt }] }],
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

export async function adaptPlan(
  profile: UserProfile,
  currentPlan: GeneratedPlan,
  workoutLogs: WorkoutLog[],
  setLogs: SetLog[]
): Promise<GeneratedPlan> {
  if (workoutLogs.length === 0 && setLogs.length === 0) {
    throw new Error(
      "No activity logged yet — there's nothing for the AI to adapt to. Try the plan as-is for a few days first."
    );
  }

  let raw: BackendPlanResponse;
  if (USE_BACKEND_AI) {
    // Backend handles the prompt; we send a slim payload with the behavior summary.
    raw = await invokeAiPlan({
      mode: 'adapt',
      payload: {
        profile,
        currentPlan: {
          weeklyTemplate: currentPlan.weeklyTemplate.map((w) => ({
            title: w.title,
            estimatedMinutes: w.estimatedMinutes,
            exercises: w.exercises.map((e) => ({
              name: e.name,
              sets: e.sets,
              reps: e.reps,
              muscles: e.muscles,
            })),
          })),
          rationale: currentPlan.rationale,
        },
        behaviorSummary: summarizeBehavior(currentPlan, workoutLogs, setLogs),
      },
    });
  } else {
    raw = await adaptPlanDirect(profile, currentPlan, workoutLogs, setLogs);
  }

  // Wrap with new client-generated metadata.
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
