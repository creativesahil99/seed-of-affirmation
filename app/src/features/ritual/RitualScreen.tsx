import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import {
  getAffirmationIndex,
  getPotStageForReps,
  getRepetitionInAffirmation,
  getRitualQuote,
  TOTAL_REPETITIONS,
} from '../../domain/ritual';
import { useAppStore } from '../../store/useAppStore';
import { IntentionScreen } from './IntentionScreen';
import { PotIllustration } from './PotIllustration';

export function RitualScreen() {
  const data = useAppStore((s) => s.data);
  const listening = useAppStore((s) => s.listening);
  const speakingTts = useAppStore((s) => s.speakingTts);
  const speechStatus = useAppStore((s) => s.speechStatus);
  const repPulse = useAppStore((s) => s.repPulse);
  const pauseRitual = useAppStore((s) => s.pauseRitual);
  const toggleMic = useAppStore((s) => s.toggleMic);
  const hearAffirmation = useAppStore((s) => s.hearAffirmation);
  const countRepetition = useAppStore((s) => s.countRepetition);

  const draft = data.draft;
  if (!draft) {
    return <IntentionScreen />;
  }

  const n = draft.n;
  const affirmationIndex = getAffirmationIndex(n);
  const repInCurrent = getRepetitionInAffirmation(n);
  const quote = getRitualQuote(draft.intention, n, draft.quotes);
  const potStage = getPotStageForReps(n);

  return (
    <div className="ritual">
      <PageHeader
        title="Let your words grow."
        subtitle="Take a breath. There is no rush."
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
            <span className="eyebrow">Affirmation {affirmationIndex + 1} of 5</span>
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
            {Array.from({ length: 5 }, (_, idx) => (
              <i key={idx} className={idx < affirmationIndex ? 'done' : undefined} />
            ))}
          </div>

          <div className="center">
            <p className="small mt">{draft.intention}</p>
            <div className="quote">“{quote}”</div>
            <p>Repeat this affirmation five times.</p>

            <div
              className="reps"
              aria-label={`Repetition ${repInCurrent} of 5 for this affirmation`}
            >
              {Array.from({ length: 5 }, (_, idx) => {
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
              {speechStatus || (listening ? 'Listening…' : 'Tap to speak one repetition')}
            </p>

            <div className="actions">
              <Button variant="outline" aria-pressed={speakingTts} onClick={hearAffirmation}>
                <Icon name="sound" /> {speakingTts ? 'Stop audio' : 'Hear it'}
              </Button>
              <Button variant="secondary" onClick={countRepetition}>
                Count repetition
              </Button>
            </div>

            <p className="small mt">
              Manual counting is always available for silent practice or microphone issues.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
