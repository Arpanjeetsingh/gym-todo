// ai-plan Edge Function — backend proxy for Gemini.
//
// Why this exists:
// - Keeps GEMINI_API_KEY server-side (set via `supabase secrets set`)
// - Authenticates calls via the user's Supabase JWT (no token = 401)
// - Centralizes the system prompts, so prompt updates don't require an app
//   redeploy
//
// Body schema:
//   { mode: "generate", profile, goal }
//   { mode: "adapt", profile, currentPlan, behaviorSummary }
//
// Returns the Gemini-parsed JSON directly: { weeklyTemplate, rationale }
// Errors come back as { error: string } with appropriate HTTP status.

import { corsHeaders } from '../_shared/cors.ts';
import { GENERATE_PROMPT, ADAPT_PROMPT } from '../_shared/prompts.ts';

const GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

interface GeneratePayload {
  mode: 'generate';
  profile: unknown;
  goal: { targetMuscles: string[]; timeframeWeeks: number; notes?: string };
}

interface AdaptPayload {
  mode: 'adapt';
  profile: unknown;
  currentPlan: { weeklyTemplate: unknown; rationale: string };
  behaviorSummary: unknown;
}

type RequestBody = GeneratePayload | AdaptPayload;

function buildUserPrompt(body: RequestBody): string {
  if (body.mode === 'generate') {
    return `User profile and goal:\n${JSON.stringify(
      { profile: body.profile, goal: body.goal },
      null,
      2
    )}`;
  }
  return `User profile:
${JSON.stringify(body.profile, null, 2)}

Original rationale for current plan:
${body.currentPlan.rationale || '(none)'}

Current weekly template:
${JSON.stringify(body.currentPlan.weeklyTemplate, null, 2)}

What actually happened (per planned workout):
${JSON.stringify(body.behaviorSummary, null, 2)}`;
}

Deno.serve(async (req: Request) => {
  // Preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Auth — Supabase Edge Functions auto-verify the user JWT when invoked via
  // the supabase-js client. We additionally require an Authorization header
  // so anonymous calls fail fast.
  const authHeader = req.headers.get('Authorization');
  if (!authHeader || !authHeader.toLowerCase().startsWith('bearer ')) {
    return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'GEMINI_API_KEY not set on the server' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  let body: RequestBody;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  if (body.mode !== 'generate' && body.mode !== 'adapt') {
    return new Response(
      JSON.stringify({ error: 'mode must be "generate" or "adapt"' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  const systemPrompt = body.mode === 'generate' ? GENERATE_PROMPT : ADAPT_PROMPT;
  const userPrompt = buildUserPrompt(body);

  const geminiRes = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        { role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.4,
      },
    }),
  });

  if (!geminiRes.ok) {
    const detail = await geminiRes.text();
    return new Response(
      JSON.stringify({
        error: `Gemini ${geminiRes.status}: ${detail.slice(0, 300)}`,
      }),
      {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  const geminiJson = await geminiRes.json();
  const text: string | undefined =
    geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    return new Response(
      JSON.stringify({ error: 'Gemini returned empty response' }),
      {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: `Could not parse plan JSON: ${(err as Error).message}`,
        raw: text.slice(0, 500),
      }),
      {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  return new Response(JSON.stringify(parsed), {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
