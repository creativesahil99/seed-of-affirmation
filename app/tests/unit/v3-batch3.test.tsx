import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { BrandPreloader } from '../../src/components/BrandPreloader';
import { RadialConfettiOverlay } from '../../src/components/RadialConfettiOverlay';
import { createFreshState } from '../../src/domain/migration';
import { CelebrateScreen } from '../../src/features/ritual/CelebrateScreen';
import { buildCalmReminderNotificationPayload } from '../../src/services/native/nativeNotificationsAdapter';
import { useAppStore } from '../../src/store/useAppStore';

describe('V3 Batch 3 — Calm Lock-Screen reminders, unclipped radial confetti & Shareable Bloom Card', () => {
  afterEach(() => {
    cleanup();
  });

  it('builds calm, guilt-free Lock Screen reminder copy with zero urgency countdowns or clinical claims', () => {
    const withName = buildCalmReminderNotificationPayload({
      displayName: 'Sahil',
      intention: 'Inner peace',
      quote: 'I allow myself a quiet moment.',
    });
    expect(withName.title).toBe('Your quiet minute, Sahil');
    expect(withName.body).toBe('“I allow myself a quiet moment.”');
    expect(withName.title + withName.body).not.toMatch(/offer|off|ends|missed|streak lost|cure/i);

    const guest = buildCalmReminderNotificationPayload({
      intention: 'Gratitude',
      quote: 'I appreciate the little things.',
    });
    expect(guest.title).toBe('Seed of Affirmation · Gratitude');
    expect(guest.body).toBe('“I appreciate the little things.”');
  });

  it('renders full-viewport unclipped confetti overlay when motion is enabled and omits it when reduced motion is active', () => {
    const { rerender } = render(<RadialConfettiOverlay enabled />);
    const canvas = screen.getByTestId('radial-confetti-overlay');
    expect(canvas).toHaveClass('confetti-overlay');

    rerender(<RadialConfettiOverlay enabled={false} />);
    expect(screen.queryByTestId('radial-confetti-overlay')).not.toBeInTheDocument();
  });

  it('renders CelebrateScreen with Share bloom card action, confetti overlay, and respects motion=false', () => {
    const fresh = createFreshState('UTC');
    useAppStore.setState({
      hydrated: true,
      data: {
        ...fresh,
        displayName: 'Sahil',
        motion: true,
        plants: [{ id: 'p-1', date: '2026-12-09', species: 0, intention: 'Inner peace' }],
        sessions: {
          '2026-12-09': {
            intention: 'Inner peace',
            plant: 'p-1',
            reps: 5,
            quote: 'I allow myself a quiet moment.',
          },
        },
      },
      view: 'celebrate',
    });

    render(<CelebrateScreen />);
    expect(screen.getByTestId('radial-confetti-overlay')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /share bloom card/i })).toBeInTheDocument();
    expect(screen.getByText(/beautiful care, sahil/i)).toBeInTheDocument();

    cleanup();
    useAppStore.setState((s) => ({ data: { ...s.data, motion: false } }));
    render(<CelebrateScreen />);
    expect(screen.queryByTestId('radial-confetti-overlay')).not.toBeInTheDocument();
  });

  it('renders Motion Flower BrandPreloader with accessible progress bar during launch and skips cleanly on reduced motion', () => {
    const { rerender } = render(
      <BrandPreloader ready={false} motionEnabled forceVisible />
    );
    expect(screen.getByTestId('brand-preloader')).toBeInTheDocument();
    expect(screen.getByText(/seed of affirmation/i)).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: /loading seed of affirmation/i })).toBeInTheDocument();

    rerender(<BrandPreloader ready motionEnabled={false} />);
    expect(screen.queryByTestId('brand-preloader')).not.toBeInTheDocument();
  });
});
