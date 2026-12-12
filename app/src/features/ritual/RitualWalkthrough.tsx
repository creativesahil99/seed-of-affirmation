import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../../components/Icons';
import { IS_TEST_ENV } from '../../motion/MotionPrimitives';
import { DURATIONS, EASINGS, SPRINGS, TRANSITIONS } from '../../motion/tokens';

export type WalkthroughTargetId = 'intention' | 'mute' | 'tune' | 'autoflow';

interface WalkthroughStep {
  target: WalkthroughTargetId;
  placement: 'below' | 'above';
  radius: number;
  title: string;
  body: string;
}

const STEPS: readonly WalkthroughStep[] = [
  {
    target: 'intention',
    placement: 'below',
    radius: 999,
    title: 'Switch your focus & tone',
    body: 'Tap here anytime to change your intention or pick Gentle, Warm, Direct, or Bold affirmations.',
  },
  {
    target: 'mute',
    placement: 'below',
    radius: 999,
    title: 'Mute or unmute in one tap',
    body: 'Meditating in a quiet room? Tap this speaker anytime to silence the AI voice, music, and chimes without losing your rhythm.',
  },
  {
    target: 'tune',
    placement: 'below',
    radius: 999,
    title: 'Music, pause pace & your words',
    body: 'Choose ambient music, adjust your mental-repeat pause (3s–6s), toggle the eyes-closed coach, or write custom affirmations.',
  },
  {
    target: 'autoflow',
    placement: 'above',
    radius: 18,
    title: 'Auto-Flow or Touch Count',
    body: 'Start Auto-Flow to hear the calm AI voice and repeat in your mind as soft crystal chimes count 1 to 5 — or switch to Touch Count to tap yourself.',
  },
];

interface TargetRect {
  left: number;
  top: number;
  width: number;
  height: number;
  bottom: number;
  centerX: number;
}

export function RitualWalkthrough({
  isOpen,
  onComplete,
}: {
  isOpen: boolean;
  onComplete: () => void;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 390,
    height: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));

  const step = STEPS[stepIndex] ?? STEPS[0];

  const measure = useCallback(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });
    const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      setRect(null);
      return;
    }
    setRect({
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
      bottom: r.bottom,
      centerX: r.left + r.width / 2,
    });
  }, [step.target]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    measure();
    const raf = window.requestAnimationFrame(measure);
    const settleTimer = window.setTimeout(measure, 280);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(settleTimer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [isOpen, measure]);

  useEffect(() => {
    if (!isOpen) {
      setStepIndex(0);
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onComplete]);

  const isLast = stepIndex === STEPS.length - 1;
  const margin = 14;
  const cardWidth = Math.min(312, Math.max(248, viewport.width - margin * 2));

  let cardStyle: React.CSSProperties;
  let arrowLeft = cardWidth / 2;

  if (rect) {
    const rawLeft = rect.centerX - cardWidth / 2;
    const clampedLeft = Math.max(margin, Math.min(viewport.width - cardWidth - margin, rawLeft));
    arrowLeft = Math.max(22, Math.min(cardWidth - 22, rect.centerX - clampedLeft));

    if (step.placement === 'below') {
      cardStyle = {
        width: `${cardWidth}px`,
        left: `${clampedLeft}px`,
        top: `${Math.min(viewport.height - 210, rect.bottom + 14)}px`,
      };
    } else {
      cardStyle = {
        width: `${cardWidth}px`,
        left: `${clampedLeft}px`,
        bottom: `${Math.max(16, viewport.height - rect.top + 14)}px`,
      };
    }
  } else {
    cardStyle = {
      width: `${cardWidth}px`,
      left: '50%',
      top: '84px',
      transform: 'translateX(-50%)',
    };
  }

  const spotlightPad = step.placement === 'above' ? 6 : 5;

  if (IS_TEST_ENV) {
    if (!isOpen) return null;
    const testLayer = (
      <div
        className="tour-layer"
        role="dialog"
        aria-modal="false"
        aria-label="Quick ritual walkthrough"
        data-testid="ritual-walkthrough"
      >
        <div
          className={rect ? 'tour-scrim' : 'tour-scrim fallback'}
          onClick={onComplete}
          aria-hidden="true"
        />
        {rect ? (
          <div
            className="tour-spotlight"
            aria-hidden="true"
            style={{
              left: `${rect.left - spotlightPad}px`,
              top: `${rect.top - spotlightPad}px`,
              width: `${rect.width + spotlightPad * 2}px`,
              height: `${rect.height + spotlightPad * 2}px`,
              borderRadius: `${step.radius}px`,
            }}
          />
        ) : null}
        <div className={`tour-card tour-${step.placement}`} style={cardStyle}>
          {rect ? (
            <span className="tour-caret" aria-hidden="true" style={{ left: `${arrowLeft}px` }} />
          ) : null}
          <div className="tour-head">
            <span className="tour-step-pill">
              Step {stepIndex + 1} of {STEPS.length}
            </span>
            <button
              type="button"
              className="tour-close-btn"
              aria-label="Close walkthrough"
              onClick={onComplete}
            >
              <Icon name="close" />
            </button>
          </div>
          <h3 className="tour-title">{step.title}</h3>
          <p className="tour-body">{step.body}</p>
          <div className="tour-foot">
            <div className="tour-dots" aria-hidden="true">
              {STEPS.map((s, idx) => (
                <i key={s.target} className={idx === stepIndex ? 'active' : undefined} />
              ))}
            </div>
            <div className="tour-actions">
              <button type="button" className="tour-skip" onClick={onComplete}>
                Skip
              </button>
              <button
                type="button"
                className="tour-next"
                onClick={() => {
                  if (isLast) onComplete();
                  else setStepIndex((idx) => idx + 1);
                }}
              >
                {isLast ? 'Got it' : 'Next'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
    return typeof document !== 'undefined' ? createPortal(testLayer, document.body) : testLayer;
  }

  const animatedLayer = (
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          key="tour-layer"
          className="tour-layer"
          role="dialog"
          aria-modal="false"
          aria-label="Quick ritual walkthrough"
          data-testid="ritual-walkthrough"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={TRANSITIONS.backdrop}
        >
          <div
            className={rect ? 'tour-scrim' : 'tour-scrim fallback'}
            onClick={onComplete}
            aria-hidden="true"
          />

          {rect ? (
            <motion.div
              className="tour-spotlight"
              aria-hidden="true"
              initial={false}
              animate={{
                left: rect.left - spotlightPad,
                top: rect.top - spotlightPad,
                width: rect.width + spotlightPad * 2,
                height: rect.height + spotlightPad * 2,
                borderRadius: step.radius,
              }}
              transition={SPRINGS.gentle}
            />
          ) : null}

          <motion.div
            key={step.target}
            className={`tour-card tour-${step.placement}`}
            style={cardStyle}
            initial={{
              opacity: 0,
              y: step.placement === 'below' ? 8 : -8,
              scale: 0.97,
            }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: DURATIONS.fast, ease: EASINGS.editorial }}
          >
            {rect ? (
              <span
                className="tour-caret"
                aria-hidden="true"
                style={{ left: `${arrowLeft}px` }}
              />
            ) : null}

            <div className="tour-head">
              <span className="tour-step-pill">
                Step {stepIndex + 1} of {STEPS.length}
              </span>
              <button
                type="button"
                className="tour-close-btn"
                aria-label="Close walkthrough"
                onClick={onComplete}
              >
                <Icon name="close" />
              </button>
            </div>

            <h3 className="tour-title">{step.title}</h3>
            <p className="tour-body">{step.body}</p>

            <div className="tour-foot">
              <div className="tour-dots" aria-hidden="true">
                {STEPS.map((s, idx) => (
                  <i key={s.target} className={idx === stepIndex ? 'active' : undefined} />
                ))}
              </div>

              <div className="tour-actions">
                <button type="button" className="tour-skip" onClick={onComplete}>
                  Skip
                </button>
                <button
                  type="button"
                  className="tour-next"
                  onClick={() => {
                    if (isLast) {
                      onComplete();
                    } else {
                      setStepIndex((idx) => idx + 1);
                    }
                  }}
                >
                  {isLast ? 'Got it' : 'Next'}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );

  return typeof document !== 'undefined' ? createPortal(animatedLayer, document.body) : animatedLayer;
}
