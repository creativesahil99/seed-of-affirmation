import { registerSW } from 'virtual:pwa-register';

export interface PwaUpdateState {
  updateAvailable: boolean;
  offlineReady: boolean;
}

type PwaListener = (state: PwaUpdateState) => void;

const listeners = new Set<PwaListener>();
let currentState: PwaUpdateState = {
  updateAvailable: false,
  offlineReady: false,
};
let applyUpdateFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let initialized = false;

function notify(): void {
  for (const listener of listeners) {
    listener(currentState);
  }
}

export interface PwaEnvironmentCheck {
  hasServiceWorker: boolean;
  isNativeCapacitor: boolean;
  isSecureOrigin: boolean;
}

/**
 * Pure guard ensuring web Service Workers are NEVER registered inside a Capacitor native shell
 * or insecure non-localhost origins.
 */
export function shouldRegisterWebServiceWorker(env: PwaEnvironmentCheck): boolean {
  return env.hasServiceWorker && !env.isNativeCapacitor && env.isSecureOrigin;
}

export function detectPwaEnvironment(): PwaEnvironmentCheck {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { hasServiceWorker: false, isNativeCapacitor: false, isSecureOrigin: false };
  }
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  const isNativeCapacitor = Boolean(cap?.isNativePlatform?.());
  const isSecureOrigin =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  return {
    hasServiceWorker: 'serviceWorker' in navigator,
    isNativeCapacitor,
    isSecureOrigin,
  };
}

export function initPwaRegistration(): void {
  if (initialized) return;
  initialized = true;

  if (!shouldRegisterWebServiceWorker(detectPwaEnvironment())) {
    return;
  }

  applyUpdateFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      currentState = { ...currentState, updateAvailable: true };
      notify();
    },
    onOfflineReady() {
      currentState = { ...currentState, offlineReady: true };
      notify();
    },
    onRegisterError() {
      // Never block app usability if SW registration fails
    },
  });
}

export function subscribePwaState(listener: PwaListener): () => void {
  listeners.add(listener);
  listener(currentState);
  return () => {
    listeners.delete(listener);
  };
}

export async function applyPwaUpdate(): Promise<void> {
  if (applyUpdateFn) {
    await applyUpdateFn(true);
  }
}

export function dismissPwaUpdate(): void {
  currentState = { ...currentState, updateAvailable: false };
  notify();
}
