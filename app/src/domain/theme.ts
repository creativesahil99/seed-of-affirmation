import type { ThemePreference } from './types';

export type EffectiveTheme = 'light' | 'dark';

export const LIGHT_THEME_COLOR = '#f7f8f2';
export const DARK_THEME_COLOR = '#0f1713';

export function resolveEffectiveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean
): EffectiveTheme {
  if (preference === 'dark') return 'dark';
  if (preference === 'light') return 'light';
  return systemPrefersDark ? 'dark' : 'light';
}

export function readSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyThemeToDocument(preference: ThemePreference): EffectiveTheme {
  const effective = resolveEffectiveTheme(preference, readSystemPrefersDark());
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = effective;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) {
      meta.content = effective === 'dark' ? DARK_THEME_COLOR : LIGHT_THEME_COLOR;
    }
  }
  return effective;
}
