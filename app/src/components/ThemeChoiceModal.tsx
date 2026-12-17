import { Modal } from './Modal';
import type { ThemePreference } from '../domain/types';
import { IS_TEST_ENV } from '../motion/MotionPrimitives';
import { useAppStore } from '../store/useAppStore';

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  desc: string;
}> = [
  { value: 'light', label: 'Light', desc: 'Warm botanical cream' },
  { value: 'dark', label: 'Dark', desc: 'Calm midnight forest' },
  { value: 'system', label: 'Device', desc: 'Follow phone setting' },
];

/**
 * One-time welcome appearance prompt so users can pick Light, Dark, or Device theme
 * without cluttering the main UI with a persistent theme switch.
 */
export function ThemeChoiceModal() {
  const view = useAppStore((s) => s.view);
  const modal = useAppStore((s) => s.modal);
  const theme = useAppStore((s) => s.data.theme);
  const themeChoiceSeen = useAppStore((s) => s.data.themeChoiceSeen);
  const onboardingCompleted = useAppStore((s) => s.data.onboardingCompleted);
  const dismissThemeChoice = useAppStore((s) => s.dismissThemeChoice);

  // Never interrupt tests, onboarding, planting/celebration, or another open dialog
  const shouldShow =
    !IS_TEST_ENV &&
    !themeChoiceSeen &&
    onboardingCompleted &&
    !modal &&
    (view === 'garden' || view === 'profile' || view === 'growth');

  if (!shouldShow) return null;

  return (
    <Modal
      isOpen={shouldShow}
      ariaLabel="Choose app appearance"
      onClose={() => dismissThemeChoice()}
    >
      <div className="eyebrow">Appearance</div>
      <h2 className="mt">Choose your look</h2>
      <p className="small mt">
        Pick Light, Dark, or match your phone. You can always change this later in{' '}
        <strong>Me → Appearance</strong>.
      </p>

      <div className="theme-choice-grid mt" role="radiogroup" aria-label="Theme preference">
        {THEME_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={theme === opt.value}
            className={`theme-choice-card ${theme === opt.value ? 'active' : ''}`}
            onClick={() => dismissThemeChoice(opt.value)}
          >
            <span className={`theme-swatch swatch-${opt.value}`} aria-hidden="true">
              <span className="theme-swatch-card" />
              <span className="theme-swatch-dot" />
            </span>
            <strong>{opt.label}</strong>
            <small>{opt.desc}</small>
          </button>
        ))}
      </div>
    </Modal>
  );
}
