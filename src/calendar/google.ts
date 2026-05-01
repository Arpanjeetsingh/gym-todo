// Google Calendar integration — STUB.
// Wire OAuth via expo-auth-session + write Workout events to the user's primary calendar.
// Implementation deferred until plan generation works end-to-end.

import type { Workout } from '../types/plan';

export async function syncWorkoutsToCalendar(
  _workouts: Workout[],
  _accessToken: string
): Promise<{ created: number }> {
  throw new Error('Google Calendar sync not implemented yet.');
}
