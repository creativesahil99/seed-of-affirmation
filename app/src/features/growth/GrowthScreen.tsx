import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import {
  buildMonthCalendar,
  computeBestStreak,
  getEffectiveDate,
  getEffectiveDateKey,
} from '../../domain/calendar';
import {
  clampLandIndex,
  GARDEN_CAPACITY_PER_LAND,
  getMaxLandIndex,
  getPlantsForLand,
} from '../../domain/garden';
import { ScrollReveal } from '../../motion/MotionPrimitives';
import { useAppStore } from '../../store/useAppStore';
import { PlantMiniIcon } from '../garden/FlowerSvg';
import { StatsRow } from '../garden/StatsRow';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export function GrowthScreen() {
  const data = useAppStore((s) => s.data);
  const monthShift = useAppStore((s) => s.monthShift);
  const shiftMonth = useAppStore((s) => s.shiftMonth);
  const shiftLand = useAppStore((s) => s.shiftLand);
  const openModal = useAppStore((s) => s.openModal);

  const devOffset = import.meta.env.DEV ? data.offset : 0;
  const todayDate = getEffectiveDate(devOffset, 0);
  const todayKey = getEffectiveDateKey(devOffset, 0);

  const calendar = buildMonthCalendar(todayDate, monthShift, data.sessions, data.plants, todayKey);
  const landIndex = clampLandIndex(data.land, data.capacity);
  const maxLand = getMaxLandIndex(data.capacity);
  const landPlants = getPlantsForLand(data.plants, landIndex);
  const longestStreak = computeBestStreak(data.sessions);

  return (
    <>
      <PageHeader
        title="My growth"
        subtitle="A record of every day you showed up for yourself."
      />

      <div className="grid2">
        <section className="card">
          <div className="between">
            <h2>{calendar.heading}</h2>
            <div style={{ display: 'flex', gap: '6px' }}>
              <Button
                variant="outline"
                iconOnly
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
              >
                ‹
              </Button>
              <Button
                variant="outline"
                iconOnly
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
              >
                ›
              </Button>
            </div>
          </div>

          <div className="calendar">
            {WEEKDAYS.map((day) => (
              <div key={day} className="weekday">
                {day}
              </div>
            ))}

            {Array.from({ length: calendar.leadingEmptySlots }, (_, idx) => (
              <div key={`empty-${idx}`} aria-hidden="true" />
            ))}

            {calendar.days.map((cell) => {
              const isDone =
                cell.status === 'completed-plant' || cell.status === 'completed-practice';
              const statusDesc =
                cell.status === 'completed-plant'
                  ? ', plant collected'
                  : cell.status === 'completed-practice'
                    ? ', practice completed'
                    : cell.status === 'missed'
                      ? ', missed day'
                      : '';
              const classes = [
                'daycell',
                isDone ? 'done' : '',
                cell.status === 'missed' ? 'missed' : '',
                cell.isToday ? 'today' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  className={classes}
                  aria-label={`${cell.dateKey}${cell.isToday ? ', today' : ''}${statusDesc}`}
                  onClick={() => openModal({ type: 'dayDetail', dateKey: cell.dateKey })}
                >
                  <span>{cell.dayNumber}</span>
                  {cell.status === 'completed-plant' && cell.plant ? (
                    <PlantMiniIcon speciesIndex={cell.plant.species} />
                  ) : cell.status === 'completed-practice' ? (
                    <Icon name="check" />
                  ) : cell.status === 'missed' ? (
                    <span className="missed-dot" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>

          <p className="small mt">
            Flower = plant collected · Check = practice completed · Dashed dot = missed day · Blue
            outline = today
          </p>
        </section>

        <div className="stack">
          <StatsRow />

          <ScrollReveal delay={0.05}>
            <section className="card">
              <div className="between">
                <h3>Plant collection</h3>
              <span className="small">
                Garden {landIndex + 1} · {landPlants.length}/{GARDEN_CAPACITY_PER_LAND}
              </span>
            </div>

            <div className="slot-grid">
              {Array.from({ length: GARDEN_CAPACITY_PER_LAND }, (_, idx) => {
                const plant = landPlants[idx];
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`slot ${plant ? 'filled' : ''}`}
                    disabled={!plant}
                    aria-label={
                      plant ? `Plant ${idx + 1}, grown on ${plant.date}` : `Empty plant space ${idx + 1}`
                    }
                    onClick={
                      plant ? () => openModal({ type: 'dayDetail', dateKey: plant.date }) : undefined
                    }
                  >
                    {plant ? <PlantMiniIcon speciesIndex={plant.species} /> : idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="meter" aria-hidden="true">
              <i style={{ width: `${(landPlants.length / GARDEN_CAPACITY_PER_LAND) * 100}%` }} />
            </div>

            <p className="small mt">
              Longest streak: {longestStreak} days. Your total progress never resets.
            </p>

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
                  disabled={landIndex >= maxLand}
                  onClick={() => shiftLand(1)}
                >
                  Next →
                </Button>
              </div>
            ) : null}
            </section>
          </ScrollReveal>
        </div>
      </div>
    </>
  );
}
