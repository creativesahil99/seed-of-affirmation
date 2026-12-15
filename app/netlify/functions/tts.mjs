/**
 * Serverless Kokoro-82M (`af_heart`, speed 0.88) TTS endpoint for Custom Affirmations.
 * Supports DeepInfra (`DEEPINFRA_API_KEY`) or self-hosted Kokoro (`KOKORO_TTS_URL`) configured in Netlify.
 * is set in Netlify Environment Variables. Never exposes API keys to the client.
 *
 * Returns `503` cleanly when unconfigured so the PWA gracefully falls back to device voice.
 */

const ALLOWED_VOICES = new Set(['af_heart', 'af_bella', 'af_sarah', 'af_sky']);
const DEEPINFRA_TTS_URL = 'https://api.deepinfra.com/v1/openai/audio/speech';
const MAX_TEXT_LENGTH = 140;
const BLOCKED_TTS_PATTERN =
  /\b(fuck\w*|motherfuck\w*|shit\w*|bullshit|bitch\w*|bastard\w*|asshole\w*|cunt\w*|whore\w*|slut\w*|dickhead|chutiya\w*|madarchod|behenchod|bhenchod|bhosd\w*|gandu|harami|randi|lavda|lauda|nigger|faggot|kill\s+myself|commit\s+suicide)\b|f[\W_]*u[\W_]*c[\W_]*k|\bsh[*@#$%^&]+t\b|\bfu?[*@#$%^&]+c?k/i;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export default async function handler(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: CORS_HEADERS,
    });
  }

  const deepInfraKey = globalThis.process?.env?.DEEPINFRA_API_KEY?.trim() || '';
  const customKokoroUrl = globalThis.process?.env?.KOKORO_TTS_URL?.trim().replace(/\/+$/, '') || '';
  const customKokoroKey = globalThis.process?.env?.KOKORO_TTS_API_KEY?.trim() || '';
  const configured = Boolean(deepInfraKey || customKokoroUrl);
  const provider = deepInfraKey ? 'deepinfra' : customKokoroUrl ? 'kokoro-custom' : 'none';

  // Fast capability check so mobile clients know synchronously on tap whether studio `/api/tts` is live.
  // When using a public self-hosted Kokoro server (`KOKORO_TTS_URL` without a secret key),
  // expose `directUrl` so the browser calls it directly and avoids Netlify's 10s free-tier timeout.
  if (request.method === 'GET') {
    const directUrl =
      !deepInfraKey && customKokoroUrl && !customKokoroKey
        ? `${customKokoroUrl}/v1/audio/speech`
        : undefined;
    return new Response(
      JSON.stringify({
        configured,
        voice: configured ? 'af_heart' : 'device',
        provider,
        ...(directUrl ? { directUrl } : {}),
      }),
      {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'application/json',
          'Cache-Control': 'public, max-age=60',
        },
      }
    );
  }

  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  if (!configured) {
    return new Response(
      JSON.stringify({ error: 'Custom Kokoro voice API not configured yet' }),
      {
        status: 503,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON payload' }), {
      status: 400,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  }

  const rawText = typeof body?.text === 'string' ? body.text : '';
  const cleaned = rawText
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length < 3 || cleaned.length > MAX_TEXT_LENGTH) {
    return new Response(
      JSON.stringify({ error: `Text must be 3–${MAX_TEXT_LENGTH} characters.` }),
      {
        status: 400,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      }
    );
  }

  if (BLOCKED_TTS_PATTERN.test(cleaned)) {
    return new Response(
      JSON.stringify({
        error: 'Please rephrase with gentle, respectful words for your affirmation.',
      }),
      {
        status: 422,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      }
    );
  }

  const requestedVoice = typeof body?.voice === 'string' ? body.voice : 'af_heart';
  const voice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'af_heart';
  const rawSpeed = typeof body?.speed === 'number' ? body.speed : 0.88;
  const speed = Math.max(0.75, Math.min(1.1, rawSpeed));

  try {
    const endpoint = deepInfraKey ? DEEPINFRA_TTS_URL : `${customKokoroUrl}/v1/audio/speech`;
    const headers = { 'Content-Type': 'application/json' };
    if (deepInfraKey) {
      headers.Authorization = `Bearer ${deepInfraKey}`;
    } else if (customKokoroKey) {
      headers.Authorization = `Bearer ${customKokoroKey}`;
    }

    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: deepInfraKey ? 'hexgrad/Kokoro-82M' : 'kokoro',
        input: cleaned,
        voice,
        speed,
        response_format: 'mp3',
      }),
    });

    if (!upstream.ok) {
      return new Response(
        JSON.stringify({ error: 'Upstream Kokoro TTS synthesis failed' }),
        {
          status: 502,
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        }
      );
    }

    const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
    const audioBytes = await upstream.arrayBuffer();
    return new Response(audioBytes, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        'Content-Type': contentType.startsWith('audio/') ? contentType : 'audio/mpeg',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Voice-Model': `kokoro-82m-${voice}-${provider}`,
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'TTS request failed' }), {
      status: 502,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }
}
