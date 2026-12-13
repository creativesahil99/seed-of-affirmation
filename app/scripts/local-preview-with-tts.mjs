/**
 * Local $0 Production Preview Server + Exact Kokoro-82M (`af_heart`, speed 0.88) `/api/tts` Bridge.
 * Serves `app/dist/` at http://127.0.0.1:4175/ and synthesizes any custom user-typed affirmation
 * in the exact same `af_heart` Kokoro voice used for all 60 curated affirmations & 4 coach prompts.
 *
 * Usage: node app/scripts/local-preview-with-tts.mjs
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appDir = path.resolve(__dirname, '..');
const distDir = path.join(appDir, 'dist');
const clipCacheDir = path.join(appDir, '.kokoro-local-cache');
const PORT = Number(process.env.PORT || 4175);
const BLOCKED_TTS_PATTERN =
  /\b(fuck\w*|motherfuck\w*|shit\w*|bullshit|bitch\w*|bastard\w*|asshole\w*|cunt\w*|whore\w*|slut\w*|dickhead|chutiya\w*|madarchod|behenchod|bhenchod|bhosd\w*|gandu|harami|randi|lavda|lauda|nigger|faggot|kill\s+myself|commit\s+suicide)\b|f[\W_]*u[\W_]*c[\W_]*k|\bsh[*@#$%^&]+t\b|\bfu?[*@#$%^&]+c?k/i;

fs.mkdirSync(clipCacheDir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

let ttsPromise = null;
async function getKokoroTts() {
  if (!ttsPromise) {
    ttsPromise = (async () => {
      const { KokoroTTS } = await import('kokoro-js');
      console.log('[kokoro-local] Loading Kokoro-82M v1.0 (af_heart, q8)...');
      const instance = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
        dtype: 'q8',
        device: 'cpu',
      });
      console.log('[kokoro-local] Kokoro-82M af_heart voice ready!');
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
  const buffer = Buffer.alloc(44 + numSamples * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); // Byte rate
  buffer.writeUInt16LE(2, 32); // Block align
  buffer.writeUInt16LE(16, 34); // Bits per sample
  buffer.write('data', 36);
  buffer.writeUInt32LE(numSamples * 2, 40);

  let offset = 44;
  for (let i = 0; i < numSamples; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    buffer.writeInt16LE(clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, offset);
    offset += 2;
  }
  return buffer;
}

async function synthesizeKokoroWav(text, voice = 'af_heart', speed = 0.88) {
  const hash = crypto
    .createHash('sha256')
    .update(`${voice}:${speed.toFixed(2)}:${text.toLowerCase()}`)
    .digest('hex')
    .slice(0, 20);
  const cacheFile = path.join(clipCacheDir, `${hash}.wav`);
  if (fs.existsSync(cacheFile)) {
    return fs.readFileSync(cacheFile);
  }

  const tts = await getKokoroTts();
  const audio = await tts.generate(text, { voice, speed });
  const wavBuffer = encodeWavPcm16(audio.audio, audio.sampling_rate || 24000);
  fs.writeFileSync(cacheFile, wavBuffer);
  return wavBuffer;
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  // Capability check for local Kokoro-82M af_heart TTS endpoint
  if (urlPath === '/api/tts' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
    });
    res.end(JSON.stringify({ configured: true, voice: 'af_heart', provider: 'kokoro-local' }));
    return;
  }

  // Local Kokoro-82M af_heart TTS synthesis endpoint
  if (urlPath === '/api/tts' && req.method === 'POST') {
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 4096) break;
    }
    try {
      const parsed = JSON.parse(raw || '{}');
      const cleaned = String(parsed.text || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 140);
      if (cleaned.length < 3) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Text too short' }));
        return;
      }
      if (BLOCKED_TTS_PATTERN.test(cleaned)) {
        res.writeHead(422, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'Please rephrase with gentle, respectful words for your affirmation.',
          })
        );
        return;
      }
      const speed = typeof parsed.speed === 'number' ? Math.max(0.75, Math.min(1.1, parsed.speed)) : 0.88;
      const wav = await synthesizeKokoroWav(cleaned, 'af_heart', speed);
      res.writeHead(200, {
        'Content-Type': 'audio/wav',
        'Content-Length': String(wav.length),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Voice-Model': 'kokoro-82m-af_heart-local',
      });
      res.end(wav);
    } catch (err) {
      console.error('[kokoro-local] TTS error:', err?.message || err);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Local Kokoro TTS failed' }));
    }
    return;
  }

  // Static app/dist server (with SPA fallback, preserving /privacy.html)
  let filePath = path.join(distDir, urlPath === '/' ? 'index.html' : urlPath);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(distDir, 'index.html');
  }
  const ext = path.extname(filePath).toLowerCase();
  const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
  if (urlPath === '/sw.js' || urlPath === '/index.html' || urlPath === '/') {
    headers['Cache-Control'] = 'no-cache';
  }
  res.writeHead(200, headers);
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`  ➜  Local Preview + Kokoro af_heart TTS: http://127.0.0.1:${PORT}/`);
  // Pre-warm Kokoro-82M in the background so the first custom affirmation speaks fast!
  void getKokoroTts().catch((err) => {
    console.error('[kokoro-local] Pre-warm error:', err?.message || err);
  });
});
