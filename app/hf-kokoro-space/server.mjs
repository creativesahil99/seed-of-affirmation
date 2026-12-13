import crypto from 'node:crypto';
import http from 'node:http';

const PORT = Number(process.env.PORT || 7860);
const ALLOWED_VOICES = new Set(['af_heart', 'af_bella', 'af_sarah', 'af_sky']);
const BLOCKED_PATTERN =
  /\b(fuck\w*|motherfuck\w*|shit\w*|bullshit|bitch\w*|bastard\w*|asshole\w*|cunt\w*|whore\w*|slut\w*|dickhead|chutiya\w*|madarchod|behenchod|bhenchod|bhosd\w*|gandu|harami|randi|lavda|lauda|nigger|faggot|kill\s+myself|commit\s+suicide)\b|f[\W_]*u[\W_]*c[\W_]*k|\bsh[*@#$%^&]+t\b|\bfu?[*@#$%^&]+c?k/i;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// Bounded in-memory LRU cache (zero disk I/O, ~40 clips ≈ 4 MB RAM)
const MAX_CACHE_ITEMS = 40;
const clipCache = new Map();

let ttsPromise = null;
async function getTts() {
  if (!ttsPromise) {
    ttsPromise = (async () => {
      const { KokoroTTS } = await import('kokoro-js');
      console.log('[kokoro-space] Loading Kokoro-82M v1.0 (af_heart, q8, 1-thread)...');
      const instance = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
        dtype: 'q8',
        device: 'cpu',
        session_options: {
          intraOpNumThreads: 1,
          interOpNumThreads: 1,
          executionMode: 'sequential',
        },
      });
      console.log('[kokoro-space] Ready!');
      return instance;
    })().catch((err) => {
      ttsPromise = null;
      throw err;
    });
  }
  return ttsPromise;
}

function encodeWavPcm16(samples, sampleRate) {
  const numSamples = samples.length;
  const buf = Buffer.alloc(44 + numSamples * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + numSamples * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(numSamples * 2, 40);
  let offset = 44;
  for (let i = 0; i < numSamples; i += 1) {
    const c = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(c < 0 ? c * 0x8000 : c * 0x7fff, offset);
    offset += 2;
  }
  return buf;
}

// Serialize CPU inference so concurrent requests stay tidy inside 512 MB RAM
let queue = Promise.resolve();

async function synthesizeAudio(text, voice = 'af_heart', speed = 0.88) {
  const key = crypto
    .createHash('sha256')
    .update(`${voice}:${speed.toFixed(2)}:${text.toLowerCase()}`)
    .digest('hex')
    .slice(0, 20);

  const cached = clipCache.get(key);
  if (cached) {
    return { bytes: cached, contentType: 'audio/wav' };
  }

  const run = async () => {
    const hit = clipCache.get(key);
    if (hit) {
      return { bytes: hit, contentType: 'audio/wav' };
    }
    const tts = await getTts();
    const generated = await tts.generate(text, { voice, speed });
    // Direct in-memory WAV encoding avoids spawning ffmpeg subprocesses on 0.1 vCPU
    const wavBytes = encodeWavPcm16(generated.audio, generated.sampling_rate || 24000);
    if (clipCache.size >= MAX_CACHE_ITEMS) {
      const oldestKey = clipCache.keys().next().value;
      if (oldestKey) clipCache.delete(oldestKey);
    }
    clipCache.set(key, wavBytes);
    return { bytes: wavBytes, contentType: 'audio/wav' };
  };

  const job = queue.then(run, run);
  queue = job.then(
    () => {},
    () => {}
  );
  return job;
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (req.method === 'GET' && (urlPath === '/' || urlPath === '/health')) {
    res.writeHead(200, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', model: 'kokoro-82m-q8-1t', voice: 'af_heart' }));
    return;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS_HEADERS);
    res.end();
    return;
  }

  if (req.method === 'POST' && (urlPath === '/v1/audio/speech' || urlPath === '/api/tts')) {
    const requiredKey = process.env.API_KEY?.trim();
    if (requiredKey) {
      const auth = req.headers.authorization || '';
      if (auth !== `Bearer ${requiredKey}`) {
        res.writeHead(401, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Unauthorized' }));
        return;
      }
    }

    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 4096) break;
    }

    try {
      const body = JSON.parse(raw || '{}');
      const cleaned = String(body.input || body.text || '')
        .replace(/[\r\n\t]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 140);

      if (cleaned.length < 3) {
        res.writeHead(400, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Text must be 3-140 characters.' }));
        return;
      }
      if (BLOCKED_PATTERN.test(cleaned)) {
        res.writeHead(422, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Please use gentle, respectful words.' }));
        return;
      }

      const voice = ALLOWED_VOICES.has(body.voice) ? body.voice : 'af_heart';
      const rawSpeed = typeof body.speed === 'number' ? body.speed : 0.88;
      const speed = Math.max(0.75, Math.min(1.1, rawSpeed));

      const { bytes, contentType } = await synthesizeAudio(cleaned, voice, speed);
      res.writeHead(200, {
        ...CORS_HEADERS,
        'Content-Type': contentType,
        'Content-Length': String(bytes.length),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Voice-Model': `kokoro-82m-${voice}-q8-1t`,
      });
      res.end(bytes);
    } catch (err) {
      console.error('[kokoro-space] Synthesis error:', err?.message || err);
      res.writeHead(500, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'TTS generation failed' }));
    }
    return;
  }

  res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[kokoro-space] Listening on http://0.0.0.0:${PORT}`);
  void getTts().catch((err) => console.error('[kokoro-space] Warmup error:', err?.message || err));
});
