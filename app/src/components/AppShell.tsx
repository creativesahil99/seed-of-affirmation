import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { formatDisplayDate, getEffectiveDate } from '../domain/calendar';
import { resolveEffectiveLighting } from '../domain/garden';
import type { AppView } from '../domain/types';
import { IS_TEST_ENV } from '../motion/MotionPrimitives';
import { DURATIONS, EASINGS, SPRINGS } from '../motion/tokens';
import { createHapticsAdapter } from '../services/native/nativeHapticsAdapter';
import { useAppStore } from '../store/useAppStore';
import { Icon, type IconName } from './Icons';
import { Logo } from './Logo';
import { useMobileNavScroll } from './useMobileNavScroll';

const navHaptics = createHapticsAdapter();
const SCROLLABLE_NAV_VIEWS = new Set<AppView>(['garden', 'growth', 'profile', 'expand']);

interface NavItem {
  view: AppView;
  desktopLabel: string;
  mobileLabel: string;
  icon: IconName;
}

const NAV_ITEMS: readonly NavItem[] = [
  { view: 'garden', desktopLabel: 'My garden', mobileLabel: 'Garden', icon: 'garden' },
  { view: 'ritual', desktopLabel: 'Affirmations', mobileLabel: 'Today', icon: 'spark' },
  { view: 'growth', desktopLabel: 'My growth', mobileLabel: 'Growth', icon: 'calendar' },
  { view: 'profile', desktopLabel: 'My space', mobileLabel: 'Me', icon: 'user' },
];

function isNavActive(currentView: AppView, itemView: AppView): boolean {
  if (currentView === itemView) return true;
  if (
    itemView === 'ritual' &&
    (currentView === 'intention' || currentView === 'bloom' || currentView === 'planting')
  ) {
    return true;
  }
  return false;
}

export function AppShell({
  children,
  footer,
}: {
  children: ReactNode;
  footer?: ReactNode;
}) {
  const view = useAppStore((s) => s.view);
  const modal = useAppStore((s) => s.modal);
  const motionEnabled = useAppStore((s) => s.data.motion);
  const lighting = useAppStore((s) => s.data.lighting);
  const clockTick = useAppStore((s) => s.clockTick);
  const offset = useAppStore((s) => s.data.offset);
  const navigate = useAppStore((s) => s.navigate);
  const beginRitual = useAppStore((s) => s.beginRitual);

  const { navHidden } = useMobileNavScroll(
    SCROLLABLE_NAV_VIEWS.has(view) && !modal,
    view
  );

  void clockTick;
  const effectiveLighting = resolveEffectiveLighting(lighting);
  const effectiveDate = getEffectiveDate(import.meta.env.DEV ? offset : 0, 0);
  const dateLabel = formatDisplayDate(effectiveDate);

  const handleNavClick = (target: AppView) => {
    if (!isNavActive(view, target)) {
      navHaptics.trigger('repetition', motionEnabled);
    }
    if (target === 'ritual') {
      beginRitual(false);
    } else {
      navigate(target);
    }
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <Logo />
        <nav className="nav" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(view, item.view);
            return (
              <button
                key={item.view}
                type="button"
                className={active ? 'active' : undefined}
                aria-current={active ? 'page' : undefined}
                onClick={() => handleNavClick(item.view)}
              >
                {active && !IS_TEST_ENV ? (
                  <motion.span
                    layoutId="desktop-nav-pill"
                    className="nav-active-pill"
                    aria-hidden="true"
                    transition={SPRINGS.snappy}
                  />
                ) : null}
                <span className="nav-item-content">
                  <Icon name={item.icon} />
                  <span>{item.desktopLabel}</span>
                </span>
              </button>
            );
          })}
        </nav>
        <div className="side-note">
          <b>Small steps count.</b>
          <br />
          Growth is not a race.
          <br />
          <br />
          Seed of Affirmation
        </div>
      </aside>

      <main
        className={`main ${view === 'ritual' ? 'main-ritual' : ''} ${view === 'welcome' ? 'main-welcome' : ''} ${view === 'bloom' ? 'main-bloom' : ''}`}
      >
        <header className={`topbar ${view === 'ritual' ? 'topbar-ritual' : ''}`}>
          <div className="mobile-logo">
            <Logo />
          </div>
          <span className="desktop-crumb small">A space for your own pace.</span>
          <span className="tag">
            <Icon name={effectiveLighting === 'night' ? 'moon' : 'sun'} /> {dateLabel}
          </span>
        </header>

        {IS_TEST_ENV ? (
          <div key={view} className="view-reveal">
            {children}
          </div>
        ) : (
          <motion.div
            key={view}
            className="view-reveal"
            initial={view === 'ritual' ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={view === 'ritual' ? { opacity: 1 } : { opacity: 1, y: 0 }}
            transition={{ duration: DURATIONS.fast, ease: EASINGS.editorial }}
          >
            {children}
          </motion.div>
        )}
        {footer}
      </main>

      {view !== 'welcome' ? (
        <nav
          className={`mobile-nav ${navHidden ? 'mobile-nav-hidden' : ''}`}
          aria-label="Mobile navigation"
          data-hidden={navHidden ? 'true' : 'false'}
        >
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(view, item.view);
            return (
              <button
                key={item.view}
                type="button"
                className={active ? 'active' : undefined}
                aria-current={active ? 'page' : undefined}
                onClick={() => handleNavClick(item.view)}
              >
                {active && !IS_TEST_ENV ? (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    className="mobile-nav-pill"
                    aria-hidden="true"
                    transition={{ type: 'spring', stiffness: 540, damping: 38, mass: 0.75 }}
                  />
                ) : null}
                <span className="mobile-nav-icon-wrap">
                  <Icon name={item.icon} />
                </span>
                <span className="mobile-nav-label">{item.mobileLabel}</span>
              </button>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}
