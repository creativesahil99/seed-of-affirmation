import { useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import { GARDEN_CAPACITY_PER_LAND, resolveEffectiveLighting } from '../../domain/garden';
import type { BgmTrackId } from '../../domain/types';
import { BGM_OPTIONS } from '../../services/audio/soundAdapter';
import {
  detectBrowserReminderEnv,
  evaluateReminderCapability,
  requestReminderPermission,
} from '../../services/notifications/reminderAdapter';
import { useAppStore } from '../../store/useAppStore';
import { StreakGardenCard } from './StreakGardenCard';

export function ProfileScreen() {
  const data = useAppStore((s) => s.data);
  const cloudConfigured = useAppStore((s) => s.cloudConfigured);
  const authUser = useAppStore((s) => s.authUser);
  const syncState = useAppStore((s) => s.syncState);
  const pendingSyncCount = useAppStore((s) => s.pendingSyncCount);
  const openModal = useAppStore((s) => s.openModal);
  const saveReminder = useAppStore((s) => s.saveReminder);
  const removeReminder = useAppStore((s) => s.removeReminder);
  const toggleUrgencyNudges = useAppStore((s) => s.toggleUrgencyNudges);
  const toggleMotion = useAppStore((s) => s.toggleMotion);
  const toggleSound = useAppStore((s) => s.toggleSound);
  const toggleLighting = useAppStore((s) => s.toggleLighting);
  const setTheme = useAppStore((s) => s.setTheme);
  const setBgm = useAppStore((s) => s.setBgm);
  const navigate = useAppStore((s) => s.navigate);
  const exportCloudAccountJson = useAppStore((s) => s.exportCloudAccountJson);
  const importProgressJson = useAppStore((s) => s.importProgressJson);
  const flushSyncOutbox = useAppStore((s) => s.flushSyncOutbox);
  const signOutCloudAccount = useAppStore((s) => s.signOutCloudAccount);
  const restoreExpansionPurchases = useAppStore((s) => s.restoreExpansionPurchases);

  const [reminderInput, setReminderInput] = useState(data.reminder || '07:00');
  const [notifReport, setNotifReport] = useState(() =>
    evaluateReminderCapability(detectBrowserReminderEnv())
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const gardenCount = data.capacity / GARDEN_CAPACITY_PER_LAND;
  const isLinkedCloudAccount = Boolean(authUser && !authUser.isAnonymous);

  const syncBadgeLabel = !cloudConfigured
    ? 'Local mode · cloud project not configured yet'
    : syncState === 'syncing'
      ? 'Syncing with cloud…'
      : syncState === 'offline'
        ? `Offline · ${pendingSyncCount} pending change${pendingSyncCount === 1 ? '' : 's'}`
        : syncState === 'error'
          ? `Sync paused · ${pendingSyncCount} pending`
          : pendingSyncCount > 0
            ? `${pendingSyncCount} pending sync`
            : 'Synced with cloud';

  const handleExport = async () => {
    const json = await exportCloudAccountJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'seed-of-affirmation-progress.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const text = await file.text();
    importProgressJson(text);
  };

  return (
    <>
      <PageHeader
        title="My space"
        subtitle="Make your daily ritual feel like your own."
      />

      <div className="mb-streak-wrap">
        <StreakGardenCard />
      </div>

      <div className="grid2">
        <section className="card">
          <div className="eyebrow">Your profile</div>
          <h2 className="mt">
            {authUser?.displayName || data.profile?.name || 'Growing as a guest'}
          </h2>
          <p className="mt">
            {isLinkedCloudAccount
              ? `Signed in${authUser?.email ? ` as ${authUser.email}` : ''}. Your garden syncs securely across your devices.`
              : cloudConfigured
                ? 'Link an account to keep collecting additional plants and sync across devices.'
                : data.profile
                  ? 'Your profile and garden are saved locally on this device. Connect a Firebase project in .env.local to enable cloud sync.'
                  : 'Create a local profile to unlock collecting additional plants before connecting cloud sync.'}
          </p>
          <p className="small mt" data-testid="sync-status">
            {syncBadgeLabel}
          </p>

          {!isLinkedCloudAccount && (!data.profile || cloudConfigured) ? (
            <div className="mt">
              <Button
                variant="blue"
                fullWidth
                onClick={() => openModal({ type: 'account' })}
              >
                {cloudConfigured ? 'Save garden to account' : 'Create local profile'}
              </Button>
            </div>
          ) : null}

          {cloudConfigured && authUser ? (
            <div className="actions">
              <Button variant="outline" onClick={() => void flushSyncOutbox()}>
                Sync now
              </Button>
              {isLinkedCloudAccount ? (
                <Button variant="outline" onClick={() => void signOutCloudAccount()}>
                  Sign out
                </Button>
              ) : null}
            </div>
          ) : null}

          <div className="mt">
            <h3>Daily reminder</h3>
            <p className="small mt">
              Choose a preferred time. Native Android and iOS apps schedule repeating local
              reminders; browser tabs check while the app is open.
            </p>
            <div className="actions">
              <Button variant="secondary" onClick={() => setReminderInput('07:00')}>
                <Icon name="sun" /> Morning
              </Button>
              <Button variant="secondary" onClick={() => setReminderInput('21:00')}>
                <Icon name="moon" /> Bedtime
              </Button>
            </div>
            <label className="field">
              Preferred time
              <input
                type="time"
                value={reminderInput}
                onChange={(e) => setReminderInput(e.target.value)}
              />
            </label>
            <div className="stack">
              <Button fullWidth onClick={() => saveReminder(reminderInput)}>
                Save reminder
              </Button>
              {notifReport.canRequestPermission ? (
                <Button
                  variant="outline"
                  fullWidth
                  onClick={async () => {
                    const updated = await requestReminderPermission();
                    setNotifReport(updated);
                  }}
                >
                  Enable browser notifications
                </Button>
              ) : null}
              {data.reminder ? (
                <Button variant="text" fullWidth onClick={removeReminder}>
                  Remove reminder
                </Button>
              ) : null}
              <Button variant="outline" fullWidth onClick={toggleUrgencyNudges}>
                Streak urgency nudges: {data.urgencyNudgesEnabled ? 'on' : 'off'}
              </Button>
              <p className="small" data-testid="notification-capability">
                {notifReport.explanation}
              </p>
            </div>
          </div>
        </section>

        <div className="stack">
          <section className="card" aria-label="Appearance">
            <div className="eyebrow">Appearance</div>
            <h3 className="mt">App theme</h3>
            <p className="small mt">
              Choose Light, Dark, or follow your phone’s system setting automatically.
            </p>
            <div className="theme-segmented mt" role="radiogroup" aria-label="App theme">
              {(
                [
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                  { value: 'system', label: 'Use device' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={data.theme === opt.value}
                  className={data.theme === opt.value ? 'active' : undefined}
                  onClick={() => setTheme(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          <section className="card">
            <h3>Garden settings</h3>
            <p className="mt">
              Choose the environment, motion, and optional chimes (muted by default).
            </p>
            <div className="actions">
              <Button variant="outline" onClick={toggleMotion}>
                {data.motion ? 'Motion: on' : 'Motion: off'}
              </Button>
              <Button variant="outline" onClick={toggleSound}>
                {data.sound ? 'Sound: on' : 'Sound: off'}
              </Button>
              <Button variant="outline" onClick={toggleLighting}>
                {data.lighting === 'auto'
                  ? `Auto (${resolveEffectiveLighting('auto') === 'night' ? 'Night' : 'Day'})`
                  : data.lighting === 'morning'
                    ? 'Daylight'
                    : 'Nighttime'}
              </Button>
            </div>
            <label className="field mt" style={{ marginBottom: 0 }}>
              Affirmation background sound
              <select
                value={data.bgm}
                onChange={(e) => setBgm(e.target.value as BgmTrackId)}
                style={{
                  width: '100%',
                  border: '1px solid var(--line)',
                  borderRadius: '11px',
                  padding: '10px 12px',
                  background: 'var(--white)',
                  color: 'var(--ink)',
                  fontSize: '14px',
                }}
              >
                {BGM_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label} — {opt.description}
                  </option>
                ))}
              </select>
            </label>
          </section>

          <section className="card">
            <h3>Garden land &amp; upgrades</h3>
            <p className="mt">
              {data.capacity} available plant spaces across {gardenCount} garden
              {gardenCount === 1 ? '' : 's'}.
            </p>
            <div className="mt stack">
              <Button variant="secondary" fullWidth onClick={() => navigate('expand')}>
                View expansion · $1
              </Button>
              <Button
                variant="secondary"
                fullWidth
                onClick={() => openModal({ type: 'customAffirmations' })}
              >
                {data.customAffirmationsUnlocked
                  ? `My custom affirmations (${data.customAffirmations.length})`
                  : 'Custom affirmations · $2'}
              </Button>
              <Button
                variant="outline"
                fullWidth
                onClick={() => void restoreExpansionPurchases()}
              >
                Restore purchases
              </Button>
            </div>
          </section>

          <section className="card">
            <h3>Manage your data</h3>
            <p className="mt">
              Export a backup of your garden, import a previous backup (including v1 prototype
              exports), or remove your data.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              aria-label="Import garden progress JSON"
              onChange={handleImportFile}
            />
            <div className="actions">
              <Button variant="outline" onClick={() => void handleExport()}>
                Export progress
              </Button>
              <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                Import backup
              </Button>
              <Button variant="outline" onClick={() => openModal({ type: 'privacy' })}>
                Privacy &amp; disclosures
              </Button>
              {cloudConfigured && authUser ? (
                <Button
                  variant="outline"
                  onClick={() => openModal({ type: 'confirmDeleteAccount' })}
                >
                  Delete account
                </Button>
              ) : (
                <Button variant="outline" onClick={() => openModal({ type: 'confirmReset' })}>
                  Reset local data
                </Button>
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
