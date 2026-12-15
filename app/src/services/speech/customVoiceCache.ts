import { openDB, type IDBPDatabase } from 'idb';
import { isNativePlatform } from '../native/platform';

const DB_NAME = 'seed-custom-voice-cache-v1';
const STORE_NAME = 'clips';
const DB_VERSION = 1;
const VOICE_ID = 'af_heart';
const NATIVE_TTS_ORIGIN = 'https://seedofaffirmation.netlify.app';

function getTtsEndpoint(): string {
  return isNativePlatform() ? `${NATIVE_TTS_ORIGIN}/api/tts` : '/api/tts';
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
let directTtsUrl: string | null = null;
let capabilityProbePromise: Promise<boolean> | null = null;
let lastWakePingAt = 0;

/**
 * Quietly wakes the direct Kokoro host (`/health`) while the user opens the Custom Affirmations
 * modal and types, shaving cold-start latency before they tap Preview.
 */
export function wakeDirectTtsServer(): void {
  if (import.meta.env.MODE === 'test' || !directTtsUrl || typeof fetch === 'undefined') return;
  const now = Date.now();
  if (now - lastWakePingAt < 60_000) return;
  lastWakePingAt = now;
  try {
    const healthUrl = new URL('/health', directTtsUrl).toString();
    void fetch(healthUrl, { method: 'GET', mode: 'cors', cache: 'no-store' }).catch(() => {});
  } catch {
    // Ignore malformed URL
  }
}

/**
 * Synchronous check used inside tap gesture handlers (critical for iOS Safari):
 * Returns `false` if `/api/tts` is known to be unconfigured so the app falls back
 * synchronously inside the tap gesture instead of waiting on a 503 network round-trip.
 */
export function isCustomTtsApiAvailableSync(): boolean {
  if (import.meta.env.MODE === 'test') return false;
  return ttsEndpointState !== 'unavailable';
}

/**
 * Lightweight background capability probe (`GET /api/tts`) run on startup and modal open.
 * Determines ahead of time whether studio `af_heart` synthesis is configured on this host.
 */
export async function probeCustomTtsCapability(): Promise<boolean> {
  if (import.meta.env.MODE === 'test' || typeof fetch === 'undefined') {
    ttsEndpointState = 'unavailable';
    return false;
  }
  if (ttsEndpointState === 'available') return true;
  if (ttsEndpointState === 'unavailable') return false;
  if (capabilityProbePromise) return capabilityProbePromise;

  capabilityProbePromise = (async () => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 4000) : null;
    try {
      const res = await fetch(getTtsEndpoint(), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller?.signal,
      });
      if (!res.ok) {
        if (res.status === 404 || res.status === 405 || res.status === 503) {
          ttsEndpointState = 'unavailable';
        }
        return false;
      }
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        // SPA fallback returned index.html -> no `/api/tts` backend present
        ttsEndpointState = 'unavailable';
        return false;
      }
      const data = (await res.json()) as { configured?: unknown; directUrl?: unknown };
      const available = data?.configured === true;
      ttsEndpointState = available ? 'available' : 'unavailable';
      directTtsUrl =
        available && typeof data?.directUrl === 'string' && data.directUrl.startsWith('https://')
          ? data.directUrl
          : null;
      if (directTtsUrl) {
        wakeDirectTtsServer();
      }
      return available;
    } catch {
      return false;
    } finally {
      if (timer) clearTimeout(timer);
      capabilityProbePromise = null;
    }
  })();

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

    // 2. Request exact Kokoro-82M `af_heart` synthesis from direct Kokoro host (avoids 10s serverless timeout)
    //    or `/api/tts` proxy (DeepInfra / local preview bridge).
    if (typeof fetch === 'undefined' || ttsEndpointState === 'unavailable') return null;
    if (ttsEndpointState === 'unknown') {
      const ok = await probeCustomTtsCapability();
      if (!ok) return null;
    }
    const targetUrl = directTtsUrl || getTtsEndpoint();
    const timeoutMs = directTtsUrl ? 120_000 : 25_000;
    try {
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
        if (!res.ok) {
          if (!directTtsUrl && (res.status === 404 || res.status === 405 || res.status === 503)) {
            ttsEndpointState = 'unavailable';
          }
          return null;
        }
        const contentType = res.headers.get('content-type') || 'audio/mpeg';
        if (!contentType.startsWith('audio/')) {
          if (!directTtsUrl) ttsEndpointState = 'unavailable';
          return null;
        }
        ttsEndpointState = 'available';
        const blob = await res.blob();
        if (!blob || blob.size < 256) return null;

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
      } finally {
        if (timer) clearTimeout(timer);
      }
    } catch {
      return null;
    }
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
