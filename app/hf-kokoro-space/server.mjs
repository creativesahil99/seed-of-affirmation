import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.PORT || 7860);
const CACHE_DIR = '/tmp/tts-cache';
const ALLOWED_VOICES = new Set(['af_heart', 'af_bella', 'af_sarah', 'af_sky']);
const BLOCKED_PATTERN =
  /\b(fuck\w*|motherfuck\w*|shit\w*|bullshit|bitch\w*|bastard\w*|asshole\w*|cunt\w*|whore\w*|slut\w*|dickhead|chutiya\w*|madarchod|behenchod|bhenchod|bhosd\w*|gandu|harami|randi|lavda|lauda|nigger|faggot|kill\s+myself|commit\s+suicide)\b|f[\W_]*u[\W_]*c[\W_]*k|\bsh[*@#$%^&]+t\b|\bfu?[*@#$%^&]+c?k/i;

fs.mkdirSync(CACHE_DIR, { recursive: true });

let ttsPromise = null;
async function getTts() {
  if (!ttsPromise) {
    ttsPromise = (async () => {
      const { KokoroTTS } = await import('kokoro-js');
      console.log('[kokoro-space] Loading Kokoro-82M v1.0 (af_heart, q8)...');
      const instance = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
        dtype: 'q8',
        device: 'cpu',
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

// Serialize CPU inference so concurrent requests don't spike RAM on 2-vCPU free tier
let queue = Promise.resolve();

async function synthesizeAudio(text, voice = 'af_heart', speed = 0.88) {
  const hash = crypto
    .createHash('sha256')
    .update(`${voice}:${speed.toFixed(2)}:${text.toLowerCase()}`)
    .digest('hex')
    .slice(0, 20);
  const mp3Path = path.join(CACHE_DIR, `${hash}.mp3`);
  if (fs.existsSync(mp3Path)) {
    return { bytes: fs.readFileSync(mp3Path), contentType: 'audio/mpeg' };
  }

  const run = async () => {
    if (fs.existsSync(mp3Path)) {
      return { bytes: fs.readFileSync(mp3Path), contentType: 'audio/mpeg' };
    }
    const tts = await getTts();
    const generated = await tts.generate(text, { voice, speed });
    const wavBytes = encodeWavPcm16(generated.audio, generated.sampling_rate || 24000);
    const wavPath = path.join(CACHE_DIR, `${hash}.wav`);
    fs.writeFileSync(wavPath, wavBytes);
    try {
      await execFileAsync('ffmpeg', [
        '-y',
        '-i',
        wavPath,
        '-ac',
        '1',
        '-ar',
        '24000',
        '-b:a',
        '64k',
        mp3Path,
      ]);
      fs.unlinkSync(wavPath);
      return { bytes: fs.readFileSync(mp3Path), contentType: 'audio/mpeg' };
    } catch {
      try {
        fs.unlinkSync(wavPath);
      } catch {
        // Ignore cleanup failure
      }
      return { bytes: wavBytes, contentType: 'audio/wav' };
    }
  };

  const job = queue.then(run, run);
  queue = job.then(
    () => {},
    () => {}
  );
  return job;
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  // Health check for Hugging Face Spaces / Render
  if (req.method === 'GET' && (urlPath === '/' || urlPath === '/health')) {
    res.writeHead(200, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', model: 'kokoro-82m', voice: 'af_heart' }));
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
        'X-Voice-Model': `kokoro-82m-${voice}-hf-space`,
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
