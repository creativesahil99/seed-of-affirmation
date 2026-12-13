/**
 * Serverless Kokoro-82M (`af_heart`, speed 0.88) TTS endpoint for Custom Affirmations.
 * Uses DeepInfra's OpenAI-compatible speech API (~$0.80 / 1M chars) when `DEEPINFRA_API_KEY`
 * is set in Netlify Environment Variables. Never exposes API keys to the client.
 *
 * Returns `503` cleanly when unconfigured so the PWA gracefully falls back to device voice.
 */

const ALLOWED_VOICES = new Set(['af_heart', 'af_bella', 'af_sarah', 'af_sky']);
const DEEPINFRA_TTS_URL = 'https://api.deepinfra.com/v1/openai/audio/speech';
const MAX_TEXT_LENGTH = 140;
const BLOCKED_TTS_PATTERN =
  /\b(fuck\w*|motherfuck\w*|shit\w*|bullshit|bitch\w*|bastard\w*|asshole\w*|cunt\w*|whore\w*|slut\w*|dickhead|chutiya\w*|madarchod|behenchod|bhenchod|bhosd\w*|gandu|harami|randi|lavda|lauda|nigger|faggot|kill\s+myself|commit\s+suicide)\b|f[\W_]*u[\W_]*c[\W_]*k|\bsh[*@#$%^&]+t\b|\bfu?[*@#$%^&]+c?k/i;

export default async function handler(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });
  }

  if (request.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const apiKey = globalThis.process?.env?.DEEPINFRA_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'Custom Kokoro voice API not configured yet' }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON payload' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      }
    );
  }

  const requestedVoice = typeof body?.voice === 'string' ? body.voice : 'af_heart';
  const voice = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'af_heart';
  const rawSpeed = typeof body?.speed === 'number' ? body.speed : 0.88;
  const speed = Math.max(0.75, Math.min(1.1, rawSpeed));

  try {
    const upstream = await fetch(DEEPINFRA_TTS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'hexgrad/Kokoro-82M',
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
          headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        }
      );
    }

    const audioBytes = await upstream.arrayBuffer();
    return new Response(audioBytes, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Voice-Model': `kokoro-82m-${voice}`,
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'TTS request failed' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }
}
