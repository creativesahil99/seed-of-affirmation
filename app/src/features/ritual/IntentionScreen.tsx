import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import { INTENTION_KEYS } from '../../domain/affirmations';
import { useAppStore } from '../../store/useAppStore';
import { PotIllustration } from './PotIllustration';

export function IntentionScreen() {
  const intention = useAppStore((s) => s.data.intention);
  const selectIntention = useAppStore((s) => s.selectIntention);
  const startRitualDraft = useAppStore((s) => s.startRitualDraft);

  return (
    <>
      <PageHeader
        title="What would you like to nurture?"
        subtitle="Choose an intention for today. Your words will grow with you."
      />
      <div className="ritual-layout">
        <div className="art-panel">
          <PotIllustration stage={0} variant={0} />
        </div>
        <section className="card">
          <div className="eyebrow">Seed of Affirmation</div>
          <h2 className="mt">Make it yours.</h2>
          <div className="chipset" role="group" aria-label="Choose an intention">
            {INTENTION_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                className={`chip ${intention === key ? 'active' : ''}`}
                aria-pressed={intention === key}
                onClick={() => selectIntention(key)}
              >
                {key}
              </button>
            ))}
          </div>
          <p>
            We’ll guide you through five short affirmations. Repeat each five times, aloud or
            silently.
          </p>
          <div className="mt">
            <Button variant="blue" fullWidth onClick={startRitualDraft}>
              Receive my seed <Icon name="arrow" />
            </Button>
          </div>
          <p className="small mt">
            Microphone use is optional. Some browsers send speech to a recognition service; this app
            does not store audio.
          </p>
        </section>
      </div>
    </>
  );
}
