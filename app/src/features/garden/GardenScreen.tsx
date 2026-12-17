import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import { getEffectiveDateKey } from '../../domain/calendar';
import {
  clampLandIndex,
  GARDEN_CAPACITY_PER_LAND,
  getGardenStageLabel,
  getMaxLandIndex,
  getPlantsForLand,
  isGardenThirsty,
  resolveEffectiveLighting,
} from '../../domain/garden';
import { isGardenFull, isTodayComplete } from '../../domain/ritual';
import { computeProtectedStreak, computeStreakUrgency } from '../../domain/streakGarden';
import { ScrollReveal } from '../../motion/MotionPrimitives';
import { useAppStore } from '../../store/useAppStore';
import { GardenIllustration } from './GardenIllustration';
import { StatsRow } from './StatsRow';
import { ZoomableGardenViewport } from './ZoomableGardenViewport';

export function GardenScreen() {
  const data = useAppStore((s) => s.data);
  const clockTick = useAppStore((s) => s.clockTick);
  const waterAnimation = useAppStore((s) => s.waterAnimation);
  const navigate = useAppStore((s) => s.navigate);
  const beginRitual = useAppStore((s) => s.beginRitual);
  const setLighting = useAppStore((s) => s.setLighting);
  const toggleSound = useAppStore((s) => s.toggleSound);
  const waterGarden = useAppStore((s) => s.waterGarden);
  const shiftLand = useAppStore((s) => s.shiftLand);
  const openModal = useAppStore((s) => s.openModal);

  void clockTick;
  const effectiveLighting = resolveEffectiveLighting(data.lighting);
  const isAutoLighting = data.lighting === 'auto';
  const todayKey = getEffectiveDateKey(import.meta.env.DEV ? data.offset : 0, 0);
  const landIndex = clampLandIndex(data.land, data.capacity);
  const maxLand = getMaxLandIndex(data.capacity);
  const landPlants = getPlantsForLand(data.plants, landIndex);
  const full = isGardenFull(data);
  const done = isTodayComplete(data, todayKey);
  const thirsty = isGardenThirsty(data.plants.length, data.watered, todayKey);
  const protectedStreak = computeProtectedStreak(data.sessions, todayKey);
  const urgency = computeStreakUrgency(done, protectedStreak.currentStreak);
  const hasDraftToday = data.draft?.day === todayKey;
  const profileName = data.profile?.name;
  const [expandedGarden, setExpandedGarden] = useState(false);

  useEffect(() => {
    if (!expandedGarden || typeof document === 'undefined') return;
    document.body.classList.add('modal-open');
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpandedGarden(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('modal-open');
    };
  }, [expandedGarden]);

  return (
    <>
      <PageHeader
        title={profileName ? `Welcome back, ${profileName}.` : 'Your little garden.'}
        subtitle="Every kind word is a seed for something beautiful."
        action={
          <Button variant="outline" onClick={() => navigate('growth')}>
            <Icon name="calendar" /> My growth
          </Button>
        }
      />

      <div className="grid2">
        <section className="card">
          <div className={`scene ${thirsty || urgency.atRisk ? 'is-thirsty' : ''}`}>
            <span className="scene-label">
              Garden {String(landIndex + 1).padStart(2, '0')} ·{' '}
              {getGardenStageLabel(landPlants.length)}
            </span>
            <div className="scene-tools">
              <button
                type="button"
                aria-label={data.sound ? 'Mute garden sound' : 'Enable garden sound'}
                title={
                  data.sound
                    ? 'Garden sound on (click to mute)'
                    : 'Garden sound muted (click for soft wind and chimes)'
                }
                aria-pressed={data.sound}
                className={data.sound ? 'active' : undefined}
                onClick={toggleSound}
              >
                <Icon name={data.sound ? 'sound' : 'soundOff'} />
              </button>
              <button
                type="button"
                aria-label="Morning lighting"
                title={
                  isAutoLighting
                    ? 'Morning lighting (Auto by local time · click to lock daylight)'
                    : data.lighting === 'morning'
                      ? 'Morning lighting locked (click again for Auto local time)'
                      : 'Switch to morning lighting'
                }
                aria-pressed={effectiveLighting === 'morning'}
                className={effectiveLighting === 'morning' ? 'active' : undefined}
                onClick={() => setLighting('morning')}
              >
                <Icon name="sun" />
              </button>
              <button
                type="button"
                aria-label="Night lighting"
                title={
                  isAutoLighting
                    ? 'Night lighting (Auto by local time · click to lock nighttime)'
                    : data.lighting === 'night'
                      ? 'Night lighting locked (click again for Auto local time)'
                      : 'Switch to night lighting'
                }
                aria-pressed={effectiveLighting === 'night'}
                className={effectiveLighting === 'night' ? 'active' : undefined}
                onClick={() => setLighting('night')}
              >
                <Icon name="moon" />
              </button>
            </div>
            <ZoomableGardenViewport
              resetKey={landIndex}
              onExpand={() => setExpandedGarden(true)}
            >
              <GardenIllustration
                plants={landPlants}
                night={effectiveLighting === 'night'}
                thirsty={thirsty}
                waterAnimation={waterAnimation}
                onSelectPlant={(dateKey) => openModal({ type: 'dayDetail', dateKey })}
              />
            </ZoomableGardenViewport>
          </div>

          <div className="garden-footer">
            <div>
              <h3>
                {landPlants.length} / {GARDEN_CAPACITY_PER_LAND} plants
              </h3>
              <p className="small">
                {landPlants.length === 0
                  ? 'Your first seed is waiting.'
                  : 'Tap any plant to revisit that day’s words.'}
              </p>
            </div>
            <Button variant="secondary" onClick={waterGarden}>
              <Icon name="drop" /> Water garden
            </Button>
          </div>

          <div className="meter" aria-hidden="true">
            <i style={{ width: `${(landPlants.length / GARDEN_CAPACITY_PER_LAND) * 100}%` }} />
          </div>

          {!done && (urgency.atRisk || protectedStreak.shieldProtectedYesterday) ? (
            <div
              className={`garden-urgency-strip ${urgency.level === 'critical' ? 'is-critical' : ''}`}
              role="status"
            >
              <div>
                <strong>
                  {protectedStreak.shieldProtectedYesterday
                    ? 'Rain Shield saved your streak'
                    : urgency.level === 'critical'
                      ? 'Last call — streak ends at midnight'
                      : 'Garden wilting · Water before midnight'}
                </strong>
                <span className="small">
                  {urgency.countdownLabel} · {protectedStreak.currentStreak}-day streak
                </span>
              </div>
              <Button variant="blue" onClick={() => beginRitual(false)}>
                Save streak
              </Button>
            </div>
          ) : null}

          {maxLand > 0 ? (
            <div className="actions">
              <Button
                variant="outline"
                disabled={landIndex === 0}
                onClick={() => shiftLand(-1)}
              >
                ← Previous
              </Button>
              <Button
                variant="outline"
                disabled={landIndex === maxLand}
                onClick={() => shiftLand(1)}
              >
                Next garden →
              </Button>
            </div>
          ) : null}
        </section>

        <div className="stack">
          <StatsRow />

          <ScrollReveal delay={0.04}>
            <section className="card">
              <div className="eyebrow">Today’s ritual</div>
            <h2 className="mt">{done ? 'You showed up today.' : 'Grow a new seed.'}</h2>
            <p className="mt">
              {done
                ? 'Enjoy your garden. Your next collectible seed will be ready tomorrow.'
                : 'One kind affirmation, repeated five times. One calm minute of care.'}
            </p>
            <div className="mt">
              {done ? (
                <Button variant="outline" fullWidth onClick={() => beginRitual(true)}>
                  Practice again (no extra plant)
                </Button>
              ) : (
                <Button variant="blue" fullWidth onClick={() => beginRitual(false)}>
                  {hasDraftToday ? 'Continue my ritual' : 'Begin my affirmation'}{' '}
                  <Icon name="arrow" />
                </Button>
              )}
            </div>
            {full ? (
              <>
                <div className="notice mt">
                  Your garden is full. Daily practice is still free; expand to collect more plants.
                </div>
                <div className="mt">
                  <Button variant="secondary" fullWidth onClick={() => navigate('expand')}>
                    Explore new land · $1
                  </Button>
                </div>
              </>
            ) : null}
            </section>
          </ScrollReveal>

          <ScrollReveal delay={0.08}>
            <section className="card">
              <div className="eyebrow">Garden care</div>
            <h3 className="mt">
              {thirsty ? 'Your garden is resting.' : 'Your garden is doing well.'}
            </h3>
            <p className="mt">
              {thirsty
                ? 'A little water will revive your plants. All your progress is still yours.'
                : 'Keep showing up at your own pace. Your plants never disappear.'}
            </p>
            {!data.profile && data.plants.length > 0 ? (
              <div className="mt">
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => openModal({ type: 'account' })}
                >
                  Save my garden · local profile
                </Button>
              </div>
            ) : null}
            {data.reminder ? (
              <p className="small mt">Reminder preference: {data.reminder}</p>
            ) : null}
            </section>
          </ScrollReveal>
        </div>
      </div>

      {expandedGarden && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="garden-fullscreen-overlay"
              role="dialog"
              aria-modal="true"
              aria-label={`Garden ${String(landIndex + 1).padStart(2, '0')} full-screen explorer`}
            >
              <div className="garden-fullscreen-bar">
                <span className="garden-fullscreen-title">
                  Garden {String(landIndex + 1).padStart(2, '0')} · {landPlants.length} /{' '}
                  {GARDEN_CAPACITY_PER_LAND} plants
                </span>
                <div className="garden-fullscreen-actions">
                  <button
                    type="button"
                    className={effectiveLighting === 'morning' ? 'active' : undefined}
                    aria-label="Morning lighting"
                    onClick={() => setLighting('morning')}
                  >
                    <Icon name="sun" />
                  </button>
                  <button
                    type="button"
                    className={effectiveLighting === 'night' ? 'active' : undefined}
                    aria-label="Night lighting"
                    onClick={() => setLighting('night')}
                  >
                    <Icon name="moon" />
                  </button>
                  <button
                    type="button"
                    aria-label="Close full-screen garden"
                    onClick={() => setExpandedGarden(false)}
                  >
                    <Icon name="close" />
                  </button>
                </div>
              </div>

              <div
                className={`garden-fullscreen-stage ${effectiveLighting === 'night' ? 'is-night' : 'is-day'}`}
              >
                <ZoomableGardenViewport maxScale={3} showHint={true} resetKey={landIndex}>
                  <GardenIllustration
                    plants={landPlants}
                    night={effectiveLighting === 'night'}
                    thirsty={thirsty}
                    waterAnimation={waterAnimation}
                    fullScreen={true}
                    onSelectPlant={(dateKey) => {
                      setExpandedGarden(false);
                      openModal({ type: 'dayDetail', dateKey });
                    }}
                  />
                </ZoomableGardenViewport>
              </div>
              <p className="garden-fullscreen-hint">
                Pinch or double-tap to zoom in · Drag to explore · Tap any plant to read its words
              </p>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
