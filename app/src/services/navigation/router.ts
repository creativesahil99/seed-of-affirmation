import type { AppView } from '../../domain/types';

const VIEW_TO_HASH: Record<AppView, string> = {
  welcome: '#/welcome',
  garden: '#/garden',
  intention: '#/intention',
  ritual: '#/ritual',
  bloom: '#/bloom',
  planting: '#/planting',
  celebrate: '#/celebrate',
  growth: '#/growth',
  profile: '#/profile',
  expand: '#/expand',
};

const HASH_TO_VIEW: Record<string, AppView> = {
  '#/welcome': 'welcome',
  '#/garden': 'garden',
  '#/intention': 'intention',
  '#/ritual': 'ritual',
  '#/bloom': 'bloom',
  '#/planting': 'planting',
  '#/celebrate': 'celebrate',
  '#/growth': 'growth',
  '#/profile': 'profile',
  '#/expand': 'expand',
};

export function parseViewFromLocation(): AppView | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash.split('?')[0];
  return HASH_TO_VIEW[hash] ?? null;
}

export function syncLocationToView(view: AppView, replace = false): void {
  if (typeof window === 'undefined') return;
  const targetHash = VIEW_TO_HASH[view];
  if (window.location.hash === targetHash) return;
  try {
    if (replace) {
      window.history.replaceState({ view }, '', targetHash);
    } else {
      window.history.pushState({ view }, '', targetHash);
    }
  } catch {
    // Some restricted environments disallow history mutations
  }
}
