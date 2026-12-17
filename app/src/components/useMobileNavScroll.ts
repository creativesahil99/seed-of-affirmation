import { useEffect, useRef, useState } from 'react';

export interface NavScrollState {
  navHidden: boolean;
  isScrolled: boolean;
}

export interface NavScrollInput {
  scrollY: number;
  lastScrollY: number;
  viewportHeight: number;
  scrollHeight: number;
  currentlyHidden: boolean;
}

/**
 * Pure scroll decision for the floating mobile bottom nav:
 * - Always visible near the top or bottom of the page
 * - Hides on intentional downward scroll (> 10px past 48px)
 * - Immediately reappears on upward scroll (> 6px)
 */
export function resolveMobileNavHidden({
  scrollY,
  lastScrollY,
  viewportHeight,
  scrollHeight,
  currentlyHidden,
}: NavScrollInput): boolean {
  if (scrollY <= 24) return false;
  if (scrollHeight > 0 && viewportHeight + scrollY >= scrollHeight - 36) return false;

  const delta = scrollY - lastScrollY;
  if (delta > 10 && scrollY > 48) return true;
  if (delta < -6) return false;
  return currentlyHidden;
}

/**
 * Tracks window scroll on mobile scrollable screens so the floating glass bottom nav
 * tucks away while scrolling down, returns on scroll-up or at page edges, and gently
 * settles back into view shortly after scrolling stops.
 */
export function useMobileNavScroll(enabled: boolean, resetKey: string): NavScrollState {
  const [navHidden, setNavHidden] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const lastYRef = useRef(0);
  const hiddenRef = useRef(false);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    hiddenRef.current = false;
    setNavHidden(false);
    setIsScrolled(false);
    lastYRef.current = typeof window !== 'undefined' ? window.scrollY : 0;
  }, [resetKey, enabled]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const clearSettle = () => {
      if (settleTimerRef.current !== null) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
    };

    const handleScroll = () => {
      const y = Math.max(0, window.scrollY);
      const nextScrolled = y > 14;
      setIsScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));

      const nextHidden = resolveMobileNavHidden({
        scrollY: y,
        lastScrollY: lastYRef.current,
        viewportHeight: window.innerHeight,
        scrollHeight: document.documentElement.scrollHeight,
        currentlyHidden: hiddenRef.current,
      });

      lastYRef.current = y;
      if (nextHidden !== hiddenRef.current) {
        hiddenRef.current = nextHidden;
        setNavHidden(nextHidden);
      }

      clearSettle();
      if (hiddenRef.current) {
        settleTimerRef.current = setTimeout(() => {
          hiddenRef.current = false;
          setNavHidden(false);
        }, 680);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      clearSettle();
      window.removeEventListener('scroll', handleScroll);
    };
  }, [enabled]);

  return { navHidden: enabled ? navHidden : false, isScrolled: enabled ? isScrolled : false };
}
