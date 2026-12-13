import { motion } from 'motion/react';
import { useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { Modal } from '../../components/Modal';
import { IS_TEST_ENV } from '../../motion/MotionPrimitives';
import { SPRINGS, TRANSITIONS } from '../../motion/tokens';
import {
  AFFIRMATION_TONES,
  getAffirmationOrigin,
  INTENTION_KEYS,
} from '../../domain/affirmations';
import {
  getPotStageForReps,
  getRepetitionInAffirmation,
  getRitualQuote,
  TOTAL_REPETITIONS,
} from '../../domain/ritual';
import type { AutoPauseSeconds, BgmTrackId } from '../../domain/types';
import { BGM_OPTIONS } from '../../services/audio/soundAdapter';
import { useAppStore } from '../../store/useAppStore';
import { IntentionScreen } from './IntentionScreen';
import { PotIllustration } from './PotIllustration';
import { RitualWalkthrough } from './RitualWalkthrough';

const PAUSE_OPTIONS: ReadonlyArray<{ seconds: AutoPauseSeconds; label: string }> = [
  { seconds: 3, label: '3s Quick' },
  { seconds: 4, label: '4s Calm' },
  { seconds: 6, label: '6s Slow' },
];

export function RitualScreen() {
  const data = useAppStore((s) => s.data);
  const listening = useAppStore((s) => s.listening);
  const speakingTts = useAppStore((s) => s.speakingTts);
  const preparingVoice = useAppStore((s) => s.preparingVoice);
  const autoFlowActive = useAppStore((s) => s.autoFlowActive);
  const autoFlowPhase = useAppStore((s) => s.autoFlowPhase);
  const guidedActive = useAppStore((s) => s.guidedActive);
  const speechStatus = useAppStore((s) => s.speechStatus);
  const repPulse = useAppStore((s) => s.repPulse);
  const aiAffirmationNote = useAppStore((s) => s.aiAffirmationNote);
  const aiSupportNote = useAppStore((s) => s.aiSupportNote);

  const modal = useAppStore((s) => s.modal);
  const pauseRitual = useAppStore((s) => s.pauseRitual);
  const toggleMic = useAppStore((s) => s.toggleMic);
  const hearAffirmation = useAppStore((s) => s.hearAffirmation);
  const countRepetition = useAppStore((s) => s.countRepetition);
  const requestAutoFlow = useAppStore((s) => s.requestAutoFlow);
  const stopAutoFlow = useAppStore((s) => s.stopAutoFlow);
  const setPreferredMode = useAppStore((s) => s.setPreferredMode);
  const setBgm = useAppStore((s) => s.setBgm);
  const setAutoPauseSeconds = useAppStore((s) => s.setAutoPauseSeconds);
  const setCoachIntroEnabled = useAppStore((s) => s.setCoachIntroEnabled);
  const toggleSound = useAppStore((s) => s.toggleSound);
  const completeRitualTour = useAppStore((s) => s.completeRitualTour);
  const replayRitualTour = useAppStore((s) => s.replayRitualTour);
  const updateActiveDraftIntentionTone = useAppStore((s) => s.updateActiveDraftIntentionTone);
  const swapActiveDraftQuote = useAppStore((s) => s.swapActiveDraftQuote);
  const requestFreshAffirmations = useAppStore((s) => s.requestFreshAffirmations);
  const openModal = useAppStore((s) => s.openModal);

  const [activeSheet, setActiveSheet] = useState<'intention' | 'tune' | null>(null);
  const [focusNote, setFocusNote] = useState('');
  const [requestingAi, setRequestingAi] = useState(false);

  const draft = data.draft;
  if (!draft) {
    return <IntentionScreen />;
  }

  const n = draft.n;
  const repInCurrent = getRepetitionInAffirmation(n);
  const quote = getRitualQuote(draft.intention, n, draft.quote ?? draft.quotes);
  const potStage = getPotStageForReps(n);
  const isAutoMode = data.preferredMode === 'auto';
  const bgmLabel = BGM_OPTIONS.find((b) => b.id === data.bgm)?.label ?? 'Birds & Nature';
  const quoteOrigin = draft.quoteSource === 'custom' ? null : getAffirmationOrigin(quote);

  const handleModeSwitch = (nextMode: 'auto' | 'touch') => {
    if (nextMode === data.preferredMode) return;
    stopAutoFlow();
    setPreferredMode(nextMode);
  };

  const renderStatusPill = () => {
    if (autoFlowActive) {
      if (autoFlowPhase === 'coach') {
        return (
          <span className="ritual-v3-status active" data-testid="auto-flow-status">
            <span className="ritual-wave" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            Coach intro · gently close your eyes
          </span>
        );
      }
      if (autoFlowPhase === 'ai_voice') {
        if (preparingVoice && data.sound) {
          return (
            <span className="ritual-v3-status active" data-testid="auto-flow-status">
              <span className="voice-prep-spinner" aria-hidden="true" />
              Crafting your calm voice…
            </span>
          );
        }
        return !data.sound ? (
          <span className="ritual-v3-status muted" data-testid="auto-flow-status">
            <Icon name="soundOff" /> Muted · Read silently at your own pace
          </span>
        ) : (
          <span className="ritual-v3-status voice" data-testid="auto-flow-status">
            <span className="ritual-wave blue" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            Calm AI voice · BGM softly ducked
          </span>
        );
      }
      if (autoFlowPhase === 'repeat') {
        return (
          <span className="ritual-v3-status active" data-testid="auto-flow-status">
            <Icon name="spark" /> Repeat gently in your mind…
          </span>
        );
      }
      if (autoFlowPhase === 'chime') {
        return (
          <span className="ritual-v3-status active" data-testid="auto-flow-status">
            <Icon name="bell" /> Soft crystal chime · {n} / {TOTAL_REPETITIONS}
          </span>
        );
      }
    }

    if (preparingVoice && data.sound) {
      return (
        <span className="ritual-v3-status active" aria-live="polite">
          <span className="voice-prep-spinner" aria-hidden="true" /> Crafting your calm voice…
        </span>
      );
    }

    if (listening || speechStatus) {
      return (
        <span className="ritual-v3-status voice" aria-live="polite">
          <Icon name="mic" /> {speechStatus || 'Listening…'}
        </span>
      );
    }

    if (!data.sound) {
      return (
        <button
          type="button"
          className="ritual-v3-status-btn muted"
          onClick={() => {
            stopAutoFlow();
            setActiveSheet('tune');
          }}
        >
          <Icon name="soundOff" /> Sound muted · Tap to adjust
        </button>
      );
    }

    return (
      <button
        type="button"
        className="ritual-v3-status-btn"
        title="Tap to change background soundscape, pause pace, or custom words"
        onClick={() => {
          stopAutoFlow();
          setActiveSheet('tune');
        }}
      >
        <Icon name="sound" />{' '}
        {draft.quoteSource === 'custom'
          ? 'Your custom affirmation'
          : `Calm AI voice · ${bgmLabel.replace(' (by intention)', '')}`}
        <Icon name="chevron" />
      </button>
    );
  };

  const showTour =
    !data.ritualTourSeen &&
    activeSheet === null &&
    modal === null &&
    !autoFlowActive &&
    !guidedActive &&
    n === 0;

  return (
    <div className="ritual-v3" data-testid="minimal-ritual">
      {/* Row 1: Whisper-quiet top bar */}
      <div className="ritual-v3-topbar">
        <button
          type="button"
          className="ritual-v3-pill"
          data-tour="intention"
          aria-label="Choose intention and tone"
          onClick={() => {
            stopAutoFlow();
            setActiveSheet('intention');
          }}
        >
          <Icon name="garden" />
          <span>{draft.intention}</span>
          <Icon name="chevron" />
        </button>

        <div className="ritual-v3-progress-wrap">
          <div
            className="ritual-v3-progress"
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
          <span className="sr-only">
            {n} / {TOTAL_REPETITIONS} repetitions
          </span>
        </div>

        <div className="ritual-v3-top-actions">
          <button
            type="button"
            className="ritual-v3-pause-link"
            onClick={pauseRitual}
          >
            Pause &amp; save
          </button>
          <button
            type="button"
            className={`ritual-v3-icon-btn ${!data.sound ? 'muted' : ''}`}
            data-tour="mute"
            aria-label={data.sound ? 'Mute voice and sound' : 'Unmute voice and sound'}
            aria-pressed={!data.sound}
            title={data.sound ? 'Mute voice, music & chimes' : 'Unmute voice, music & chimes'}
            onClick={toggleSound}
          >
            <Icon name={data.sound ? 'sound' : 'soundOff'} />
          </button>
          <button
            type="button"
            className="ritual-v3-icon-btn"
            data-tour="tune"
            aria-label="Sound, music and custom affirmations"
            onClick={() => {
              stopAutoFlow();
              setActiveSheet('tune');
            }}
          >
            <Icon name="sliders" />
          </button>
        </div>
      </div>

      {/* Row 2 & 3: Balanced center hero (Larger Pot + Elevated Quote + 5 Dots + Dock) */}
      <div className="ritual-v3-body">
        <div className="ritual-v3-pot">
          <PotIllustration stage={potStage} variant={data.plants.length} repPulse={repPulse} />
        </div>

        <div className="ritual-v3-content">
          <div className="ritual-v3-quote-block">
            <div className="ritual-v3-status-row">{renderStatusPill()}</div>

            {IS_TEST_ENV ? (
              <h2 className="ritual-v3-quote">“{quote}”</h2>
            ) : (
              <motion.h2
                key={quote}
                className="ritual-v3-quote"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={TRANSITIONS.quoteSwap}
              >
                “{quote}”
              </motion.h2>
            )}

            <div className="ritual-v3-subline">
              {!autoFlowActive && !guidedActive ? (
                <div className="ritual-v3-subline-actions">
                  {n === 0 || draft.quoteSource === 'custom' ? (
                    <button
                      type="button"
                      className="ritual-v3-swap"
                      onClick={swapActiveDraftQuote}
                    >
                      <Icon name="refresh" />{' '}
                      {draft.quoteSource === 'custom' ? 'Use curated line' : 'Try another line'}
                    </button>
                  ) : quoteOrigin ? (
                    <span className="small">Rooted in {quoteOrigin.toLowerCase()}</span>
                  ) : null}
                  <span className="ritual-v3-subline-sep" aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    className="ritual-v3-swap"
                    onClick={() => {
                      stopAutoFlow();
                      openModal({ type: 'customAffirmations' });
                    }}
                  >
                    <Icon name="pen" />{' '}
                    {draft.quoteSource === 'custom'
                      ? 'Switch custom line'
                      : 'Use custom affirmation'}
                  </button>
                </div>
              ) : draft.quoteSource === 'custom' ? (
                <span className="small">Your personal affirmation</span>
              ) : quoteOrigin ? (
                <span className="small">Rooted in {quoteOrigin.toLowerCase()}</span>
              ) : (
                <span className="small">
                  {n} / {TOTAL_REPETITIONS} repetitions
                </span>
              )}
            </div>
          </div>

          <div className="ritual-v3-bottom-group">
            <div
              className="ritual-v3-dots"
              aria-label={`Repetition ${repInCurrent} of ${TOTAL_REPETITIONS}`}
            >
              {Array.from({ length: TOTAL_REPETITIONS }, (_, idx) => {
                const isDone = idx < repInCurrent;
                const isActive = idx === repInCurrent && autoFlowActive;
                const isJustCompleted = idx === repInCurrent - 1 && repPulse > 0;
                return IS_TEST_ENV ? (
                  <span
                    key={`${idx}-${isJustCompleted ? repPulse : 'steady'}`}
                    className={`ritual-v3-dot ${isDone ? 'done' : ''} ${isActive ? 'breathing' : ''} ${isJustCompleted ? 'done-pop' : ''}`}
                  >
                    {isDone ? <Icon name="check" /> : idx + 1}
                  </span>
                ) : (
                  <motion.span
                    key={`${idx}-${isJustCompleted ? repPulse : 'steady'}`}
                    className={`ritual-v3-dot ${isDone ? 'done' : ''} ${isActive ? 'breathing' : ''}`}
                    initial={isJustCompleted ? { scale: 0.72 } : false}
                    animate={{ scale: 1 }}
                    transition={SPRINGS.tactile}
                  >
                    {isDone ? <Icon name="check" /> : idx + 1}
                  </motion.span>
                );
              })}
            </div>

            {/* Row 4: Minimal Bottom Action Dock */}
            <div className="ritual-v3-dock" data-tour="autoflow">
            <div className="ritual-v3-mode-switch" role="tablist" aria-label="Practice mode">
              <button
                type="button"
                role="tab"
                aria-selected={isAutoMode}
                className={isAutoMode ? 'active' : undefined}
                onClick={() => handleModeSwitch('auto')}
              >
                {isAutoMode && !IS_TEST_ENV ? (
                  <motion.span
                    layoutId="ritual-mode-pill"
                    className="ritual-mode-pill"
                    aria-hidden="true"
                    transition={SPRINGS.snappy}
                  />
                ) : null}
                <span className="ritual-mode-label">
                  <Icon name="headphones" /> Auto · Listen
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isAutoMode}
                className={!isAutoMode ? 'active' : undefined}
                onClick={() => handleModeSwitch('touch')}
              >
                {!isAutoMode && !IS_TEST_ENV ? (
                  <motion.span
                    layoutId="ritual-mode-pill"
                    className="ritual-mode-pill"
                    aria-hidden="true"
                    transition={SPRINGS.snappy}
                  />
                ) : null}
                <span className="ritual-mode-label">
                  <Icon name="touch" /> Touch Count
                </span>
              </button>
            </div>

            {isAutoMode ? (
              autoFlowActive ? (
                <Button variant="outline" fullWidth onClick={stopAutoFlow}>
                  <Icon name="pause" /> Pause Auto-Flow
                </Button>
              ) : (
                <Button variant="blue" fullWidth onClick={requestAutoFlow}>
                  <Icon name="play" />{' '}
                  {n > 0 && n < TOTAL_REPETITIONS
                    ? `Resume Auto-Flow (${n}/${TOTAL_REPETITIONS})`
                    : 'Start Auto-Flow'}
                </Button>
              )
            ) : (
              <div className="ritual-v3-touch-row">
                <Button fullWidth onClick={countRepetition}>
                  Tap to count · {n} / {TOTAL_REPETITIONS}
                </Button>
                <button
                  type="button"
                  className={`ritual-v3-square-btn ${speakingTts ? 'active' : ''}`}
                  aria-label={speakingTts ? 'Stop audio' : 'Hear calm AI voice once'}
                  aria-pressed={speakingTts}
                  onClick={hearAffirmation}
                >
                  <Icon name="sound" />
                </button>
                <button
                  type="button"
                  className={`ritual-v3-square-btn ${listening ? 'listening' : ''}`}
                  aria-label={listening ? 'Stop listening' : 'Speak affirmation'}
                  aria-pressed={listening}
                  onClick={toggleMic}
                >
                  <Icon name="mic" />
                </button>
              </div>
            )}

            <div
              className={`ritual-v3-whisper ${autoFlowActive ? 'hidden-fade' : ''}`}
              aria-hidden={autoFlowActive}
            >
              {isAutoMode ? (
                <>
                  <span>
                    <Icon name="headphones" /> Headphones
                  </span>
                  <span>
                    <Icon name="moon" /> DND
                  </span>
                  <span>
                    <Icon name="bell" /> Soft crystal chime
                  </span>
                </>
              ) : (
                <span>Read quietly or aloud · Tap once per repetition</span>
              )}
            </div>
          </div>
          </div>
        </div>
      </div>

      <RitualWalkthrough isOpen={showTour} onComplete={completeRitualTour} />

      {/* Slide-up Sheet 1: Intention & Tone */}
      <Modal
        isOpen={activeSheet === 'intention'}
        ariaLabel="Choose intention and tone"
        onClose={() => setActiveSheet(null)}
      >
        <div className="eyebrow">Today’s seed</div>
        <h2 className="mt">Intention &amp; tone</h2>
        <p className="small mt">
          Switch your focus or tone anytime{n > 0 ? ' (applies cleanly to your next line).' : '.'}
        </p>

        <div className="sheet-section">
          <div className="small sheet-label">Focus (5 Kokoro-voiced sets)</div>
          <div className="sheet-pills">
            {INTENTION_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                className={`sheet-pill ${draft.intention === key ? 'active' : ''}`}
                aria-pressed={draft.intention === key}
                onClick={() => updateActiveDraftIntentionTone(key, data.tone)}
              >
                {key}
              </button>
            ))}
          </div>
        </div>

        <div className="sheet-section">
          <div className="small sheet-label">Tone</div>
          <div className="sheet-grid-2">
            {AFFIRMATION_TONES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`sheet-pill ${data.tone === opt.id ? 'active' : ''}`}
                aria-pressed={data.tone === opt.id}
                onClick={() => updateActiveDraftIntentionTone(draft.intention, opt.id)}
              >
                {opt.title.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>
      </Modal>

      {/* Slide-up Sheet 2: Sound, Music, Pace & $2 Custom Affirmations */}
      <Modal
        isOpen={activeSheet === 'tune'}
        ariaLabel="Sound, music and custom affirmations"
        onClose={() => setActiveSheet(null)}
      >
        <div className="eyebrow">Sound &amp; pace</div>
        <h2 className="mt">Music, pause &amp; custom words</h2>

        <div className="sheet-section">
          <div className="small sheet-label">Ambient music (auto-ducks behind AI voice)</div>
          <div className="sheet-pills">
            {BGM_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`sheet-pill ${data.bgm === opt.id ? 'active' : ''}`}
                aria-pressed={data.bgm === opt.id}
                onClick={() => setBgm(opt.id as BgmTrackId)}
              >
                {opt.label.replace(' (by intention)', '')}
              </button>
            ))}
          </div>
        </div>

        <div className="sheet-section">
          <div className="small sheet-label">Auto-Flow mental-repeat pause</div>
          <div className="sheet-grid-3">
            {PAUSE_OPTIONS.map((opt) => (
              <button
                key={opt.seconds}
                type="button"
                className={`sheet-pill ${data.autoPauseSeconds === opt.seconds ? 'active' : ''}`}
                aria-pressed={data.autoPauseSeconds === opt.seconds}
                onClick={() => setAutoPauseSeconds(opt.seconds)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="sheet-toggles">
          <div className="sheet-toggle-row">
            <span>Calm AI coach intro (eyes closed)</span>
            <button
              type="button"
              className={`sheet-toggle ${data.coachIntroEnabled ? 'on' : ''}`}
              aria-pressed={data.coachIntroEnabled}
              onClick={() => setCoachIntroEnabled(!data.coachIntroEnabled)}
            >
              {data.coachIntroEnabled ? 'On' : 'Off'}
            </button>
          </div>
          <div className="sheet-toggle-row">
            <span>Voice, music &amp; crystal chimes</span>
            <button
              type="button"
              className={`sheet-toggle ${data.sound ? 'on' : ''}`}
              aria-pressed={data.sound}
              onClick={toggleSound}
            >
              {data.sound ? 'On' : 'Muted'}
            </button>
          </div>
        </div>

        <div className="sheet-section">
          <Button
            variant="secondary"
            fullWidth
            onClick={() => {
              setActiveSheet(null);
              openModal({ type: 'customAffirmations' });
            }}
          >
            <Icon name="pen" />
            {data.customAffirmationsUnlocked
              ? `My custom affirmations (${data.customAffirmations.length})`
              : 'Custom affirmations · $2'}
          </Button>
          <Button
            variant="outline"
            fullWidth
            onClick={() => {
              setActiveSheet(null);
              replayRitualTour();
            }}
          >
            <Icon name="help" />
            Replay quick screen guide
          </Button>
        </div>

        <details className="sheet-details">
          <summary className="small">Personalize today’s wording (optional)</summary>
          <div className="stack mt">
            <p className="small" style={{ margin: 0 }}>
              Share what’s on your mind to swap in a fitting affirmation line for today.
            </p>
            <label className="field" style={{ margin: 0 }}>
              What’s on your mind? (optional)
              <input
                type="text"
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
              {requestingAi ? 'Preparing words…' : 'Get a fresh affirmation'}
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
      </Modal>
    </div>
  );
}
