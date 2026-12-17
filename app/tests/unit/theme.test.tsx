import { describe, expect, it } from 'vitest';
import {
  applyThemeToDocument,
  DARK_THEME_COLOR,
  LIGHT_THEME_COLOR,
  resolveEffectiveTheme,
} from '../../src/domain/theme';
import { useAppStore } from '../../src/store/useAppStore';

describe('Pass D3 — Light, Dark & Device Theme Preference', () => {
  it('resolves light, dark, and system preferences accurately', () => {
    expect(resolveEffectiveTheme('light', true)).toBe('light');
    expect(resolveEffectiveTheme('dark', false)).toBe('dark');
    expect(resolveEffectiveTheme('system', true)).toBe('dark');
    expect(resolveEffectiveTheme('system', false)).toBe('light');
  });

  it('applies data-theme and meta theme-color to the document', () => {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }

    expect(applyThemeToDocument('dark')).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(meta.content).toBe(DARK_THEME_COLOR);

    expect(applyThemeToDocument('light')).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(meta.content).toBe(LIGHT_THEME_COLOR);
  });

  it('persists theme choice and marks the one-time appearance prompt seen via store actions', () => {
    useAppStore.getState().setTheme('dark');
    expect(useAppStore.getState().data.theme).toBe('dark');
    expect(useAppStore.getState().data.themeChoiceSeen).toBe(true);

    useAppStore.getState().dismissThemeChoice('system');
    expect(useAppStore.getState().data.theme).toBe('system');
    expect(useAppStore.getState().data.themeChoiceSeen).toBe(true);
  });
});
