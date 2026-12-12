import { useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import { RadialConfettiOverlay } from '../../components/RadialConfettiOverlay';
import { getEffectiveDateKey } from '../../domain/calendar';
import { pickDailyAffirmation } from '../../domain/ritual';
import { shareOrDownloadBloomCard } from '../../services/share/bloomCardShare';
import { useAppStore } from '../../store/useAppStore';
import { StatsRow } from '../garden/StatsRow';
import { PotIllustration } from './PotIllustration';

export function CelebrateScreen() {
  const data = useAppStore((s) => s.data);
  const usedGuidedThisSession = useAppStore((s) => s.usedGuidedThisSession);
  const navigate = useAppStore((s) => s.navigate);
  const openModal = useAppStore((s) => s.openModal);
  const showToast = useAppStore((s) => s.showToast);

  const [sharing, setSharing] = useState(false);

  const todayKey = getEffectiveDateKey(import.meta.env.DEV ? data.offset : 0, 0);
  const todaySession = data.sessions[todayKey];
  const needsProfileSave = !data.profile && data.plants.length > 0;
  const completedQuote =
    todaySession?.quote || pickDailyAffirmation(data.intention, todayKey, 0, data.tone);
  const plantIndex = Math.max(1, data.plants.length);
  const displayName = data.displayName || data.profile?.name || '';

  const handleShareCard = async () => {
    setSharing(true);
    try {
      const res = await shareOrDownloadBloomCard({
        intention: todaySession?.intention ?? data.intention,
        quote: completedQuote,
        plantNumber: plantIndex,
        capacity: data.capacity,
        displayName,
        speciesVariant: Math.max(0, data.plants.length - 1),
      });
      if (res.message) {
        showToast(res.message);
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <>
      <RadialConfettiOverlay enabled={data.motion} />

      <PageHeader
        title="You did it!"
        subtitle={
          displayName
            ? `Beautiful care, ${displayName}. You made a calm moment for yourself today.`
            : 'You made a little time for yourself today.'
        }
      />
      <div className="ritual-layout">
        <div className="art-panel celebrate-art-shimmer">
          <PotIllustration stage={5} variant={Math.max(0, data.plants.length - 1)} />
        </div>
        <section className="card celebrate-card-shimmer">
          <div className="eyebrow">
            <Icon name="spark" /> Daily ritual complete
          </div>
          <h2 className="mt">
            {todaySession?.plant
              ? 'You planted something beautiful.'
              : 'Your garden is cared for.'}
          </h2>
          <p className="mt" style={{ fontWeight: 650, color: 'var(--ink)' }}>
            “{completedQuote}”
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
            <Button
              variant="secondary"
              fullWidth
              disabled={sharing}
              onClick={() => void handleShareCard()}
            >
              <Icon name="share" /> {sharing ? 'Preparing bloom card…' : 'Share bloom card'}
            </Button>
            <Button variant="text" fullWidth onClick={() => navigate('garden')}>
              Continue to garden
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
