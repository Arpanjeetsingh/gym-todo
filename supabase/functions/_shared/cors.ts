// CORS headers used by every Edge Function so the React Native web bundle
// can call them from a browser. RN native targets don't enforce CORS but
// these are still safe.

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
