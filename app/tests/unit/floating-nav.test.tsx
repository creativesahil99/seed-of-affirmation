import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveMobileNavHidden, useMobileNavScroll } from '../../src/components/useMobileNavScroll';

function ScrollHarness({ enabled, resetKey = 'garden' }: { enabled: boolean; resetKey?: string }) {
  const { navHidden, isScrolled } = useMobileNavScroll(enabled, resetKey);
  return (
    <div
      data-testid="nav-state"
      data-hidden={String(navHidden)}
      data-scrolled={String(isScrolled)}
    />
  );
}

describe('Floating glass mobile bottom nav scroll behaviour', () => {
  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(window, 'scrollY', { value: 0, writable: true, configurable: true });
  });

  it('hides on intentional scroll down, returns on scroll up, and stays visible at top & bottom', () => {
    expect(
      resolveMobileNavHidden({
        scrollY: 120,
        lastScrollY: 80,
        viewportHeight: 800,
        scrollHeight: 2000,
        currentlyHidden: false,
      })
    ).toBe(true);

    expect(
      resolveMobileNavHidden({
        scrollY: 100,
        lastScrollY: 120,
        viewportHeight: 800,
        scrollHeight: 2000,
        currentlyHidden: true,
      })
    ).toBe(false);

    expect(
      resolveMobileNavHidden({
        scrollY: 10,
        lastScrollY: 50,
        viewportHeight: 800,
        scrollHeight: 2000,
        currentlyHidden: true,
      })
    ).toBe(false);

    expect(
      resolveMobileNavHidden({
        scrollY: 1180,
        lastScrollY: 1100,
        viewportHeight: 800,
        scrollHeight: 2000,
        currentlyHidden: true,
      })
    ).toBe(false);
  });

  it('hides on downward scroll, settles back into view when scrolling stops, and stays visible on disabled views', () => {
    vi.useFakeTimers();
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      value: 2000,
      configurable: true,
    });

    const { rerender } = render(<ScrollHarness enabled={true} resetKey="garden" />);
    const el = screen.getByTestId('nav-state');
    expect(el.dataset.hidden).toBe('false');

    act(() => {
      Object.defineProperty(window, 'scrollY', { value: 140, writable: true, configurable: true });
      window.dispatchEvent(new Event('scroll'));
    });
    expect(el.dataset.hidden).toBe('true');
    expect(el.dataset.scrolled).toBe('true');

    // Settles back into view once the user stops scrolling
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(el.dataset.hidden).toBe('false');

    // Disabled (zero-scroll Ritual) never hides
    rerender(<ScrollHarness enabled={false} resetKey="ritual" />);
    act(() => {
      Object.defineProperty(window, 'scrollY', { value: 260, writable: true, configurable: true });
      window.dispatchEvent(new Event('scroll'));
    });
    expect(el.dataset.hidden).toBe('false');
  });
});
