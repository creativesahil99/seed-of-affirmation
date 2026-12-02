import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../src/App';
import { createFreshState } from '../../src/domain/migration';
import { useAppStore } from '../../src/store/useAppStore';

describe('App UI integration journey', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '';
    useAppStore.setState({
      hydrated: false,
      data: createFreshState('UTC'),
      view: 'welcome',
      modal: null,
      toastMessage: null,
      speechStatus: '',
      listening: false,
      monthShift: 0,
      waterAnimation: false,
      pendingPractice: false,
      pageHidden: false,
      lastReminderDay: '',
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('completes guest first plant ritual, pauses/resumes, and inspects tappable garden plant', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Welcome screen
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /good things/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /plant my first seed/i }));
    expect(screen.getByRole('heading', { name: /what would you like to nurture/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Gratitude' }));
    await user.click(screen.getByRole('button', { name: /receive my seed/i }));
    expect(screen.getByText(/affirmation 1 of 5/i)).toBeInTheDocument();

    // Count 5 repetitions -> advances to Affirmation 2 of 5
    const countBtn = screen.getByRole('button', { name: /count repetition/i });
    for (let i = 0; i < 5; i += 1) {
      await user.click(countBtn);
    }
    expect(screen.getByText(/affirmation 2 of 5/i)).toBeInTheDocument();

    // Pause & save -> Garden shows Continue my ritual
    await user.click(screen.getByRole('button', { name: /pause & save/i }));
    expect(screen.getByRole('button', { name: /continue my ritual/i })).toBeInTheDocument();

    // Resume and complete remaining 20 repetitions
    await user.click(screen.getByRole('button', { name: /continue my ritual/i }));
    for (let i = 0; i < 20; i += 1) {
      await user.click(screen.getByRole('button', { name: /count repetition/i }));
    }

    // Bloom -> Plant -> Finish -> Celebrate -> Garden
    expect(screen.getByRole('heading', { name: /look what you’ve grown/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /plant in my garden/i }));
    await user.click(screen.getByRole('button', { name: /continue to my garden/i }));
    expect(screen.getByRole('heading', { name: /you did it!/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /continue to garden/i }));
    expect(screen.getByText('1 / 30 plants')).toBeInTheDocument();

    // Tap the earned plant directly inside the living garden SVG
    const plantHit = screen.getByRole('button', { name: /plant 1, grown on/i });
    await user.click(plantHit);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/gratitude · 25 repetitions completed/i)).toBeInTheDocument();

    // Escape closes the modal
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Separate My growth screen shows calendar + 30-slot plant collection
    await user.click(screen.getAllByRole('button', { name: /my growth/i })[0]);
    expect(screen.getByText(/plant collection/i)).toBeInTheDocument();
    expect(screen.getByText(/garden 1 · 1\/30/i)).toBeInTheDocument();
  });
});
