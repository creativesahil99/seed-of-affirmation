import { useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { Modal } from '../../components/Modal';
import { AFFIRMATION_SETS } from '../../domain/affirmations';
import { getEffectiveDateKey } from '../../domain/calendar';
import { isTodayComplete } from '../../domain/ritual';
import { useAppStore } from '../../store/useAppStore';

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
  const reminder = useAppStore((s) => s.data.reminder);
  const saveReminder = useAppStore((s) => s.saveReminder);
  const closeModal = useAppStore((s) => s.closeModal);

  const [time, setTime] = useState(reminder || '07:00');

  return (
    <>
      <div className="eyebrow">Your daily moment</div>
      <h2 className="mt">When would you like to grow?</h2>
      <p>
        Set a morning or bedtime reminder preference. Native daily reminders schedule on Android
        and iOS; browser reminders appear while the app is open.
      </p>
      <div className="actions">
        <Button variant="secondary" onClick={() => setTime('07:00')}>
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
  const closeModal = useAppStore((s) => s.closeModal);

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
        <div className="stack mb">
          {session.quote ? (
            <p style={{ margin: 0, fontWeight: 600 }}>“{session.quote}”</p>
          ) : (
            AFFIRMATION_SETS[session.intention].map((quote) => (
              <p key={quote} style={{ margin: 0 }}>
                “{quote}”
              </p>
            ))
          )}
        </div>
      ) : null}
      <Button variant="secondary" fullWidth onClick={closeModal}>
        Close
      </Button>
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
  const getCustomAffirmationsProduct = useAppStore((s) => s.getCustomAffirmationsProduct);
  const unlockCustomAffirmations = useAppStore((s) => s.unlockCustomAffirmations);
  const restoreExpansionPurchases = useAppStore((s) => s.restoreExpansionPurchases);
  const addCustomAffirmation = useAppStore((s) => s.addCustomAffirmation);
  const deleteCustomAffirmation = useAppStore((s) => s.deleteCustomAffirmation);
  const previewVoiceText = useAppStore((s) => s.previewVoiceText);
  const selectCustomAffirmationForToday = useAppStore((s) => s.selectCustomAffirmationForToday);
  const closeModal = useAppStore((s) => s.closeModal);

  const [draftText, setDraftText] = useState('');
  const [busy, setBusy] = useState(false);

  const product = getCustomAffirmationsProduct();
  const hasFirstPlant = data.plants.length > 0;

  if (!data.customAffirmationsUnlocked) {
    return (
      <>
        <div className="eyebrow">Your own words</div>
        <h2 className="mt">Custom Affirmations</h2>
        <p className="mt">
          Write your own personal affirmations, hear the calm voice speak them aloud, save them to
          your private library, and practice them anytime in your 5-repetition guided ritual.
        </p>
        <div className="mt">
          <h1 style={{ margin: 0 }}>{product.displayPrice}</h1>
          <p className="small">One-time unlock · {product.channelLabel}</p>
        </div>
        {!hasFirstPlant ? (
          <p className="small mt">
            Grow your first free plant first — Custom Affirmations unlocks right after your first
            bloom!
          </p>
        ) : null}
        <div className="stack mt">
          <Button
            variant="blue"
            fullWidth
            disabled={!hasFirstPlant || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await unlockCustomAffirmations();
              } finally {
                setBusy(false);
              }
            }}
          >
            {hasFirstPlant
              ? 'Unlock Custom Affirmations · $2 sandbox'
              : 'Available after your first plant'}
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
          onChange={(e) => setDraftText(e.target.value)}
        />
      </label>
      <div className="actions">
        <Button
          variant="outline"
          disabled={draftText.trim().length < 5}
          onClick={() => previewVoiceText(draftText)}
        >
          <Icon name="sound" /> {speakingTts ? 'Playing…' : 'Preview voice'}
        </Button>
        <Button
          variant="blue"
          disabled={draftText.trim().length < 5}
          onClick={() => {
            if (addCustomAffirmation(draftText)) {
              setDraftText('');
            }
          }}
        >
          Save affirmation
        </Button>
      </div>

      <div className="stack mt" style={{ maxHeight: '220px', overflowY: 'auto' }}>
        {data.customAffirmations.length === 0 ? (
          <p className="small">No saved custom affirmations yet. Write your first one above.</p>
        ) : (
          data.customAffirmations.map((item) => (
            <div
              key={item.id}
              style={{
                border: '1px solid var(--line)',
                borderRadius: '12px',
                padding: '10px 12px',
                background: 'var(--cream)',
              }}
            >
              <p style={{ margin: '0 0 8px', fontWeight: 600, color: 'var(--ink)' }}>
                “{item.text}”
              </p>
              <div className="actions" style={{ marginTop: 0 }}>
                <Button variant="outline" onClick={() => previewVoiceText(item.text)}>
                  Listen
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => selectCustomAffirmationForToday(item.text)}
                >
                  Practice today
                </Button>
                <Button variant="text" onClick={() => deleteCustomAffirmation(item.id)}>
                  Delete
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="mt">
        <Button variant="secondary" fullWidth onClick={closeModal}>
          Done
        </Button>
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
            <strong>Voice &amp; audio:</strong> This app never records or stores raw audio. When you
            opt in to voice recognition, your browser or operating system may send speech to its
            recognition service. Silent manual counting is always available.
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
          <Button variant="secondary" fullWidth onClick={closeModal}>
            Close
          </Button>
        </>
      ) : null}
    </Modal>
  );
}
