import { computeCurrentStreak, getEffectiveDateKey } from '../../domain/calendar';
import { useAppStore } from '../../store/useAppStore';

export function StatsRow() {
  const data = useAppStore((s) => s.data);
  const todayKey = getEffectiveDateKey(import.meta.env.DEV ? data.offset : 0, 0);
  const currentStreak = computeCurrentStreak(data.sessions, todayKey);
  const daysOfCare = Object.keys(data.sessions).length;

  return (
    <div className="statrow">
      <div className="stat">
        <strong>{data.plants.length}</strong>
        <small>Plants grown</small>
      </div>
      <div className="stat">
        <strong>{currentStreak}</strong>
        <small>Day streak</small>
      </div>
      <div className="stat">
        <strong>{daysOfCare}</strong>
        <small>Days of care</small>
      </div>
    </div>
  );
}
