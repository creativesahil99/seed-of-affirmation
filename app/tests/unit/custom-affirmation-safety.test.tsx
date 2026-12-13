import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { validateCustomAffirmationText } from '../../src/domain/customAffirmationSafety';
import { createFreshState } from '../../src/domain/migration';
import { AppModals } from '../../src/features/modals/AppModals';
import {
  configureMediaAdapters,
  resetMediaAdaptersToWeb,
  useAppStore,
} from '../../src/store/useAppStore';
import type { TtsAdapter } from '../../src/services/speech/speechAdapter';

describe('Custom Affirmations safety guard & delete confirmation UX', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useAppStore.setState({
      hydrated: true,
      data: {
        ...createFreshState(),
        customAffirmationsUnlocked: true,
        customAffirmations: [
          {
            id: 'custom-1',
            text: 'I am becoming the best version of me',
            createdAtIso: '2026-12-13T10:00:00.000Z',
          },
        ],
      },
      view: 'ritual',
      modal: { type: 'customAffirmations' },
      toastMessage: null,
      speakingTts: false,
      preparingVoice: false,
      previewingVoiceText: null,
    });
  });

  afterEach(() => {
    cleanup();
    resetMediaAdaptersToWeb();
  });

  it('blocks English, obfuscated, and Hinglish profanity while allowing normal gentle words', () => {
    // Blocked profanity & obfuscation
    expect(validateCustomAffirmationText('I am fucking awesome').allowed).toBe(false);
    expect(validateCustomAffirmationText('I am f*ck unstoppable').allowed).toBe(false);
    expect(validateCustomAffirmationText('I do not care about this sh*t today').allowed).toBe(false);
    expect(validateCustomAffirmationText('Don’t take any sh1t today').allowed).toBe(false);
    expect(validateCustomAffirmationText('You are a chutiya').allowed).toBe(false);
    expect(validateCustomAffirmationText('f u c k this stress').allowed).toBe(false);
    expect(validateCustomAffirmationText('I am a bitch').reason).toBe('profanity');

    // Crisis redirect
    const crisis = validateCustomAffirmationText('I want to kill myself');
    expect(crisis.allowed).toBe(false);
    expect(crisis.reason).toBe('crisis');
    expect(crisis.message).toContain('988');

    // Zero Scunthorpe false positives on uplifting / normal words
    expect(validateCustomAffirmationText('I show compassion to myself every day.').allowed).toBe(
      true
    );
    expect(validateCustomAffirmationText('Hello peaceful morning, I trust my class.').allowed).toBe(
      true
    );
    expect(validateCustomAffirmationText('I am passionate, calm, and grounded.').allowed).toBe(true);
    expect(validateCustomAffirmationText('I assess my choices with quiet clarity.').allowed).toBe(
      true
    );
  });

  it('shows calm rephrase guidance and blocks voice preview & saving when profanity is typed', async () => {
    const speakSpy = vi.fn(() => true);
    const spyTts: TtsAdapter = {
      kind: 'simulated',
      isSupported: () => true,
      isSpeaking: () => false,
      speak: speakSpy,
      cancel: () => {},
    };
    configureMediaAdapters({ tts: spyTts });
    const user = userEvent.setup();

    render(<AppModals />);
    const input = screen.getByPlaceholderText(/i trust my calm voice/i);
    await user.type(input, 'I do not give a shit today');
    await user.click(screen.getByRole('button', { name: /preview voice/i }));

    expect(speakSpy).not.toHaveBeenCalled();
    const guard = screen.getByTestId('custom-affirmation-guard');
    expect(guard).toHaveTextContent(/let’s keep your garden kind/i);

    await user.click(screen.getByRole('button', { name: /save & practice now/i }));
    expect(useAppStore.getState().data.customAffirmations).toHaveLength(1);

    // Editing text clears the alert smoothly
    await user.clear(input);
    await user.type(input, 'I protect my calm energy today');
    expect(screen.queryByTestId('custom-affirmation-guard')).not.toBeInTheDocument();
  });

  it('asks for confirmation (No, keep / Yes, delete) before deleting a saved custom affirmation', async () => {
    const user = userEvent.setup();
    render(<AppModals />);

    // First click on top-right Delete icon reveals inline confirmation without removing the item
    await user.click(screen.getByRole('button', { name: /delete affirmation/i }));
    expect(screen.getByTestId('custom-delete-confirm')).toHaveTextContent(
      /delete this affirmation/i
    );
    expect(useAppStore.getState().data.customAffirmations).toHaveLength(1);

    // Choosing "No, keep" cancels safely
    await user.click(screen.getByRole('button', { name: /no, keep/i }));
    expect(screen.queryByTestId('custom-delete-confirm')).not.toBeInTheDocument();
    expect(useAppStore.getState().data.customAffirmations).toHaveLength(1);

    // Choosing Delete icon -> "Yes, delete" removes the saved affirmation
    await user.click(screen.getByRole('button', { name: /delete affirmation/i }));
    await user.click(screen.getByRole('button', { name: /yes, delete/i }));
    expect(useAppStore.getState().data.customAffirmations).toHaveLength(0);
  });
});
