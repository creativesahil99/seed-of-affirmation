import { Button } from '../../components/Button';
import { PageHeader } from '../../components/PageHeader';
import { getEffectiveDateKey } from '../../domain/calendar';
import { useAppStore } from '../../store/useAppStore';
import { StatsRow } from '../garden/StatsRow';
import { PotIllustration } from './PotIllustration';

export function CelebrateScreen() {
  const data = useAppStore((s) => s.data);
  const usedGuidedThisSession = useAppStore((s) => s.usedGuidedThisSession);
  const navigate = useAppStore((s) => s.navigate);
  const openModal = useAppStore((s) => s.openModal);

  const todayKey = getEffectiveDateKey(import.meta.env.DEV ? data.offset : 0, 0);
  const todaySession = data.sessions[todayKey];
  const needsProfileSave = !data.profile && data.plants.length > 0;

  return (
    <>
      <PageHeader
        title="You did it!"
        subtitle="You made a little time for yourself today."
      />
      <div className="ritual-layout">
        <div className="art-panel">
          <PotIllustration stage={5} variant={Math.max(0, data.plants.length - 1)} />
        </div>
        <section className="card">
          <div className="eyebrow">Daily ritual complete</div>
          <h2 className="mt">
            {todaySession?.plant
              ? 'You planted something beautiful.'
              : 'Your garden is cared for.'}
          </h2>
          <p className="mt">
            5 kind repetitions. Take a moment to appreciate the calm care you gave yourself today.
          </p>
          <p
            className="small mt"
            role="note"
            data-testid="dnd-off-reminder"
            style={{
              background: 'var(--green-soft)',
              color: 'var(--ink)',
              padding: '10px 12px',
              borderRadius: '12px',
            }}
          >
            {usedGuidedThisSession
              ? 'All done! Don’t forget to switch Do Not Disturb back off on your phone if you turned it on.'
              : 'Tip: If you turned on Do Not Disturb for your ritual, you can switch it back off now.'}
          </p>
          <div className="mt">
            <StatsRow />
          </div>
          <div className="mt stack">
            {needsProfileSave ? (
              <Button variant="blue" fullWidth onClick={() => openModal({ type: 'account' })}>
                Save my garden
              </Button>
            ) : (
              <Button variant="blue" fullWidth onClick={() => navigate('garden')}>
                Visit my garden
              </Button>
            )}
            <Button variant="text" fullWidth onClick={() => navigate('garden')}>
              Continue to garden
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
