# Deploy the `ai-plan` Edge Function

This function proxies Gemini calls so the API key stays on the server. The
client (RN web/native) calls `supabase.functions.invoke('ai-plan', ...)` —
the user's auth JWT is auto-attached.

## Prerequisites

- A Supabase project (you have one — same project used for auth)
- A Gemini API key (you have one — currently in `.env`)
- Node + npm (already set up)

## One-time setup

### 1. Install the Supabase CLI

```sh
npm install -g supabase
# or, if you don't want a global install:
#   npx supabase <command>   ← just prefix every command with npx
```

Verify:

```sh
supabase --version
```

### 2. Log in

```sh
supabase login
```

Opens a browser, asks you to sign in with the same GitHub account that owns
the Supabase project. Pastes back a token automatically.

### 3. Link this repo to your Supabase project

You need your project's **ref** (the subdomain part of your URL — e.g. for
`https://abc123def.supabase.co`, the ref is `abc123def`).

```sh
supabase link --project-ref YOUR_PROJECT_REF
```

You'll be asked for the database password (the one you set when creating the
project). If you don't remember, you can reset it in the dashboard under
**Project Settings → Database**.

### 4. Set the GEMINI_API_KEY secret

```sh
supabase secrets set GEMINI_API_KEY=YOUR_GEMINI_KEY_HERE
```

This stores the key on Supabase's servers — it's never in code or your repo.
Verify:

```sh
supabase secrets list
```

Should show `GEMINI_API_KEY` (the value is hidden).

## Deploy the function

From the repo root:

```sh
supabase functions deploy ai-plan
```

If everything works you'll see:

```
Deployed Functions on project YOUR_PROJECT_REF: ai-plan
You can inspect your deployment in the Dashboard:
https://supabase.com/dashboard/project/YOUR_PROJECT_REF/functions
```

## Flip the app to use the backend

The app respects an env flag. When it's `true`, the client calls the Edge
Function. When it's `false` (or unset), it calls Gemini directly using
`EXPO_PUBLIC_GEMINI_API_KEY` — useful for local dev before deploy.

### Local

Add to `.env`:

```
EXPO_PUBLIC_USE_BACKEND_AI=true
```

Restart `npm run web`.

### Production (Vercel)

1. Vercel dashboard → your project → **Settings → Environment Variables**
2. Add `EXPO_PUBLIC_USE_BACKEND_AI` = `true` (apply to Production + Preview + Development)
3. Trigger a redeploy (push a commit, or click **Deployments → ⋯ → Redeploy**)

Once this is on in production, you can also **delete `EXPO_PUBLIC_GEMINI_API_KEY`**
from Vercel — the client no longer needs it.

## Test

1. Sign in to the app (the function requires a JWT, so anonymous calls fail)
2. Plan tab → pick muscles → Generate plan
3. Should work identically — but now the network tab shows a request to
   `your-project.supabase.co/functions/v1/ai-plan` instead of
   `generativelanguage.googleapis.com`

## Updating prompts later

Edit `supabase/functions/_shared/prompts.ts` → `supabase functions deploy ai-plan`.
No app redeploy needed. This is the main reason to host prompts server-side.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Sign in required to use AI plan generation` | You're not signed in. Profile → Sign in. |
| `Edge Function error: Function not found` | Run `supabase functions deploy ai-plan` |
| `GEMINI_API_KEY not set on the server` | `supabase secrets set GEMINI_API_KEY=...` |
| `Edge Function error: 401` | Auth token isn't reaching the function. Check `supabase.auth.getSession()` returns a session. |
| Works locally, not in prod | You forgot to set `EXPO_PUBLIC_USE_BACKEND_AI=true` in Vercel env, or didn't redeploy. |
