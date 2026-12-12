import { useEffect, useState } from 'react';

interface BrandPreloaderProps {
  ready: boolean;
  motionEnabled: boolean;
  forceVisible?: boolean;
}

const MIN_SPLASH_MS = 2250;
const FADE_DURATION_MS = 350;

export function BrandPreloader({
  ready,
  motionEnabled,
  forceVisible = false,
}: BrandPreloaderProps) {
  const isTestEnv = import.meta.env.MODE === 'test' && !forceVisible;
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>(
    isTestEnv && ready ? 'done' : 'visible'
  );
  const [minElapsed, setMinElapsed] = useState(isTestEnv);
  const [progress, setProgress] = useState(isTestEnv ? 100 : 12);

  useEffect(() => {
    if (forceVisible) {
      setPhase('visible');
      setProgress(68);
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (isTestEnv || !motionEnabled || prefersReduced) {
      setMinElapsed(true);
      setProgress(100);
      return;
    }

    const t1 = window.setTimeout(() => setProgress(44), 380);
    const t2 = window.setTimeout(() => setProgress(76), 1150);
    const t3 = window.setTimeout(() => setProgress(94), 1800);
    const minTimer = window.setTimeout(() => {
      setMinElapsed(true);
    }, MIN_SPLASH_MS);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(minTimer);
    };
  }, [forceVisible, isTestEnv, motionEnabled]);

  useEffect(() => {
    if (forceVisible) return;
    if (!ready || !minElapsed) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (isTestEnv || !motionEnabled || prefersReduced) {
      setPhase('done');
      return;
    }

    setProgress(100);
    const fadeTimer = window.setTimeout(() => setPhase('fading'), 140);
    const doneTimer = window.setTimeout(() => setPhase('done'), 140 + FADE_DURATION_MS);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [ready, minElapsed, motionEnabled, forceVisible, isTestEnv]);

  if (phase === 'done') return null;

  const statusText =
    progress < 70
      ? 'Preparing your little garden…'
      : progress < 100
        ? 'Warming up voice & ambience…'
        : 'Ready for a quiet moment';

  return (
    <div
      className={`brand-preloader ${phase === 'fading' ? 'fading' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Preparing Seed of Affirmation"
      data-testid="brand-preloader"
    >
      <div className="preloader-stage">
        <div className="preloader-halo" aria-hidden="true">
          <span className="preloader-ring" />
          <svg
            className="preloader-flower"
            viewBox="-44 -96 88 106"
            aria-hidden="true"
          >
            <ellipse className="pl-shadow" rx="18" ry="4.5" cy="2" fill="#487a3d" opacity="0.18" />
            <path
              className="pl-stem"
              d="M0 0 Q-2 -26 0 -52"
              stroke="#267c4e"
              strokeWidth="4.5"
              strokeLinecap="round"
              fill="none"
            />
            <path
              className="pl-leaf pl-leaf-l"
              d="M0 -14 Q-24 -11 -26 -30 Q-6 -36 0 -14Z"
              fill="#51a467"
            />
            <path
              className="pl-leaf pl-leaf-r"
              d="M0 -26 Q6 -45 26 -42 Q25 -25 0 -26Z"
              fill="#2f8654"
            />
            <g className="pl-bloom">
              {[0, 60, 120, 180, 240, 300].map((angle) => (
                <ellipse
                  key={angle}
                  cy="-66"
                  rx="9.5"
                  ry="15"
                  transform={`rotate(${angle} 0 -52)`}
                  fill="#ef5680"
                />
              ))}
              <circle cy="-52" r="10.5" fill="#ffda59" />
            </g>
          </svg>
        </div>

        <div className="preloader-copy">
          <div className="preloader-title">seed of affirmation</div>
          <div className="preloader-tagline">Speak it. Grow it. Plant it.</div>
        </div>

        <div className="preloader-loader">
          <div
            className="preloader-track"
            role="progressbar"
            aria-label="Loading Seed of Affirmation"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <span className="preloader-fill" style={{ width: `${progress}%` }} />
          </div>
          <span className="preloader-status">{statusText}</span>
        </div>
      </div>
    </div>
  );
}
