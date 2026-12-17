import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { IS_TEST_ENV } from '../../motion/MotionPrimitives';
import { DURATIONS, EASINGS } from '../../motion/tokens';
import { createWebSoundAdapter, type SoundAdapter } from '../../services/audio/soundAdapter';
import {
  AFFIRMATION_TONES,
  getAffirmationOrigin,
  getCuratedAffirmationAudioUrl,
  getGroundedAffirmationsFor,
  INTENTION_KEYS,
} from '../../domain/affirmations';
import { getEffectiveDateKey } from '../../domain/calendar';
import { pickDailyAffirmation } from '../../domain/ritual';
import type { AffirmationTone, IntentionKey, RitualMode } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import {
  FocusNurtureVisual,
  PracticeModeVisual,
  SeedInviteVisual,
  SplashFlowerHero,
  ToneCadenceVisual,
} from './OnboardingVisuals';

type OnboardingStep = 0 | 1 | 2 | 3 | 4 | 5 | 6;

function formatClock12(hhmm: string): { clock: string; period: string; full: string } {
  const [rawH, rawM] = hhmm.split(':');
  const h = Number(rawH);
  const m = rawM ?? '30';
  if (Number.isNaN(h)) return { clock: '8:30', period: 'AM', full: '8:30 AM' };
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return { clock: `${h12}:${m}`, period, full: `${h12}:${m} ${period}` };
}

export function WelcomeScreen() {
  const data = useAppStore((s) => s.data);
  const speakingTts = useAppStore((s) => s.speakingTts);
  const beginRitual = useAppStore((s) => s.beginRitual);
  const completeOnboarding = useAppStore((s) => s.completeOnboarding);
  const previewVoiceText = useAppStore((s) => s.previewVoiceText);
  const stopTts = useAppStore((s) => s.stopTts);
  const toggleSound = useAppStore((s) => s.toggleSound);

  const [step, setStep] = useState<OnboardingStep>(0);
  const [stepDir, setStepDir] = useState<1 | -1>(1);
  const goToStep = (next: OnboardingStep) => {
    setStepDir(next >= step ? 1 : -1);
    setStep(next);
  };
  const [displayName, setDisplayName] = useState(data.displayName || data.profile?.name || '');
  const [intention, setIntention] = useState<IntentionKey>(data.intention);
  const [tone, setTone] = useState<AffirmationTone>(data.tone);
  const [preferredMode, setPreferredMode] = useState<RitualMode>(data.preferredMode);
  const [reminderTime, setReminderTime] = useState(data.reminder || '08:30');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [welcomeBirdsOn, setWelcomeBirdsOn] = useState(false);
  const welcomeSoundRef = useRef<SoundAdapter | null>(null);

  const toggleWelcomeBirds = () => {
    if (!welcomeSoundRef.current) {
      welcomeSoundRef.current = createWebSoundAdapter();
    }
    if (welcomeBirdsOn) {
      welcomeSoundRef.current.setBgm?.({ active: false, url: null });
      setWelcomeBirdsOn(false);
    } else {
      welcomeSoundRef.current.setBgm?.({ active: true, url: '/audio/bgm/bgm-birds-nature.mp3' });
      setWelcomeBirdsOn(true);
    }
  };

  useEffect(() => {
    return () => {
      welcomeSoundRef.current?.setBgm?.({ active: false, url: null });
    };
  }, []);

  useEffect(() => {
    if (step !== 3) {
      stopTts();
    }
    return () => {
      stopTts();
    };
  }, [step, stopTts]);

  const todayKey = getEffectiveDateKey(import.meta.env.DEV ? data.offset : 0, 0);
  // Prefer a studio Kokoro-voiced line for the active (intention, tone) so voice previews sound consistently warm
  const toneMatches = getGroundedAffirmationsFor(intention, tone).filter((a) => a.tone === tone);
  const previewQuote =
    toneMatches[0]?.text ?? pickDailyAffirmation(intention, todayKey, 0, tone);
  const quoteOrigin = getAffirmationOrigin(previewQuote);
  const hasVoiceClip = Boolean(getCuratedAffirmationAudioUrl(previewQuote));
  const cleanName = displayName.trim();
  const greetingName = cleanName || 'friend';
  const toneLabel = AFFIRMATION_TONES.find((t) => t.id === tone)?.title ?? 'Gentle & Grounding';
  const clockDisplay = formatClock12(reminderTime);
  const reminderHour = Number(reminderTime.split(':')[0] ?? 8);
  const isEveningReminder = !Number.isNaN(reminderHour) && (reminderHour >= 18 || reminderHour < 5);

  const handleFinish = (enableReminder = reminderEnabled) => {
    completeOnboarding({
      displayName: cleanName,
      intention,
      tone,
      preferredMode,
      reminder: enableReminder ? reminderTime : '',
    });
  };

  if (step === 0) {
    return (
      <section className="welcome">
        <div className="copy welcome-copy-card">
          <div className="eyebrow">A quiet moment for you</div>
          <h1>
            Good things
            <br />
            grow within.
          </h1>
          <p>
            One grounded affirmation, five calm moments, and a living garden that grows with you
            day by day.
          </p>
          <div className="welcome-actions">
            <Button variant="blue" onClick={() => goToStep(1)}>
              Plant my first seed <Icon name="arrow" />
            </Button>
            <Button variant="text" onClick={() => beginRitual(false)}>
              Skip setup
            </Button>
          </div>
          <p className="small mt">Your first 30-plant garden is free. No account needed.</p>
        </div>
        <div className="welcome-art">
          <button
            type="button"
            className={`welcome-sound-btn ${welcomeBirdsOn ? 'active' : ''}`}
            aria-label={
              welcomeBirdsOn
                ? 'Mute welcome birds & nature sound'
                : 'Play gentle birds & nature welcome sound'
            }
            aria-pressed={welcomeBirdsOn}
            title={welcomeBirdsOn ? 'Birds & Nature playing (tap to mute)' : 'Play Birds & Nature ambience'}
            onClick={toggleWelcomeBirds}
          >
            <Icon name={welcomeBirdsOn ? 'sound' : 'soundOff'} />
          </button>
          <SplashFlowerHero />
        </div>
      </section>
    );
  }

  return (
    <section className="onboarding-shell" aria-label="Quick ritual setup">
      <div className="onboarding-topbar">
        <button
          type="button"
          className="onboarding-back"
          aria-label="Previous step"
          onClick={() => goToStep(Math.max(0, step - 1) as OnboardingStep)}
        >
          ← Back
        </button>

        {step <= 5 ? (
          <div
            className="onboarding-progress"
            role="progressbar"
            aria-label="Setup progress"
            aria-valuemin={1}
            aria-valuemax={5}
            aria-valuenow={step}
          >
            {[1, 2, 3, 4, 5].map((idx) => (
              <i key={idx} className={idx <= step ? 'done' : undefined} />
            ))}
          </div>
        ) : (
          <span className="eyebrow" style={{ margin: 0 }}>
            Ready
          </span>
        )}

        <button
          type="button"
          className="onboarding-skip"
          onClick={() => beginRitual(false)}
        >
          Skip
        </button>
      </div>

      {step === 1 ? (
        <motion.div
          key="ob-step-1"
          className="onboarding-stage"
          initial={IS_TEST_ENV ? false : { opacity: 0, x: stepDir * 18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: DURATIONS.base, ease: EASINGS.editorial }}
        >
          <div className="onboarding-pot-wrap">
            <SeedInviteVisual />
          </div>
          <div className="card onboarding-card">
            <div className="onboarding-head">
              <div className="eyebrow">Question 1 of 5</div>
              <h2>What should we call you?</h2>
              <p className="small">
                Used softly for greetings and reminders. Stored only on your device.
              </p>
            </div>
            <label className="field" htmlFor="onboarding-name-input">
              First name (optional)
              <input
                id="onboarding-name-input"
                type="text"
                maxLength={24}
                placeholder="e.g. Sahil"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    goToStep(2);
                  }
                }}
              />
            </label>
            <Button variant="blue" fullWidth onClick={() => goToStep(2)}>
              Continue <Icon name="arrow" />
            </Button>
          </div>
        </motion.div>
      ) : null}

      {step === 2 ? (
        <motion.div
          key="ob-step-2"
          className="onboarding-stage"
          initial={IS_TEST_ENV ? false : { opacity: 0, x: stepDir * 18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: DURATIONS.base, ease: EASINGS.editorial }}
        >
          <FocusNurtureVisual intention={intention} />
          <div className="card onboarding-card">
            <div className="onboarding-head">
              <div className="eyebrow">Question 2 of 5</div>
              <h2>What would you like to nurture, {greetingName}?</h2>
              <p className="small">
                Every category includes calm AI-voiced affirmations. You can switch any day.
              </p>
            </div>
            <div className="onboarding-options" role="radiogroup" aria-label="Choose an intention">
              {INTENTION_KEYS.map((key) => {
                const active = intention === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`onboarding-option ${active ? 'active' : ''}`}
                    onClick={() => setIntention(key)}
                  >
                    <span className="onboarding-option-title">{key}</span>
                    <span className={`onboarding-radio ${active ? 'active' : ''}`} aria-hidden="true">
                      {active ? <Icon name="check" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
            <Button variant="blue" fullWidth onClick={() => goToStep(3)}>
              Continue <Icon name="arrow" />
            </Button>
          </div>
        </motion.div>
      ) : null}

      {step === 3 ? (
        <motion.div
          key="ob-step-3"
          className="onboarding-stage"
          initial={IS_TEST_ENV ? false : { opacity: 0, x: stepDir * 18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: DURATIONS.base, ease: EASINGS.editorial }}
        >
          <div className="card onboarding-card">
            <div className="onboarding-head">
              <div className="eyebrow">Question 3 of 5</div>
              <h2>What tone feels best to you?</h2>
              <p className="small">Shapes how your {intention.toLowerCase()} affirmations read.</p>
            </div>

            <ToneCadenceVisual
              tone={tone}
              isPlaying={speakingTts && !previewMuted}
              isMuted={previewMuted}
              onTogglePlay={() => {
                if (speakingTts) {
                  stopTts();
                  return;
                }
                if (previewMuted) {
                  setPreviewMuted(false);
                }
                if (!data.sound) {
                  toggleSound();
                }
                previewVoiceText(previewQuote);
              }}
              onToggleMute={() => {
                const nextMuted = !previewMuted;
                setPreviewMuted(nextMuted);
                if (nextMuted) {
                  stopTts();
                  if (data.sound) toggleSound();
                } else if (!data.sound) {
                  toggleSound();
                }
              }}
            />

            <div className="onboarding-options" role="radiogroup" aria-label="Choose affirmation tone">
              {AFFIRMATION_TONES.map((opt) => {
                const active = tone === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`onboarding-option stacked ${active ? 'active' : ''}`}
                    onClick={() => {
                      setTone(opt.id);
                      if (speakingTts && !previewMuted) {
                        const nextMatches = getGroundedAffirmationsFor(intention, opt.id).filter(
                          (a) => a.tone === opt.id
                        );
                        const nextQuote =
                          nextMatches[0]?.text ??
                          pickDailyAffirmation(intention, todayKey, 0, opt.id);
                        previewVoiceText(nextQuote);
                      }
                    }}
                  >
                    <div className="between" style={{ width: '100%' }}>
                      <span className="onboarding-option-title">{opt.title}</span>
                      <span className={`onboarding-radio ${active ? 'active' : ''}`} aria-hidden="true">
                        {active ? <Icon name="check" /> : null}
                      </span>
                    </div>
                    <span className="small">{opt.description}</span>
                  </button>
                );
              })}
            </div>

            <div className="onboarding-preview-quote" data-testid="onboarding-tone-preview">
              <div className="onboarding-preview-meta">
                <Icon name="sound" />
                <span>{hasVoiceClip ? 'Calm AI voice ready' : 'Grounded reflection'}</span>
                {quoteOrigin ? <span>· {quoteOrigin}</span> : null}
              </div>
              <p className="onboarding-preview-line">“{previewQuote}”</p>
            </div>

            <Button variant="blue" fullWidth onClick={() => goToStep(4)}>
              Continue <Icon name="arrow" />
            </Button>
          </div>
        </motion.div>
      ) : null}

      {step === 4 ? (
        <motion.div
          key="ob-step-4"
          className="onboarding-stage"
          initial={IS_TEST_ENV ? false : { opacity: 0, x: stepDir * 18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: DURATIONS.base, ease: EASINGS.editorial }}
        >
          <PracticeModeVisual mode={preferredMode} />
          <div className="card onboarding-card">
            <div className="onboarding-head">
              <div className="eyebrow">Question 4 of 5</div>
              <h2>How do you prefer to practice?</h2>
              <p className="small">Switch freely between both modes anytime during your ritual.</p>
            </div>

            <div className="onboarding-options" role="radiogroup" aria-label="Preferred practice mode">
              <button
                type="button"
                role="radio"
                aria-checked={preferredMode === 'auto'}
                className={`onboarding-option stacked ${preferredMode === 'auto' ? 'active' : ''}`}
                onClick={() => setPreferredMode('auto')}
              >
                <div className="between" style={{ width: '100%' }}>
                  <span className="onboarding-option-title with-icon">
                    <Icon name="headphones" /> Auto · Listen
                  </span>
                  <span className="onboarding-badge green">Hands-free</span>
                </div>
                <span className="small">
                  Close your eyes. Calm AI voice reads the line, pauses while you repeat in mind, and
                  chimes softly to count 1→5 automatically.
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={preferredMode === 'touch'}
                className={`onboarding-option stacked ${preferredMode === 'touch' ? 'active' : ''}`}
                onClick={() => setPreferredMode('touch')}
              >
                <div className="between" style={{ width: '100%' }}>
                  <span className="onboarding-option-title with-icon">
                    <Icon name="touch" /> Touch to Count
                  </span>
                  <span className="onboarding-badge">Own pace</span>
                </div>
                <span className="small">
                  Read quietly or speak aloud at your own rhythm, tapping once after each repetition
                  to grow your flower 1→5.
                </span>
              </button>
            </div>

            <Button variant="blue" fullWidth onClick={() => goToStep(5)}>
              Continue <Icon name="arrow" />
            </Button>
          </div>
        </motion.div>
      ) : null}

      {step === 5 ? (
        <motion.div
          key="ob-step-5"
          className="onboarding-stage"
          initial={IS_TEST_ENV ? false : { opacity: 0, x: stepDir * 18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: DURATIONS.base, ease: EASINGS.editorial }}
        >
          <div className="card onboarding-card">
            <div className="onboarding-head">
              <div className="eyebrow">Question 5 of 5</div>
              <h2>One calm daily nudge?</h2>
              <p className="small">
                Preview how your Lock Screen reminder gently arrives — zero spam, zero guilt.
              </p>
            </div>

            <div
              className={`lockscreen-preview ${isEveningReminder ? 'evening' : 'morning'}`}
              aria-label="Lock screen reminder preview"
            >
              <div className="lockscreen-sky-badge" aria-hidden="true">
                <Icon name={isEveningReminder ? 'moon' : 'sun'} />
                <span>{isEveningReminder ? 'Evening calm' : 'Morning light'}</span>
              </div>
              <div className="lockscreen-clock">{clockDisplay.clock}</div>
              <div key={reminderTime} className="lockscreen-card lockscreen-card-animated">
                <div className="between">
                  <span className="lockscreen-app">
                    <span className="lockscreen-pulse-icon" aria-hidden="true">
                      <Icon name="garden" />
                    </span>
                    Seed of Affirmation
                  </span>
                  <span className="small">now</span>
                </div>
                <div className="lockscreen-title">
                  Your quiet minute, {greetingName}
                </div>
                <div className="lockscreen-body">“{previewQuote}”</div>
              </div>
            </div>

          <div className="onboarding-time-row">
            <div className="onboarding-time-label">
              <span className="onboarding-time-icon" aria-hidden="true">
                <Icon name="bell" />
              </span>
              <div>
                <span className="small" style={{ display: 'block' }}>
                  Daily reminder
                </span>
                <strong>{clockDisplay.full}</strong>
              </div>
            </div>
            <input
              type="time"
              aria-label="Daily reminder time"
              value={reminderTime}
              onChange={(e) => {
                setReminderTime(e.target.value || '08:30');
                setReminderEnabled(true);
              }}
            />
          </div>

          <div className="stack">
            <Button
              variant="blue"
              fullWidth
              onClick={() => {
                setReminderEnabled(true);
                goToStep(6);
              }}
            >
              Save reminder &amp; continue
            </Button>
              <Button
                variant="text"
                fullWidth
                onClick={() => {
                  setReminderEnabled(false);
                  goToStep(6);
                }}
              >
                Maybe later
              </Button>
            </div>
          </div>
        </motion.div>
      ) : null}

      {step === 6 ? (
        <motion.div
          key="ob-step-6"
          className="card onboarding-card"
          initial={IS_TEST_ENV ? false : { opacity: 0, scale: 0.98, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: DURATIONS.base, ease: EASINGS.editorial }}
        >
          <div className="center">
            <div className="eyebrow">Your seed is ready</div>
            <h2 className="mt">Welcome, {greetingName}.</h2>
          </div>

          <div className="onboarding-summary">
            <div className="onboarding-summary-row">
              <span className="small">Focus &amp; tone</span>
              <strong>
                {intention} · {toneLabel.split(' ')[0]}
              </strong>
            </div>
            <div className="onboarding-summary-row">
              <span className="small">Practice mode</span>
              <strong>
                {preferredMode === 'auto' ? 'Auto · Listen (hands-free)' : 'Touch to Count (1→5)'}
              </strong>
            </div>
            <div className="onboarding-summary-row">
              <span className="small">Daily nudge</span>
              <strong>{reminderEnabled ? clockDisplay.full : 'Off for now'}</strong>
            </div>
          </div>

          <div className="onboarding-preview-quote">
            <div className="onboarding-preview-meta">
              <Icon name="spark" />
              <span>Today’s first seed</span>
            </div>
            <p className="onboarding-preview-line">“{previewQuote}”</p>
          </div>

          <div className="stack">
            <Button variant="blue" fullWidth onClick={() => handleFinish(reminderEnabled)}>
              Begin my first ritual <Icon name="arrow" />
            </Button>
            <p className="small center" style={{ margin: 0 }}>
              About 1 minute · 30 free garden spaces · Zero signup needed
            </p>
          </div>
        </motion.div>
      ) : null}
    </section>
  );
}
