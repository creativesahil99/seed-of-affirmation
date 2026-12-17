import { useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { RadialConfettiOverlay } from '../../components/RadialConfettiOverlay';
import { getEffectiveDateKey } from '../../domain/calendar';
import { pickDailyAffirmation } from '../../domain/ritual';
import { shareOrDownloadBloomCard } from '../../services/share/bloomCardShare';
import { useAppStore } from '../../store/useAppStore';
import { GardenScreen } from '../garden/GardenScreen';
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
  const plantedToday = Boolean(todaySession?.plant);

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
      {/* Live garden visible softly behind the blurred celebration pop-up */}
      <div className="celebrate-garden-bg" aria-hidden="true">
        <GardenScreen />
      </div>

      <RadialConfettiOverlay enabled={data.motion} />

      <div
        className="celebrate-popup-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Daily ritual celebration"
      >
        <section className="celebrate-popup-card">
          {/* Overlapping circular medallion with newly bloomed flower */}
          <div className="celebrate-medallion celebrate-art-shimmer" aria-hidden="true">
            <PotIllustration stage={5} variant={Math.max(0, data.plants.length - 1)} />
          </div>

          <div className="celebrate-popup-head">
            <h2>You did it!</h2>
            <p className="celebrate-popup-sub">
              {displayName
                ? `Beautiful care, ${displayName} — you planted something beautiful.`
                : plantedToday
                  ? 'You planted a new flower in your garden.'
                  : 'Your garden is cared for today.'}
            </p>
          </div>

          <div className="celebrate-quote-box">
            <span className="celebrate-milestone-tag">
              <Icon name="spark" />{' '}
              {plantedToday
                ? `Plant #${plantIndex} · ${todaySession?.intention ?? data.intention}`
                : `Daily Practice · ${todaySession?.intention ?? data.intention}`}
            </span>
            <p className="celebrate-quote-text">“{completedQuote}”</p>
          </div>

          <p className="small celebrate-dnd-note" role="note" data-testid="dnd-off-reminder">
            {usedGuidedThisSession
              ? 'All done! Don’t forget to switch Do Not Disturb back off if you turned it on.'
              : 'Tip: If you turned on Do Not Disturb, you can switch it back off now.'}
          </p>

          <div className="celebrate-popup-actions">
            <Button
              variant="primary"
              fullWidth
              disabled={sharing}
              onClick={() => void handleShareCard()}
            >
              <Icon name="share" /> {sharing ? 'Preparing bloom card…' : 'Share bloom card'}
            </Button>

            <Button variant="secondary" fullWidth onClick={() => navigate('growth')}>
              Show all ({data.plants.length} / {data.capacity})
            </Button>

            {needsProfileSave ? (
              <Button
                variant="outline"
                fullWidth
                onClick={() => openModal({ type: 'account' })}
              >
                Save my garden
              </Button>
            ) : null}

            <Button
              variant="text"
              fullWidth
              aria-label="Close and continue to garden"
              onClick={() => navigate('garden')}
            >
              Close
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
