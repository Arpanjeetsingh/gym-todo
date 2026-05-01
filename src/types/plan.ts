// Core domain types — keep this file source-of-truth for AI prompts + DB schema.

export type MuscleGroup =
  | 'chest'
  | 'upper-back'
  | 'lower-back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'obliques'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'traps'
  | 'lats';

export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';

export interface UserProfile {
  id: string;
  heightCm?: number;
  weightKg?: number;
  experience: ExperienceLevel;
  daysPerWeek: number;        // realistic, not aspirational
  sessionMinutes: number;     // realistic per-session length
}

export interface PlanGoal {
  targetMuscles: MuscleGroup[];
  timeframeWeeks: number;
  notes?: string;             // free-text, e.g. "no squats, bad knees"
}

export interface Exercise {
  id: string;
  name: string;
  muscles: MuscleGroup[];
  sets: number;
  reps: string;               // e.g. "8-10" or "AMRAP"
  weightKg?: number;
  restSeconds: number;
  notes?: string;
}

export interface Workout {
  id: string;
  date: string;               // ISO date "YYYY-MM-DD"
  title: string;              // e.g. "Push Day"
  exercises: Exercise[];
  estimatedMinutes: number;
}

export interface Plan {
  id: string;
  userId: string;
  goal: PlanGoal;
  createdAt: string;          // ISO timestamp
  weeks: number;
  workouts: Workout[];
}

export interface SetLog {
  id: string;
  exerciseId: string;
  // Denormalized: exercise name at the time of logging. Survives replans
  // (which generate new exerciseIds) so we can find your last weight by name.
  exerciseName?: string;
  workoutId: string;
  setNumber: number;
  reps: number;
  weightKg?: number;
  loggedAt: string;
}

export interface WorkoutLog {
  workoutId: string;
  startedAt: string;
  completedAt?: string;
  // ADHD-forgiving: even one set logged counts as "showed up"
  showedUp: boolean;
  perceivedDifficulty?: 1 | 2 | 3 | 4 | 5;
  notes?: string;
}
