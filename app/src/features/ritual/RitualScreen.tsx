import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import {
  getPotStageForReps,
  getRepetitionInAffirmation,
  getRitualQuote,
  TOTAL_REPETITIONS,
} from '../../domain/ritual';
import type { BgmTrackId } from '../../domain/types';
import { BGM_OPTIONS } from '../../services/audio/soundAdapter';
import { useAppStore } from '../../store/useAppStore';
import { IntentionScreen } from './IntentionScreen';
import { PotIllustration } from './PotIllustration';

export function RitualScreen() {
  const data = useAppStore((s) => s.data);
  const listening = useAppStore((s) => s.listening);
  const speakingTts = useAppStore((s) => s.speakingTts);
  const guidedActive = useAppStore((s) => s.guidedActive);
  const guidedPhase = useAppStore((s) => s.guidedPhase);
  const speechStatus = useAppStore((s) => s.speechStatus);
  const repPulse = useAppStore((s) => s.repPulse);
  const pauseRitual = useAppStore((s) => s.pauseRitual);
  const toggleMic = useAppStore((s) => s.toggleMic);
  const hearAffirmation = useAppStore((s) => s.hearAffirmation);
  const countRepetition = useAppStore((s) => s.countRepetition);
  const requestGuidedSession = useAppStore((s) => s.requestGuidedSession);
  const stopGuidedSession = useAppStore((s) => s.stopGuidedSession);
  const setBgm = useAppStore((s) => s.setBgm);
  const toggleSound = useAppStore((s) => s.toggleSound);

  const draft = data.draft;
  if (!draft) {
    return <IntentionScreen />;
  }

  const n = draft.n;
  const repInCurrent = getRepetitionInAffirmation(n);
  const quote = getRitualQuote(draft.intention, n, draft.quote ?? draft.quotes);
  const potStage = getPotStageForReps(n);

  const guidedBadgeLabel =
    guidedPhase === 'intro'
      ? 'Guided coach · gently close your eyes'
      : guidedPhase === 'breath'
        ? 'Guided coach · deep breath in & out'
        : guidedPhase === 'repeat_intro'
          ? 'Guided coach · get ready to repeat'
          : guidedPhase === 'coach_speaking'
            ? 'Guided coach · listen calmly'
            : guidedPhase === 'user_listening'
              ? 'Guided coach · your turn to speak'
              : guidedPhase === 'confirming'
                ? 'Guided coach · beautiful, counted'
                : 'Guided eyes-closed session';

  return (
    <div className="ritual">
      <PageHeader
        title="Let your words grow."
        subtitle="Take a breath. Repeat this affirmation five times."
        action={
          <Button variant="outline" onClick={pauseRitual}>
            Pause &amp; save
          </Button>
        }
      />

      <div className="ritual-layout">
        <div className="art-panel">
          <PotIllustration stage={potStage} variant={data.plants.length} repPulse={repPulse} />
        </div>

        <section className="card">
          <div className="between">
            <span className="eyebrow">
              {draft.quoteSource === 'custom' ? 'Your custom affirmation' : 'Today’s affirmation'}
            </span>
            <span className="small">
              {n} / {TOTAL_REPETITIONS} repetitions
            </span>
          </div>

          <div
            className="progress"
            role="progressbar"
            aria-label="Ritual progress"
            aria-valuemin={0}
            aria-valuemax={TOTAL_REPETITIONS}
            aria-valuenow={n}
          >
            {Array.from({ length: TOTAL_REPETITIONS }, (_, idx) => (
              <i key={idx} className={idx < n ? 'done' : undefined} />
            ))}
          </div>

          <div className="center">
            <p className="small mt">{draft.intention}</p>
            <div className="quote">“{quote}”</div>

            <div
              className="reps"
              aria-label={`Repetition ${repInCurrent} of ${TOTAL_REPETITIONS}`}
            >
              {Array.from({ length: TOTAL_REPETITIONS }, (_, idx) => {
                const isDone = idx < repInCurrent;
                const isJustCompleted = idx === repInCurrent - 1 && repPulse > 0;
                return (
                  <span
                    key={`${idx}-${isJustCompleted ? repPulse : 'steady'}`}
                    className={`rep ${isDone ? 'done' : ''} ${isJustCompleted ? 'done-pop' : ''}`}
                  >
                    {isDone ? '✓' : idx + 1}
                  </span>
                );
              })}
            </div>

            <div
              className="mt"
              style={{
                background: 'var(--cream)',
                border: '1px solid var(--line)',
                borderRadius: '14px',
                padding: '12px 14px',
              }}
            >
              {guidedActive ? (
                <div className="stack">
                  <span className="eyebrow" data-testid="guided-phase-label">
                    {guidedBadgeLabel}
                  </span>
                  <Button variant="outline" fullWidth onClick={stopGuidedSession}>
                    Stop guided session
                  </Button>
                </div>
              ) : (
                <div className="stack">
                  <Button variant="blue" fullWidth onClick={requestGuidedSession}>
                    <Icon name="sound" /> Start guided session (eyes closed)
                  </Button>
                  <p className="small" style={{ margin: 0 }}>
                    Please wear headphones for the guided eyes-closed voice, breathing cue &amp;
                    chimes.
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              className={`mic ${listening ? 'listening' : ''}`}
              aria-label={listening ? 'Stop listening' : 'Speak affirmation'}
              aria-pressed={listening}
              onClick={toggleMic}
            >
              <Icon name="mic" />
            </button>

            <p className="small" aria-live="polite">
              {speechStatus || (listening ? 'Listening…' : 'Tap to speak, or use guided mode above')}
            </p>

            <div className="actions">
              <Button variant="outline" aria-pressed={speakingTts} onClick={hearAffirmation}>
                <Icon name="sound" /> {speakingTts ? 'Stop audio' : 'Hear it'}
              </Button>
              <Button variant="secondary" onClick={countRepetition}>
                Count repetition
              </Button>
            </div>

            <div
              className="between mt"
              style={{
                borderTop: '1px solid var(--line)',
                paddingTop: '12px',
                flexWrap: 'wrap',
              }}
            >
              <label
                className="small"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
              >
                <span>BGM:</span>
                <select
                  aria-label="Background sound"
                  value={data.bgm}
                  onChange={(e) => setBgm(e.target.value as BgmTrackId)}
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: '8px',
                    padding: '6px 8px',
                    background: 'var(--white)',
                    color: 'var(--ink)',
                    fontSize: '12px',
                  }}
                >
                  {BGM_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <Button variant="outline" onClick={toggleSound}>
                {data.sound ? 'Audio: on' : 'Audio: muted'}
              </Button>
            </div>

            <p className="small mt">
              Silent manual counting is always available if you prefer to read at your own pace.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
