import { useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import { INTENTION_KEYS } from '../../domain/affirmations';
import { getEffectiveDateKey } from '../../domain/calendar';
import { pickDailyAffirmation } from '../../domain/ritual';
import { BGM_OPTIONS } from '../../services/audio/soundAdapter';
import { useAppStore } from '../../store/useAppStore';
import { PotIllustration } from './PotIllustration';

export function IntentionScreen() {
  const data = useAppStore((s) => s.data);
  const quoteRotation = useAppStore((s) => s.quoteRotation);
  const selectedCustomQuote = useAppStore((s) => s.selectedCustomQuote);
  const pendingCustomQuotes = useAppStore((s) => s.pendingCustomQuotes);
  const aiAffirmationNote = useAppStore((s) => s.aiAffirmationNote);
  const aiSupportNote = useAppStore((s) => s.aiSupportNote);
  const selectIntention = useAppStore((s) => s.selectIntention);
  const cycleDailyAffirmation = useAppStore((s) => s.cycleDailyAffirmation);
  const setBgm = useAppStore((s) => s.setBgm);
  const requestFreshAffirmations = useAppStore((s) => s.requestFreshAffirmations);
  const startRitualDraft = useAppStore((s) => s.startRitualDraft);
  const openModal = useAppStore((s) => s.openModal);

  const [focusNote, setFocusNote] = useState('');
  const [requestingAi, setRequestingAi] = useState(false);

  const todayKey = getEffectiveDateKey(import.meta.env.DEV ? data.offset : 0, 0);
  const previewQuote =
    selectedCustomQuote ||
    (pendingCustomQuotes && pendingCustomQuotes[0]) ||
    pickDailyAffirmation(data.intention, todayKey, quoteRotation, data.tone);

  return (
    <>
      <PageHeader
        title="What would you like to nurture?"
        subtitle="One calm affirmation, repeated five times. About one minute a day."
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
                className={`chip ${data.intention === key ? 'active' : ''}`}
                aria-pressed={data.intention === key}
                onClick={() => selectIntention(key)}
              >
                {key}
              </button>
            ))}
          </div>

          <div
            className="mt"
            style={{
              background: 'var(--cream)',
              border: '1px solid var(--line)',
              borderRadius: '14px',
              padding: '14px 16px',
            }}
          >
            <div className="between">
              <span className="small" style={{ fontWeight: 650 }}>
                {selectedCustomQuote ? 'Your custom affirmation' : 'Today’s affirmation'}
              </span>
              <button
                type="button"
                className="small"
                style={{
                  background: 'none',
                  border: 0,
                  color: 'var(--green)',
                  fontWeight: 650,
                  cursor: 'pointer',
                  padding: '2px 4px',
                }}
                onClick={cycleDailyAffirmation}
              >
                Try another ↻
              </button>
            </div>
            <p
              style={{
                margin: '8px 0 0',
                fontSize: '16px',
                fontWeight: 650,
                color: 'var(--ink)',
              }}
            >
              “{previewQuote}”
            </p>
          </div>

          <div className="mt">
            <div className="small" style={{ fontWeight: 650, marginBottom: '6px' }}>
              Background sound (subtle behind voice)
            </div>
            <div className="chipset" role="group" aria-label="Choose background sound">
              {BGM_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`chip ${data.bgm === opt.id ? 'active' : ''}`}
                  aria-pressed={data.bgm === opt.id}
                  onClick={() => setBgm(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <details className="mt">
            <summary className="small" style={{ cursor: 'pointer', fontWeight: 600 }}>
              Optional: refresh phrasing or use custom words
            </summary>
            <div className="stack mt">
              <Button
                variant="secondary"
                fullWidth
                onClick={() => openModal({ type: 'customAffirmations' })}
              >
                {data.customAffirmationsUnlocked
                  ? `My custom affirmations (${data.customAffirmations.length})`
                  : 'Create custom affirmations · $2'}
              </Button>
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
            Best with headphones for the guided eyes-closed voice session. Silent manual counting is
            always available.
          </p>
        </section>
      </div>
    </>
  );
}
