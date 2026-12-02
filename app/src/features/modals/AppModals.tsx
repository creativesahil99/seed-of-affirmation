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
  const saveLocalProfile = useAppStore((s) => s.saveLocalProfile);
  const closeModal = useAppStore((s) => s.closeModal);
  const beginRitual = useAppStore((s) => s.beginRitual);

  const [name, setName] = useState('');
  const todayKey = getEffectiveDateKey(import.meta.env.DEV ? data.offset : 0, 0);
  const canGuestPractice = data.plants.length > 0 && !isTodayComplete(data, todayKey);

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
        Create a local profile to keep growing additional plants on this device. Cloud account
        sync will arrive in Phase 04.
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
        Set a morning or bedtime reminder preference. Background notifications will be connected in
        Phases 05–07.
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
          {AFFIRMATION_SETS[session.intention].map((quote) => (
            <p key={quote} style={{ margin: 0 }}>
              “{quote}”
            </p>
          ))}
        </div>
      ) : null}
      <Button variant="secondary" fullWidth onClick={closeModal}>
        Close
      </Button>
    </>
  );
}

export function AppModals() {
  const modal = useAppStore((s) => s.modal);
  const closeModal = useAppStore((s) => s.closeModal);
  const resetAllProgress = useAppStore((s) => s.resetAllProgress);
  const devLoadFullGarden = useAppStore((s) => s.devLoadFullGarden);

  const ariaLabel =
    modal?.type === 'account'
      ? 'Save local profile'
      : modal?.type === 'reminder'
        ? 'Daily reminder preference'
        : modal?.type === 'dayDetail'
          ? `Details for ${modal.dateKey}`
          : modal?.type === 'confirmFullDemo'
            ? 'Preview a full garden'
            : modal?.type === 'confirmReset'
              ? 'Reset local data'
              : 'Dialog';

  return (
    <Modal isOpen={modal !== null} ariaLabel={ariaLabel} onClose={closeModal}>
      {modal?.type === 'account' ? <AccountModalContent /> : null}
      {modal?.type === 'reminder' ? <ReminderModalContent /> : null}
      {modal?.type === 'dayDetail' ? <DayDetailModalContent dateKey={modal.dateKey} /> : null}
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
    </Modal>
  );
}
