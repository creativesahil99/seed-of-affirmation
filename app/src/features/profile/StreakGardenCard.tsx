import { useState } from 'react';
import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { getEffectiveDateKey } from '../../domain/calendar';
import { isTodayComplete } from '../../domain/ritual';
import {
  buildWeekSeedStrip,
  computeBotanicalBadges,
  computeProtectedStreak,
  computeStreakUrgency,
  getStreakStage,
  type BotanicalBadge,
  type StreakStageId,
} from '../../domain/streakGarden';
import { useAppStore } from '../../store/useAppStore';

const PRIVACY_CARD_DISMISSED_KEY = 'seed-privacy-card-dismissed-v1';

function readPrivacyDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PRIVACY_CARD_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function StreakEmblemSvg({
  stage,
  doneToday,
  atRisk,
}: {
  stage: StreakStageId;
  doneToday: boolean;
  atRisk: boolean;
}) {
  return (
    <svg
      className={`streak-emblem-svg ${doneToday ? 'is-done' : ''} ${atRisk ? 'is-at-risk' : ''}`}
      viewBox="0 0 72 72"
      width="64"
      height="64"
      aria-hidden="true"
    >
      <circle
        className="streak-emblem-halo"
        cx="36"
        cy="36"
        r="31"
        fill={atRisk ? '#fff0d4' : doneToday ? '#fff5dc' : '#f1f5ee'}
      />
      {doneToday ? (
        <circle className="streak-sun-glow" cx="53" cy="19" r="6.5" fill="#f2b84b" opacity="0.95" />
      ) : null}
      <ellipse cx="36" cy="57" rx="18" ry="4.5" fill="#d8c3a5" />
      <path d="M21 57c3-5 27-5 30 0z" fill="#b48a5a" />

      <g className="streak-emblem-plant">
        {stage === 'seedling' ? (
          <>
            <path d="M36 55V41" stroke="#2f7a53" strokeWidth="3" strokeLinecap="round" />
            <path d="M36 44c-8-1-12-7-10-12 6 0 11 5 10 12z" fill="#63b572" />
            <path d="M36 42c7-1 11-6 9-10-5 0-9 4-9 10z" fill="#3b9460" />
          </>
        ) : null}

        {stage === 'sprout' ? (
          <>
            <path d="M36 55V31" stroke="#256849" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M36 45c-10-2-15-9-12-15 7 0 13 6 12 15z" fill="#5eb36f" />
            <path d="M36 39c10-2 15-9 12-15-7 0-13 6-12 15z" fill="#2f8556" />
            <circle cx="36" cy="28" r="4.5" fill="#9cd27b" />
          </>
        ) : null}

        {stage === 'bud' ? (
          <>
            <path d="M36 55V29" stroke="#256849" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M36 46c-10-2-15-8-12-14 7 0 13 6 12 14z" fill="#5eb36f" />
            <path d="M36 41c10-2 15-8 12-14-7 0-13 6-12 14z" fill="#2f8556" />
            <path d="M36 16c6 4 8 10 0 15-8-5-6-11 0-15z" fill="#eb7a72" />
            <path d="M36 19c3 3 4 7 0 11-4-4-3-8 0-11z" fill="#f7a79a" />
          </>
        ) : null}

        {stage === 'bloom' ? (
          <>
            <path d="M36 55V31" stroke="#256849" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M36 47c-10-2-15-8-12-13 7 0 13 5 12 13z" fill="#5eb36f" />
            <path d="M36 43c10-2 15-8 12-13-7 0-13 5-12 13z" fill="#2f8556" />
            <circle cx="36" cy="19" r="5.5" fill="#f27d72" />
            <circle cx="44" cy="24" r="5.5" fill="#f59b6d" />
            <circle cx="41" cy="33" r="5.5" fill="#f27d72" />
            <circle cx="31" cy="33" r="5.5" fill="#f59b6d" />
            <circle cx="28" cy="24" r="5.5" fill="#f27d72" />
            <circle cx="36" cy="26.5" r="5" fill="#f6cf5b" />
          </>
        ) : null}

        {stage === 'tree' ? (
          <>
            <path d="M33 56l2-20h2l2 20z" fill="#9c7049" />
            <circle cx="27" cy="32" r="10" fill="#4f9956" />
            <circle cx="45" cy="32" r="10" fill="#3f8750" />
            <circle cx="36" cy="24" r="12" fill="#6eb663" />
            <circle cx="42" cy="22" r="5" fill="#f6cf5b" opacity="0.92" />
            <circle cx="29" cy="29" r="3.2" fill="#f28c82" />
            <circle cx="43" cy="34" r="3.2" fill="#9c88e8" />
          </>
        ) : null}
      </g>
    </svg>
  );
}

function BadgeGlyph({ icon }: { icon: BotanicalBadge['icon'] }) {
  switch (icon) {
    case 'seed':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <path d="M10 3c4 3 5 8 0 14-5-6-4-11 0-14z" fill="currentColor" opacity="0.92" />
        </svg>
      );
    case 'sprout':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <path d="M10 17V9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M10 11C5 11 3 7 4 4c4 0 6 3 6 7z" fill="currentColor" opacity="0.78" />
          <path d="M10 10c5 0 7-4 6-7-4 0-6 3-6 7z" fill="currentColor" />
        </svg>
      );
    case 'bud':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <path d="M10 17v-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M10 3c4 3 5 7 0 10-5-3-4-7 0-10z" fill="currentColor" />
        </svg>
      );
    case 'bloom':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <circle cx="10" cy="5.5" r="3" fill="currentColor" opacity="0.88" />
          <circle cx="14.2" cy="8.8" r="3" fill="currentColor" opacity="0.88" />
          <circle cx="12.6" cy="13.8" r="3" fill="currentColor" opacity="0.88" />
          <circle cx="7.4" cy="13.8" r="3" fill="currentColor" opacity="0.88" />
          <circle cx="5.8" cy="8.8" r="3" fill="currentColor" opacity="0.88" />
          <circle cx="10" cy="10" r="2.6" fill="#fff5d6" />
        </svg>
      );
    case 'garden':
      return (
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <circle cx="10" cy="8" r="5" fill="currentColor" />
          <circle cx="6.5" cy="10" r="3.5" fill="currentColor" opacity="0.8" />
          <circle cx="13.5" cy="10" r="3.5" fill="currentColor" opacity="0.8" />
          <path d="M10 11v6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
  }
}

function PrivacyShieldSvg() {
  return (
    <svg viewBox="0 0 40 44" width="38" height="42" aria-hidden="true" className="privacy-shield-svg">
      <path
        d="M20 2L5 8.5v11.2c0 9.9 6.4 18.9 15 22.3 8.6-3.4 15-12.4 15-22.3V8.5L20 2z"
        fill="#299c72"
      />
      <path
        d="M20 4.8L8 10v9.7c0 8.3 5.2 15.9 12 19 6.8-3.1 12-10.7 12-19V10L20 4.8z"
        fill="#34b384"
      />
      <rect x="14.5" y="19.5" width="11" height="9" rx="2.2" fill="#0f291e" />
      <path
        d="M16.8 19.5v-2.8a3.2 3.2 0 0 1 6.4 0v2.8"
        fill="none"
        stroke="#0f291e"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <circle cx="20" cy="23.8" r="1.4" fill="#d9f7ea" />
    </svg>
  );
}

export function StreakGardenCard() {
  const data = useAppStore((s) => s.data);
  const clockTick = useAppStore((s) => s.clockTick);
  const authUser = useAppStore((s) => s.authUser);
  const beginRitual = useAppStore((s) => s.beginRitual);
  const openModal = useAppStore((s) => s.openModal);
  const showToast = useAppStore((s) => s.showToast);

  const [privacyDismissed, setPrivacyDismissed] = useState<boolean>(() => readPrivacyDismissed());

  void clockTick;
  const todayKey = getEffectiveDateKey(import.meta.env.DEV ? data.offset : 0, 0);
  const doneToday = isTodayComplete(data, todayKey);
  const protectedStreak = computeProtectedStreak(data.sessions, todayKey);
  const stage = getStreakStage(protectedStreak.currentStreak);
  const weekDays = buildWeekSeedStrip(data.sessions, todayKey);
  const badges = computeBotanicalBadges(data.plants, protectedStreak.bestStreak);
  const urgency = computeStreakUrgency(doneToday, protectedStreak.currentStreak);
  const isGuest = !data.profile && !(authUser && !authUser.isAnonymous);

  const handleShareStreak = async () => {
    const text = `I’m on a ${protectedStreak.currentStreak}-day affirmation streak (${stage.label}) with ${data.plants.length} plants grown in Seed of Affirmation.`;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title: 'Seed of Affirmation Streak', text });
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        showToast('Streak summary copied to share.');
        return;
      }
    } catch {
      // User dismissed share sheet
    }
  };

  const dismissPrivacyCard = () => {
    setPrivacyDismissed(true);
    try {
      window.localStorage.setItem(PRIVACY_CARD_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage restrictions
    }
  };

  return (
    <div className="streak-section-stack">
      <section className="card streak-garden-card" aria-label="Streak garden">
        <div className="streak-card-header">
          <div>
            <div className="eyebrow">Streak garden</div>
            <h2 className="streak-card-title">Days in a row</h2>
          </div>
          <div className="streak-header-actions">
            <div
              className={`rain-shield-pill ${protectedStreak.rainShieldsAvailable > 0 ? 'has-shield' : ''}`}
              title="Earn 1 Rain Shield every 7-day streak (max 2). Automatically protects your streak if you miss a day."
            >
              <span className="rain-shield-drop" aria-hidden="true">
                <svg viewBox="0 0 16 16" width="13" height="13">
                  <path
                    d="M8 1.5C8 1.5 3 7.1 3 10.4A5 5 0 0 0 13 10.4C13 7.1 8 1.5 8 1.5z"
                    fill="currentColor"
                  />
                </svg>
              </span>
              <span>
                {protectedStreak.rainShieldsAvailable}/{protectedStreak.maxRainShields}
              </span>
            </div>
            <button
              type="button"
              className="streak-share-icon-btn"
              aria-label="Share your streak"
              title="Share your streak"
              onClick={() => void handleShareStreak()}
            >
              <Icon name="share" />
            </button>
          </div>
        </div>

        {/* Centered warm sunrise arch glow + 2D botanical emblem + large streak counter */}
        <div className={`streak-arch-hero ${urgency.atRisk ? 'is-at-risk' : ''}`}>
          <div className="streak-arch-glow" aria-hidden="true" />
          <div className="streak-arch-inner">
            <StreakEmblemSvg stage={stage.id} doneToday={doneToday} atRisk={urgency.atRisk} />
            <span className="streak-big-num" data-testid="streak-garden-count">
              {protectedStreak.currentStreak}
            </span>
          </div>
          <div className="streak-arch-meta">
            <span className={`streak-stage-pill stage-${stage.id} ${urgency.atRisk ? 'at-risk' : ''}`}>
              {stage.label}
            </span>
            <span className="small">
              Best {protectedStreak.bestStreak}d
              {stage.nextMilestone
                ? ` · ${stage.daysToNext}d to ${getStreakStage(stage.nextMilestone).label}`
                : ' · Highest stage'}
            </span>
          </div>
        </div>

        {/* Connected 7-day timeline row */}
        <div className="week-seed-strip" aria-label="This week's practice">
          <span className="week-seed-connector" aria-hidden="true" />
          {weekDays.map((day, idx) => (
            <div
              key={day.dateKey}
              className={`week-seed-col is-${day.status}`}
              style={{ animationDelay: `${idx * 22}ms` }}
            >
              <span className="week-seed-dot" aria-hidden="true">
                {day.status === 'practiced' || day.status === 'today-done' ? (
                  <svg viewBox="0 0 14 14" width="13" height="13">
                    <path
                      d="M3 7.4L5.8 10.2L11.2 4.2"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : day.status === 'today-open' ? (
                  <span className="week-seed-today-pip" />
                ) : null}
              </span>
              <span className="week-seed-label">{day.shortLabel}</span>
            </div>
          ))}
        </div>

        {protectedStreak.shieldProtectedYesterday ? (
          <div className="streak-urgency-banner is-shield" role="status">
            <div>
              <strong>Rain Shield saved your streak.</strong>
              <p className="small">Complete today’s affirmation to keep it growing.</p>
            </div>
            <Button variant="secondary" onClick={() => beginRitual(false)}>
              Water now
            </Button>
          </div>
        ) : urgency.atRisk ? (
          <div className="streak-urgency-banner is-urgent" role="status">
            <div>
              <strong>
                {urgency.level === 'critical'
                  ? 'Last call before midnight'
                  : 'Your garden is wilting'}
              </strong>
              <p className="small">
                {urgency.countdownLabel} to keep your {protectedStreak.currentStreak}-day streak
                alive.
              </p>
            </div>
            <Button variant="blue" onClick={() => beginRitual(false)}>
              Save streak
            </Button>
          </div>
        ) : !doneToday && protectedStreak.currentStreak > 0 ? (
          <div className="streak-urgency-banner is-ready">
            <div>
              <strong>Keep your {protectedStreak.currentStreak}-day streak alive</strong>
              <p className="small">{urgency.countdownLabel} until midnight · 1 calm minute.</p>
            </div>
            <Button variant="secondary" onClick={() => beginRitual(false)}>
              Practice
            </Button>
          </div>
        ) : null}

        {/* Multi-color botanical milestone badges */}
        <div className="milestone-badges" aria-label="Botanical milestones">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`milestone-pill tone-${badge.icon} ${badge.unlocked ? 'unlocked' : 'locked'}`}
              title={badge.requirement}
            >
              <span className="milestone-glyph">
                <BadgeGlyph icon={badge.icon} />
              </span>
              <span className="milestone-text">
                <strong>{badge.label}</strong>
                <small>{badge.requirement}</small>
              </span>
            </div>
          ))}
        </div>

        {isGuest && protectedStreak.currentStreak >= 3 ? (
          <div className="streak-guest-hook">
            <p className="small">
              Protect your {protectedStreak.currentStreak}-day streak — save a profile so your
              garden stays safe.
            </p>
            <Button variant="outline" onClick={() => openModal({ type: 'account' })}>
              Save profile
            </Button>
          </div>
        ) : null}
      </section>

      {!privacyDismissed ? (
        <section className="card privacy-trust-card" aria-label="Privacy promise">
          <PrivacyShieldSvg />
          <div className="privacy-trust-copy">
            <strong>We Treasure Your Privacy</strong>
            <p className="small">
              Your affirmations and garden stay directly on your device. No raw audio is ever
              recorded or shared.
            </p>
          </div>
          <button
            type="button"
            className="privacy-trust-close"
            aria-label="Dismiss privacy notice"
            onClick={dismissPrivacyCard}
          >
            <Icon name="close" />
          </button>
        </section>
      ) : null}
    </div>
  );
}
