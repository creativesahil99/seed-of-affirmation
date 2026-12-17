import { openDB, type IDBPDatabase } from 'idb';
import { isNativePlatform } from '../native/platform';

const DB_NAME = 'seed-custom-voice-cache-v1';
const STORE_NAME = 'clips';
const DB_VERSION = 1;
const VOICE_ID = 'af_heart';
const CLOUD_TTS_ORIGIN = 'https://seedofaffirmation.netlify.app';
const CLOUD_TTS_ENDPOINT = `${CLOUD_TTS_ORIGIN}/api/tts`;
const DIRECT_KOKORO_FALLBACK_URL =
  'https://seed-of-affirmation-voice.onrender.com/v1/audio/speech';

function getProbeCandidates(): string[] {
  if (isNativePlatform()) {
    return [CLOUD_TTS_ENDPOINT];
  }
  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const isLocalDev = host === 'localhost' || host === '127.0.0.1';
  // On local Vite dev (`5173`) or preview (`4173`), try relative `/api/tts` (for `preview:tts`),
  // then fall through to the live cloud `/api/tts` so custom affirmations ALWAYS use Kokoro `af_heart`.
  return isLocalDev ? ['/api/tts', CLOUD_TTS_ENDPOINT] : ['/api/tts', CLOUD_TTS_ENDPOINT];
}

interface CachedClipRecord {
  key: string;
  blob: Blob;
  contentType: string;
  voice: string;
  createdAtIso: string;
}

const memoryUrls = new Map<string, string>();
const inFlightRequests = new Map<string, Promise<string | null>>();

type TtsEndpointState = 'unknown' | 'available' | 'unavailable';
let ttsEndpointState: TtsEndpointState = 'unknown';
let resolvedProxyUrl: string = CLOUD_TTS_ENDPOINT;
let directTtsUrl: string | null = DIRECT_KOKORO_FALLBACK_URL;
let capabilityProbePromise: Promise<boolean> | null = null;
let lastWakePingAt = 0;

/**
 * Quietly wakes the direct Kokoro host (`/health`) while the user opens the Custom Affirmations
 * modal and types, shaving cold-start latency before they tap Preview.
 */
export function wakeDirectTtsServer(): void {
  if (import.meta.env.MODE === 'test' || typeof fetch === 'undefined') return;
  const wakeTarget = directTtsUrl || DIRECT_KOKORO_FALLBACK_URL;
  const now = Date.now();
  if (now - lastWakePingAt < 60_000) return;
  lastWakePingAt = now;
  try {
    const healthUrl = new URL('/health', wakeTarget).toString();
    void fetch(healthUrl, { method: 'GET', mode: 'cors', cache: 'no-store' }).catch(() => {});
  } catch {
    // Ignore malformed URL
  }
}

/**
 * Synchronous check used inside tap gesture handlers (critical for iOS Safari):
 * Returns `true` whenever a studio Kokoro `af_heart` endpoint is available (including direct cloud).
 */
export function isCustomTtsApiAvailableSync(): boolean {
  if (import.meta.env.MODE === 'test') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  return true;
}

/**
 * Lightweight background capability probe (`GET /api/tts`) run on startup and modal open.
 * Checks relative `/api/tts` first, then falls through to the live cloud `/api/tts` and direct
 * Kokoro host so every device/origin (localhost, PWA, iOS, Android) gets the exact same studio voice.
 */
export async function probeCustomTtsCapability(): Promise<boolean> {
  if (import.meta.env.MODE === 'test' || typeof fetch === 'undefined') {
    ttsEndpointState = 'unavailable';
    return false;
  }
  if (ttsEndpointState === 'available') {
    wakeDirectTtsServer();
    return true;
  }
  if (capabilityProbePromise) return capabilityProbePromise;

  capabilityProbePromise = (async () => {
    const candidates = getProbeCandidates();
    for (const candidate of candidates) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
      try {
        const res = await fetch(candidate, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller?.signal,
        });
        if (!res.ok) continue;
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) continue;
        const data = (await res.json()) as { configured?: unknown; directUrl?: unknown };
        if (data?.configured === true) {
          ttsEndpointState = 'available';
          resolvedProxyUrl = candidate;
          directTtsUrl =
            typeof data.directUrl === 'string' && data.directUrl.startsWith('https://')
              ? data.directUrl
              : candidate === '/api/tts'
                ? null
                : DIRECT_KOKORO_FALLBACK_URL;
          wakeDirectTtsServer();
          return true;
        }
      } catch {
        // Try next candidate
      } finally {
        if (timer) clearTimeout(timer);
      }
    }

    // Even if the Netlify probe was transiently unreachable, keep the direct Kokoro host ready
    // so the user's tap can still synthesize directly in the exact same `af_heart` studio voice.
    directTtsUrl = DIRECT_KOKORO_FALLBACK_URL;
    wakeDirectTtsServer();
    capabilityProbePromise = null;
    return true;
  })().finally(() => {
    capabilityProbePromise = null;
  });

  return capabilityProbePromise;
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb(): Promise<IDBPDatabase> | null {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') return null;
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      },
    }).catch(() => {
      dbPromise = null;
      throw new Error('IndexedDB unavailable');
    });
  }
  return dbPromise;
}

export function normalizeCustomVoiceKey(text: string): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  return `${VOICE_ID}::${cleaned.toLowerCase()}`;
}

function registerMemoryUrl(key: string, blob: Blob): string | null {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return null;
  const existing = memoryUrls.get(key);
  if (existing) return existing;
  const url = URL.createObjectURL(blob);
  memoryUrls.set(key, url);
  return url;
}

/**
 * Synchronous lookup for an already-hydrated custom Kokoro `af_heart` clip URL,
 * allowing zero-latency playback directly inside iOS Safari tap gestures & Auto-Flow rounds.
 */
export function getCachedCustomVoiceUrlSync(text: string): string | null {
  const key = normalizeCustomVoiceKey(text);
  return memoryUrls.get(key) ?? null;
}

/**
 * Checks IndexedDB first (100% offline), then calls `/api/tts` (Kokoro-82M `af_heart`)
 * once to synthesize and permanently cache the clip locally on this device.
 * Returns null gracefully when offline or when `/api/tts` is unconfigured.
 */
export async function ensureCustomVoiceAudioUrl(text: string): Promise<string | null> {
  if (import.meta.env.MODE === 'test') return null;
  const cleanText = text.replace(/\s+/g, ' ').trim().slice(0, 140);
  if (cleanText.length < 3) return null;

  const key = normalizeCustomVoiceKey(cleanText);
  const inMem = memoryUrls.get(key);
  if (inMem) return inMem;

  const pending = inFlightRequests.get(key);
  if (pending) return pending;

  const task = (async (): Promise<string | null> => {
    // 1. Check permanent IndexedDB cache first (works 100% offline)
    try {
      const db = await getDb();
      if (db) {
        const record = (await db.get(STORE_NAME, key)) as CachedClipRecord | undefined;
        if (record?.blob) {
          const url = registerMemoryUrl(key, record.blob);
          if (url) return url;
        }
      }
    } catch {
      // Proceed to network synthesis if IndexedDB is blocked (e.g. private browsing restrictions)
    }

    // 2. Request exact Kokoro-82M `af_heart` synthesis from the ordered resilient endpoint list
    //    (local `preview:tts` if active -> direct Render Kokoro host -> Netlify `/api/tts` proxy).
    if (typeof fetch === 'undefined') return null;
    if (ttsEndpointState === 'unknown') {
      await probeCustomTtsCapability();
    }

    const targets = Array.from(
      new Set(
        [
          directTtsUrl,
          resolvedProxyUrl,
          DIRECT_KOKORO_FALLBACK_URL,
          CLOUD_TTS_ENDPOINT,
        ].filter((u): u is string => Boolean(u))
      )
    );

    for (const targetUrl of targets) {
      const isDirect = targetUrl.includes('onrender.com') || targetUrl.includes('/v1/audio/speech');
      const timeoutMs = isDirect ? 120_000 : 25_000;
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
      try {
        const res = await fetch(targetUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: 'kokoro',
            input: cleanText,
            text: cleanText,
            voice: VOICE_ID,
            speed: 0.88,
            response_format: 'mp3',
          }),
          signal: controller?.signal,
        });
        if (!res.ok) continue;
        const contentType = res.headers.get('content-type') || 'audio/mpeg';
        if (!contentType.startsWith('audio/')) continue;
        const blob = await res.blob();
        if (!blob || blob.size < 256) continue;

        ttsEndpointState = 'available';

        // Persist permanently to IndexedDB so future plays & rounds 2..5 work offline in 0ms
        try {
          const db = await getDb();
          if (db) {
            const record: CachedClipRecord = {
              key,
              blob,
              contentType,
              voice: VOICE_ID,
              createdAtIso: new Date().toISOString(),
            };
            await db.put(STORE_NAME, record);
          }
        } catch {
          // Non-fatal: still keep in memory for this session
        }

        return registerMemoryUrl(key, blob);
      } catch {
        // Try next resilient studio endpoint
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return null;
  })();

  inFlightRequests.set(key, task);
  try {
    return await task;
  } finally {
    inFlightRequests.delete(key);
  }
}

/**
 * Pre-hydrates all saved custom affirmation clips from IndexedDB into memory on startup
 * so they play with zero latency inside tap gestures and iOS Safari Auto-Flow.
 */
export async function prewarmSavedCustomVoices(texts: readonly string[]): Promise<void> {
  if (import.meta.env.MODE === 'test' || texts.length === 0) return;
  try {
    const db = await getDb();
    if (!db) return;
    for (const text of texts) {
      const key = normalizeCustomVoiceKey(text);
      if (memoryUrls.has(key)) continue;
      const record = (await db.get(STORE_NAME, key)) as CachedClipRecord | undefined;
      if (record?.blob) {
        registerMemoryUrl(key, record.blob);
      }
    }
  } catch {
    // Ignore storage access errors
  }
}
