import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { Modal } from '../../components/Modal';
import { AFFIRMATION_SETS, getAffirmationOrigin } from '../../domain/affirmations';
import {
  validateCustomAffirmationText,
  type AffirmationSafetyResult,
} from '../../domain/customAffirmationSafety';
import { getEffectiveDateKey } from '../../domain/calendar';
import { isTodayComplete, pickDailyAffirmation } from '../../domain/ritual';
import { TRANSITIONS } from '../../motion/tokens';
import { buildCalmReminderNotificationPayload } from '../../services/native/nativeNotificationsAdapter';
import {
  ensureCustomVoiceAudioUrl,
  probeCustomTtsCapability,
  wakeDirectTtsServer,
} from '../../services/speech/customVoiceCache';
import { useAppStore } from '../../store/useAppStore';

const IS_TEST_ENV = import.meta.env.MODE === 'test';

function AccountModalContent() {
  const data = useAppStore((s) => s.data);
  const cloudConfigured = useAppStore((s) => s.cloudConfigured);
  const saveLocalProfile = useAppStore((s) => s.saveLocalProfile);
  const linkEmailAccount = useAppStore((s) => s.linkEmailAccount);
  const signInEmailAccount = useAppStore((s) => s.signInEmailAccount);
  const linkOrSignInGoogle = useAppStore((s) => s.linkOrSignInGoogle);
  const linkOrSignInApple = useAppStore((s) => s.linkOrSignInApple);
  const closeModal = useAppStore((s) => s.closeModal);
  const beginRitual = useAppStore((s) => s.beginRitual);

  const [name, setName] = useState(data.profile?.name ?? '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'create' | 'signin'>('create');
  const [busy, setBusy] = useState(false);

  const todayKey = getEffectiveDateKey(import.meta.env.DEV ? data.offset : 0, 0);
  const canGuestPractice = data.plants.length > 0 && !isTodayComplete(data, todayKey);

  if (!cloudConfigured) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveLocalProfile(name);
        }}
      >
        <div className="eyebrow">Keep what you’ve grown</div>
        <h2 className="mt">A garden of your own.</h2>
        <p>
          Create a local profile to keep growing additional plants on this device. Connect your
          Firebase project in <code>.env.local</code> when ready for cloud sync.
        </p>
        <label className="field">
          Your first name
          <input
            maxLength={40}
            placeholder="Your name"
            autoComplete="given-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="stack">
          <Button type="submit" variant="blue" fullWidth>
            Save local profile
          </Button>
          <Button variant="text" fullWidth onClick={closeModal}>
            Maybe later
          </Button>
          {canGuestPractice ? (
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                closeModal();
                beginRitual(true);
              }}
            >
              Practice without collecting
            </Button>
          ) : null}
        </div>
      </form>
    );
  }

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          if (mode === 'create') {
            await linkEmailAccount(name, email, password);
          } else {
            await signInEmailAccount(email, password);
          }
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="eyebrow">Keep what you’ve grown</div>
      <h2 className="mt">
        {mode === 'create' ? 'Save your garden.' : 'Welcome back.'}
      </h2>
      <p>
        {mode === 'create'
          ? 'Link an account to keep your first plant and collect more across devices.'
          : 'Sign in to restore your garden. Any guest plants from today will be preserved.'}
      </p>

      {mode === 'create' ? (
        <label className="field">
          Your first name
          <input
            maxLength={40}
            placeholder="Your name"
            autoComplete="given-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
      ) : null}

      <label className="field">
        Email
        <input
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>

      <label className="field">
        Password
        <input
          type="password"
          placeholder="At least 6 characters"
          autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>

      <div className="stack">
        <Button type="submit" variant="blue" fullWidth disabled={busy}>
          {mode === 'create' ? 'Create account & save garden' : 'Sign in'}
        </Button>
        <Button
          variant="outline"
          fullWidth
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await linkOrSignInGoogle();
            } finally {
              setBusy(false);
            }
          }}
        >
          Continue with Google
        </Button>
        <Button
          variant="outline"
          fullWidth
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await linkOrSignInApple();
            } finally {
              setBusy(false);
            }
          }}
        >
          Continue with Apple
        </Button>
        <Button
          variant="text"
          fullWidth
          onClick={() => setMode(mode === 'create' ? 'signin' : 'create')}
        >
          {mode === 'create' ? 'Already have an account? Sign in' : 'New here? Create an account'}
        </Button>
        {canGuestPractice ? (
          <Button
            variant="secondary"
            fullWidth
            onClick={() => {
              closeModal();
              beginRitual(true);
            }}
          >
            Practice without collecting
          </Button>
        ) : null}
      </div>
    </form>
  );
}

function ReminderModalContent() {
  const data = useAppStore((s) => s.data);
  const saveReminder = useAppStore((s) => s.saveReminder);
  const closeModal = useAppStore((s) => s.closeModal);

  const [time, setTime] = useState(data.reminder || '08:30');
  const todayKey = getEffectiveDateKey(import.meta.env.DEV ? data.offset : 0, 0);
  const previewQuote = pickDailyAffirmation(data.intention, todayKey, 0, data.tone);
  const previewPayload = buildCalmReminderNotificationPayload({
    displayName: data.displayName || data.profile?.name,
    intention: data.intention,
    quote: previewQuote,
  });

  const [rawH, rawM] = time.split(':');
  const hNum = Number(rawH);
  const displayClock = Number.isNaN(hNum) ? '8:30' : `${hNum % 12 || 12}:${rawM ?? '30'}`;

  return (
    <>
      <div className="eyebrow">Your daily moment</div>
      <h2 className="mt">When would you like to grow?</h2>
      <p className="small">
        Calm Lock Screen preview — native reminders schedule on Android &amp; iOS; browser reminders
        appear while the app is open.
      </p>
      <div className="lockscreen-preview mb" aria-label="Lock screen reminder preview">
        <div className="lockscreen-clock">{displayClock}</div>
        <div className="lockscreen-card">
          <div className="between">
            <span className="lockscreen-app">
              <Icon name="garden" /> Seed of Affirmation
            </span>
            <span className="small">now</span>
          </div>
          <div className="lockscreen-title">{previewPayload.title}</div>
          <div className="lockscreen-body">{previewPayload.body}</div>
        </div>
      </div>
      <div className="actions">
        <Button variant="secondary" onClick={() => setTime('08:30')}>
          <Icon name="sun" /> Morning
        </Button>
        <Button variant="secondary" onClick={() => setTime('21:00')}>
          <Icon name="moon" /> Bedtime
        </Button>
      </div>
      <label className="field">
        Preferred time
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      </label>
      <div className="stack">
        <Button
          fullWidth
          onClick={() => {
            saveReminder(time);
            closeModal();
          }}
        >
          Save reminder
        </Button>
        <Button variant="text" fullWidth onClick={closeModal}>
          Not now
        </Button>
      </div>
    </>
  );
}

function DayDetailModalContent({ dateKey }: { dateKey: string }) {
  const session = useAppStore((s) => s.data.sessions[dateKey]);
  const origin = session?.quote ? getAffirmationOrigin(session.quote) : null;

  return (
    <>
      <div className="eyebrow">{dateKey}</div>
      <h2 className="mt">{session ? 'A day of care' : 'A little space to grow'}</h2>
      <p>
        {session
          ? `${session.intention} · ${session.reps} repetitions completed${
              session.plant ? ' · One plant collected' : ''
            }.`
          : 'No completed ritual on this date.'}
      </p>
      {session ? (
        <div className="stack">
          {session.quote ? (
            <>
              <p style={{ margin: 0, fontWeight: 650, color: 'var(--ink)' }}>“{session.quote}”</p>
              {origin ? (
                <p className="small" style={{ margin: 0 }}>
                  Rooted in {origin.toLowerCase()}.
                </p>
              ) : null}
            </>
          ) : (
            AFFIRMATION_SETS[session.intention].map((quote) => (
              <p key={quote} style={{ margin: 0 }}>
                “{quote}”
              </p>
            ))
          )}
        </div>
      ) : null}
    </>
  );
}

function AutoPrepModalContent() {
  const startAutoFlow = useAppStore((s) => s.startAutoFlow);

  return (
    <>
      <div className="eyebrow">1 quiet minute</div>
      <h2 className="mt">Before your first Auto-Flow</h2>
      <div className="auto-prep-list">
        <div className="auto-prep-item">
          <span className="auto-prep-icon" aria-hidden="true">
            <Icon name="headphones" />
          </span>
          <div>
            <strong>Wear headphones</strong>
            <span className="small">
              For calm Kokoro AI voice, ambient BGM &amp; soft crystal chimes.
            </span>
          </div>
        </div>
        <div className="auto-prep-item">
          <span className="auto-prep-icon" aria-hidden="true">
            <Icon name="moon" />
          </span>
          <div>
            <strong>Silence notifications</strong>
            <span className="small">
              Turn on Do Not Disturb so your five repetitions stay peaceful.
            </span>
          </div>
        </div>
      </div>
      <div className="stack mt">
        <Button variant="blue" fullWidth onClick={startAutoFlow}>
          <Icon name="play" /> Begin Auto-Flow
        </Button>
        <p className="small center" style={{ margin: 0 }}>
          Shown once · Future sessions start immediately
        </p>
      </div>
    </>
  );
}

function DndPrepModalContent() {
  const skipDndTip = useAppStore((s) => s.data.skipDndTip);
  const setSkipDndTip = useAppStore((s) => s.setSkipDndTip);
  const startGuidedSession = useAppStore((s) => s.startGuidedSession);
  const closeModal = useAppStore((s) => s.closeModal);

  return (
    <>
      <div className="eyebrow">A cozy 1-minute tip</div>
      <h2 className="mt">Ready to tune out the world?</h2>
      <p className="mt">
        For the smoothest hands-free experience, <strong>pop in your headphones</strong> and flip
        your phone to <strong>Do Not Disturb</strong> so pings and calls don’t interrupt your calm.
      </p>
      <p className="small">
        The voice coach will gently invite you to close your eyes, take a deep breath, and repeat
        after her five times. We’ll remind you to turn Do Not Disturb back off when your flower
        blooms!
      </p>
      <label
        className="small mt"
        style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}
      >
        <input
          type="checkbox"
          checked={skipDndTip}
          onChange={(e) => setSkipDndTip(e.target.checked)}
        />
        <span>Don’t show this tip next time</span>
      </label>
      <div className="stack mt">
        <Button variant="blue" fullWidth onClick={startGuidedSession}>
          I’m ready — start guided session
        </Button>
        <Button variant="text" fullWidth onClick={closeModal}>
          I’ll read &amp; tap silently instead
        </Button>
      </div>
    </>
  );
}

function CustomAffirmationsModalContent() {
  const data = useAppStore((s) => s.data);
  const speakingTts = useAppStore((s) => s.speakingTts);
  const preparingVoice = useAppStore((s) => s.preparingVoice);
  const previewingVoiceText = useAppStore((s) => s.previewingVoiceText);
  const getCustomAffirmationsProduct = useAppStore((s) => s.getCustomAffirmationsProduct);
  const unlockCustomAffirmations = useAppStore((s) => s.unlockCustomAffirmations);
  const restoreExpansionPurchases = useAppStore((s) => s.restoreExpansionPurchases);
  const addCustomAffirmation = useAppStore((s) => s.addCustomAffirmation);
  const deleteCustomAffirmation = useAppStore((s) => s.deleteCustomAffirmation);
  const previewVoiceText = useAppStore((s) => s.previewVoiceText);
  const stopTts = useAppStore((s) => s.stopTts);
  const selectCustomAffirmationForToday = useAppStore((s) => s.selectCustomAffirmationForToday);
  const closeModal = useAppStore((s) => s.closeModal);

  const [draftText, setDraftText] = useState('');
  const [busy, setBusy] = useState(false);
  const [guardAlert, setGuardAlert] = useState<AffirmationSafetyResult | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [prepElapsedSec, setPrepElapsedSec] = useState(0);

  useEffect(() => {
    void probeCustomTtsCapability().then((ok) => {
      if (ok) wakeDirectTtsServer();
    });
  }, []);

  // Speculatively pre-synthesize once the user pauses typing for 1.2s so tapping Preview/Save feels instant
  useEffect(() => {
    const clean = draftText.replace(/\s+/g, ' ').trim();
    if (clean.length < 5 || clean.length > 140) return;
    if (!validateCustomAffirmationText(clean).allowed) return;
    const timer = setTimeout(() => {
      void ensureCustomVoiceAudioUrl(clean);
    }, 1200);
    return () => clearTimeout(timer);
  }, [draftText]);

  useEffect(() => {
    if (!preparingVoice) {
      setPrepElapsedSec(0);
      return;
    }
    const id = setInterval(() => {
      setPrepElapsedSec((sec) => sec + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [preparingVoice]);

  const prepTitle =
    prepElapsedSec < 5
      ? 'Crafting your calm voice…'
      : prepElapsedSec < 16
        ? 'Shaping your studio audio…'
        : 'Almost ready…';
  const prepSubtext =
    prepElapsedSec < 5
      ? 'Generating your words in our studio voice — playback starts automatically.'
      : prepElapsedSec < 16
        ? 'Building your personal clip once — future replays start in 0s.'
        : 'Finishing up and saving permanently on this device for instant playback.';

  const trimmedDraft = draftText.trim();
  const isDraftTarget =
    previewingVoiceText !== null &&
    trimmedDraft.length > 0 &&
    previewingVoiceText.toLowerCase() === trimmedDraft.toLowerCase();
  const isDraftPreparing = preparingVoice && isDraftTarget;
  const isDraftPlaying = speakingTts && isDraftTarget;
  const showVoiceStatusCard = preparingVoice || (speakingTts && previewingVoiceText !== null);

  const product = getCustomAffirmationsProduct();

  if (!data.customAffirmationsUnlocked) {
    return (
      <>
        <div className="eyebrow">Your own words</div>
        <h2 className="mt">Custom Affirmations</h2>
        <p className="mt">
          Write your own personal affirmations, hear the same calm voice speak them aloud, save them
          to your private library, and practice them anytime in your 5-repetition ritual.
        </p>
        <div className="mt">
          <h1 style={{ margin: 0 }}>{product.displayPrice}</h1>
          <p className="small">One-time unlock · {product.channelLabel}</p>
        </div>
        <div className="stack mt">
          <Button
            variant="blue"
            fullWidth
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await unlockCustomAffirmations();
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Unlocking…' : 'Unlock Custom Affirmations · $2 sandbox'}
          </Button>
          <Button
            variant="outline"
            fullWidth
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await restoreExpansionPurchases();
              } finally {
                setBusy(false);
              }
            }}
          >
            Restore purchases
          </Button>
          <Button variant="text" fullWidth onClick={closeModal}>
            Not now
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="eyebrow">Your personal library</div>
      <h2 className="mt">Custom Affirmations</h2>
      <p className="small mt">
        Write an affirmation in your own words, preview how the calm voice speaks it, save it, or
        use it for today’s 5-repetition ritual.
      </p>
      <label className="field">
        Write your affirmation (5–140 characters)
        <input
          maxLength={140}
          placeholder="e.g. I trust my calm voice and quiet focus today."
          value={draftText}
          aria-invalid={guardAlert ? 'true' : undefined}
          onChange={(e) => {
            setDraftText(e.target.value);
            if (guardAlert) setGuardAlert(null);
          }}
        />
      </label>
      <div className="actions custom-affirmation-actions">
        <Button
          variant="outline"
          disabled={trimmedDraft.length < 5 && !isDraftPreparing && !isDraftPlaying}
          aria-busy={isDraftPreparing}
          onClick={() => {
            if (isDraftPreparing || isDraftPlaying) {
              stopTts();
              return;
            }
            const safety = validateCustomAffirmationText(trimmedDraft);
            if (!safety.allowed) {
              stopTts();
              setGuardAlert(safety);
              return;
            }
            setGuardAlert(null);
            previewVoiceText(trimmedDraft);
          }}
        >
          {isDraftPreparing ? (
            <>
              <span className="voice-prep-spinner" aria-hidden="true" /> Preparing…
            </>
          ) : isDraftPlaying ? (
            <>
              <Icon name="pause" /> Stop voice
            </>
          ) : (
            <>
              <Icon name="sound" /> Preview voice
            </>
          )}
        </Button>
        <Button
          variant="blue"
          disabled={trimmedDraft.length < 5}
          onClick={() => {
            const safety = validateCustomAffirmationText(trimmedDraft);
            if (!safety.allowed) {
              stopTts();
              setGuardAlert(safety);
              return;
            }
            setGuardAlert(null);
            if (addCustomAffirmation(trimmedDraft)) {
              setDraftText('');
              selectCustomAffirmationForToday(trimmedDraft);
            }
          }}
        >
          Save &amp; practice now
        </Button>
      </div>

      {guardAlert && !guardAlert.allowed ? (
        <div
          className="voice-guard-card"
          role="alert"
          data-testid="custom-affirmation-guard"
        >
          <div className="voice-guard-icon" aria-hidden="true">
            <Icon name="garden" />
          </div>
          <div className="voice-guard-copy">
            <strong>{guardAlert.title}</strong>
            <p className="small">{guardAlert.message}</p>
          </div>
        </div>
      ) : null}

      {IS_TEST_ENV ? (
        showVoiceStatusCard ? (
          <div
            className={`voice-prep-card ${preparingVoice ? 'is-preparing' : 'is-playing'}`}
            role="status"
            aria-live="polite"
            data-testid="custom-voice-loader"
          >
            <div className="voice-prep-row">
              <div className="voice-prep-orb" aria-hidden="true">
                {preparingVoice ? (
                  <svg className="voice-prep-blossom" viewBox="0 0 32 32" fill="none">
                    <circle cx="16" cy="9" r="4.2" fill="#235B3C" opacity="0.92" />
                    <circle cx="22.6" cy="13.8" r="4.2" fill="#3B7D56" opacity="0.88" />
                    <circle cx="20.1" cy="21.6" r="4.2" fill="#235B3C" opacity="0.92" />
                    <circle cx="11.9" cy="21.6" r="4.2" fill="#3B7D56" opacity="0.88" />
                    <circle cx="9.4" cy="13.8" r="4.2" fill="#235B3C" opacity="0.92" />
                    <circle cx="16" cy="16" r="3.4" fill="#F2C94C" />
                  </svg>
                ) : (
                  <span className="ritual-wave">
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                )}
              </div>
              <div className="voice-prep-copy">
                <strong>
                  {preparingVoice ? prepTitle : 'Playing in calm studio voice'}
                </strong>
                <span className="small">
                  {preparingVoice
                    ? prepSubtext
                    : 'Saved on this device — replays start instantly.'}
                </span>
              </div>
              <button type="button" className="voice-prep-cancel" onClick={stopTts}>
                {preparingVoice ? 'Cancel' : 'Stop'}
              </button>
            </div>
            {preparingVoice ? (
              <div className="voice-prep-track" aria-hidden="true">
                <div className="voice-prep-bar" />
              </div>
            ) : null}
          </div>
        ) : null
      ) : (
        <AnimatePresence initial={false}>
          {showVoiceStatusCard ? (
            <motion.div
              key="custom-voice-loader"
              className={`voice-prep-card ${preparingVoice ? 'is-preparing' : 'is-playing'}`}
              role="status"
              aria-live="polite"
              data-testid="custom-voice-loader"
              initial={{ opacity: 0, y: -6, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.985 }}
              transition={TRANSITIONS.quoteSwap}
            >
              <div className="voice-prep-row">
                <div className="voice-prep-orb" aria-hidden="true">
                  {preparingVoice ? (
                    <svg className="voice-prep-blossom" viewBox="0 0 32 32" fill="none">
                      <circle cx="16" cy="9" r="4.2" fill="#235B3C" opacity="0.92" />
                      <circle cx="22.6" cy="13.8" r="4.2" fill="#3B7D56" opacity="0.88" />
                      <circle cx="20.1" cy="21.6" r="4.2" fill="#235B3C" opacity="0.92" />
                      <circle cx="11.9" cy="21.6" r="4.2" fill="#3B7D56" opacity="0.88" />
                      <circle cx="9.4" cy="13.8" r="4.2" fill="#235B3C" opacity="0.92" />
                      <circle cx="16" cy="16" r="3.4" fill="#F2C94C" />
                    </svg>
                  ) : (
                    <span className="ritual-wave">
                      <i />
                      <i />
                      <i />
                      <i />
                    </span>
                  )}
                </div>
                <div className="voice-prep-copy">
                  <strong>
                    {preparingVoice ? prepTitle : 'Playing in calm studio voice'}
                  </strong>
                  <span className="small">
                    {preparingVoice
                      ? prepSubtext
                      : 'Saved on this device — replays start instantly.'}
                  </span>
                </div>
                <button type="button" className="voice-prep-cancel" onClick={stopTts}>
                  {preparingVoice ? 'Cancel' : 'Stop'}
                </button>
              </div>
              {preparingVoice ? (
                <div className="voice-prep-track" aria-hidden="true">
                  <div className="voice-prep-bar" />
                </div>
              ) : null}
            </motion.div>
          ) : null}
        </AnimatePresence>
      )}

      <div className="stack mt" style={{ maxHeight: '220px', overflowY: 'auto' }}>
        {data.customAffirmations.length === 0 ? (
          <p className="small">No saved custom affirmations yet. Write your first one above.</p>
        ) : (
          data.customAffirmations.map((item) => {
            const isActiveToday =
              data.draft?.quoteSource === 'custom' && data.draft?.quote === item.text;
            const isItemTarget =
              previewingVoiceText !== null &&
              previewingVoiceText.toLowerCase() === item.text.trim().toLowerCase();
            const isItemPreparing = preparingVoice && isItemTarget;
            const isItemPlaying = speakingTts && isItemTarget;
            const isConfirmingDelete = pendingDeleteId === item.id;
            return (
              <div
                key={item.id}
                className={`custom-saved-card ${
                  isConfirmingDelete ? 'is-confirming' : isActiveToday ? 'is-active' : ''
                }`}
              >
                <div className="custom-saved-head">
                  <p className="custom-saved-quote">“{item.text}”</p>
                  {!isConfirmingDelete ? (
                    <button
                      type="button"
                      className="custom-card-delete-btn"
                      aria-label="Delete affirmation"
                      title="Delete affirmation"
                      onClick={() => setPendingDeleteId(item.id)}
                    >
                      <Icon name="trash" />
                    </button>
                  ) : null}
                </div>
                {isConfirmingDelete ? (
                  <div
                    className="custom-delete-confirm"
                    role="region"
                    aria-label="Confirm deletion"
                    data-testid="custom-delete-confirm"
                  >
                    <span className="custom-delete-prompt">Delete this affirmation?</span>
                    <div className="custom-delete-actions">
                      <Button
                        variant="outline"
                        onClick={() => setPendingDeleteId(null)}
                      >
                        No, keep
                      </Button>
                      <button
                        type="button"
                        className="btn btn-soft-danger"
                        onClick={() => {
                          setPendingDeleteId(null);
                          deleteCustomAffirmation(item.id);
                        }}
                      >
                        Yes, delete
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="actions custom-saved-actions">
                    <Button
                      variant="outline"
                      aria-busy={isItemPreparing}
                      onClick={() => {
                        setPendingDeleteId(null);
                        if (isItemPreparing || isItemPlaying) {
                          stopTts();
                        } else {
                          previewVoiceText(item.text);
                        }
                      }}
                    >
                      {isItemPreparing ? (
                        <>
                          <span className="voice-prep-spinner" aria-hidden="true" /> Preparing…
                        </>
                      ) : isItemPlaying ? (
                        <>
                          <Icon name="pause" /> Stop
                        </>
                      ) : (
                        'Listen'
                      )}
                    </Button>
                    <Button
                      variant={isActiveToday ? 'primary' : 'secondary'}
                      onClick={() => {
                        setPendingDeleteId(null);
                        selectCustomAffirmationForToday(item.text);
                      }}
                    >
                      {isActiveToday ? 'Active today ✓' : 'Practice today'}
                    </Button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </>
  );
}

export function AppModals() {
  const modal = useAppStore((s) => s.modal);
  const closeModal = useAppStore((s) => s.closeModal);
  const resetAllProgress = useAppStore((s) => s.resetAllProgress);
  const deleteCloudAccount = useAppStore((s) => s.deleteCloudAccount);
  const devLoadFullGarden = useAppStore((s) => s.devLoadFullGarden);

  const ariaLabel =
    modal?.type === 'account'
      ? 'Save your garden account'
      : modal?.type === 'reminder'
        ? 'Daily reminder preference'
        : modal?.type === 'dayDetail'
          ? `Details for ${modal.dateKey}`
          : modal?.type === 'confirmFullDemo'
            ? 'Preview a full garden'
            : modal?.type === 'confirmDeleteAccount'
              ? 'Delete account permanently'
              : modal?.type === 'privacy'
                ? 'Privacy and disclosures'
                : modal?.type === 'dndPrep'
                  ? 'Headphones and Do Not Disturb tip'
                  : modal?.type === 'autoPrep'
                    ? 'Before your first Auto-Flow'
                    : modal?.type === 'customAffirmations'
                    ? 'Custom Affirmations'
                    : modal?.type === 'confirmReset'
                      ? 'Reset local data'
                      : 'Dialog';

  return (
    <Modal isOpen={modal !== null} ariaLabel={ariaLabel} onClose={closeModal}>
      {modal?.type === 'account' ? <AccountModalContent /> : null}
      {modal?.type === 'reminder' ? <ReminderModalContent /> : null}
      {modal?.type === 'dayDetail' ? <DayDetailModalContent dateKey={modal.dateKey} /> : null}
      {modal?.type === 'dndPrep' ? <DndPrepModalContent /> : null}
      {modal?.type === 'autoPrep' ? <AutoPrepModalContent /> : null}
      {modal?.type === 'customAffirmations' ? <CustomAffirmationsModalContent /> : null}
      {modal?.type === 'confirmFullDemo' && import.meta.env.DEV ? (
        <>
          <h2>Preview a full garden?</h2>
          <p>
            This replaces the current local demo progress with 30 completed days. Export your data
            first if needed.
          </p>
          <div className="stack">
            <Button variant="blue" fullWidth onClick={devLoadFullGarden}>
              Load full garden preview
            </Button>
            <Button variant="text" fullWidth onClick={closeModal}>
              Cancel
            </Button>
          </div>
        </>
      ) : null}
      {modal?.type === 'confirmReset' ? (
        <>
          <h2>Reset local data?</h2>
          <p>
            This deletes the local garden, profile and preferences stored on this device. Export a
            backup first if you want to keep a copy.
          </p>
          <div className="stack">
            <Button variant="blue" fullWidth onClick={resetAllProgress}>
              Reset my local data
            </Button>
            <Button variant="text" fullWidth onClick={closeModal}>
              Cancel
            </Button>
          </div>
        </>
      ) : null}
      {modal?.type === 'confirmDeleteAccount' ? (
        <>
          <h2>Delete your account?</h2>
          <p>
            This permanently deletes your cloud account, sessions, plants, and local data. Export a
            backup first if you want to keep your records.
          </p>
          <div className="stack">
            <Button variant="blue" fullWidth onClick={() => void deleteCloudAccount()}>
              Permanently delete account
            </Button>
            <Button variant="text" fullWidth onClick={closeModal}>
              Cancel
            </Button>
          </div>
        </>
      ) : null}
      {modal?.type === 'privacy' ? (
        <>
          <div className="eyebrow">Privacy &amp; wellbeing</div>
          <h2 className="mt">Your space, your data.</h2>
          <p>
            Seed of Affirmation is a gentle daily self-care ritual — it is not a medical,
            clinical, or mental-health treatment.
          </p>
          <p>
            <strong>Voice &amp; audio:</strong> This app never records or stores raw microphone
            audio. When you opt in to voice recognition, your browser or operating system may send
            speech to its recognition service. When online custom voice synthesis is enabled, your
            typed custom affirmation text is sent once to generate your calm voice clip and cached
            locally on your device. Silent manual counting is always available.
          </p>
          <p>
            <strong>Virtual garden:</strong> Digital plants are symbolic rewards for your daily
            practice and do not represent physical trees planted in the real world.
          </p>
          <p>
            <strong>Control:</strong> You can export your data as JSON or delete your local/cloud
            records anytime from My space.{' '}
            <a href="/privacy.html" target="_blank" rel="noreferrer">
              Read full privacy &amp; data deletion policy
            </a>
            .
          </p>
        </>
      ) : null}
    </Modal>
  );
}
