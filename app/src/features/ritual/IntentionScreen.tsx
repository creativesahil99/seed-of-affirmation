import { useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import { INTENTION_KEYS } from '../../domain/affirmations';
import { useAppStore } from '../../store/useAppStore';
import { PotIllustration } from './PotIllustration';

export function IntentionScreen() {
  const intention = useAppStore((s) => s.data.intention);
  const aiAffirmationNote = useAppStore((s) => s.aiAffirmationNote);
  const aiSupportNote = useAppStore((s) => s.aiSupportNote);
  const selectIntention = useAppStore((s) => s.selectIntention);
  const requestFreshAffirmations = useAppStore((s) => s.requestFreshAffirmations);
  const startRitualDraft = useAppStore((s) => s.startRitualDraft);

  const [focusNote, setFocusNote] = useState('');
  const [requestingAi, setRequestingAi] = useState(false);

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
          <details className="mt">
            <summary className="small" style={{ cursor: 'pointer', fontWeight: 600 }}>
              Optional: refresh phrasing for today
            </summary>
            <div className="stack mt">
              <label className="field" style={{ margin: 0 }}>
                Gentle focus note (optional, max 120 chars)
                <input
                  maxLength={120}
                  placeholder="e.g. starting a calm morning before work"
                  value={focusNote}
                  onChange={(e) => setFocusNote(e.target.value)}
                />
              </label>
              <Button
                variant="outline"
                fullWidth
                disabled={requestingAi}
                onClick={async () => {
                  setRequestingAi(true);
                  try {
                    await requestFreshAffirmations(focusNote);
                  } finally {
                    setRequestingAi(false);
                  }
                }}
              >
                {requestingAi ? 'Preparing words…' : 'Use fresh phrasing (curated fallback)'}
              </Button>
              {aiAffirmationNote ? (
                <p className="small" data-testid="ai-affirmation-note" style={{ margin: 0 }}>
                  {aiAffirmationNote}
                </p>
              ) : null}
              {aiSupportNote ? (
                <p className="small" role="note" style={{ margin: 0 }}>
                  {aiSupportNote}
                </p>
              ) : null}
            </div>
          </details>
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
