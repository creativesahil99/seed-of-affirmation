import { Icon } from '../../components/Icons';
import type { AffirmationTone, IntentionKey, RitualMode } from '../../domain/types';

/**
 * Screen 1 (Welcome Splash): Larger, softly breathing botanical flower in terracotta pot
 * conveying "your kind words grow a living flower" at a glance.
 */
export function SplashFlowerHero() {
  return (
    <svg
      className="ob-svg ob-splash-svg"
      viewBox="0 0 420 380"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="A blooming pink flower swaying gently in a terracotta pot under warm sunlight"
    >
      <rect width="420" height="380" fill="#eef4fd" />
      {/* Bauhaus sky geometry */}
      <path d="M0 264L86 178V264Z" fill="#d4e5fb" />
      <path d="M0 380V304A43 43 0 0 1 86 304V380Z" fill="#bbd8f6" />
      <path d="M86 264H170V380H86Z" fill="#e0ecfb" />
      <path d="M334 380V246A86 86 0 0 1 420 160V380Z" fill="#cfe2fa" />
      <path d="M334 380A86 86 0 0 1 420 294V380Z" fill="#b5d4f6" />

      {/* Gently pulsing warm morning sun */}
      <g className="ob-sun-group">
        <circle cx="328" cy="70" r="42" fill="#ffda59" opacity="0.22" className="ob-sun-halo" />
        <circle cx="328" cy="70" r="28" fill="#ffda59" />
      </g>

      {/* Softly twinkling golden sparkles + rising pollen mote */}
      <g className="ob-sparkle ob-sparkle-1" fill="#f3bf43">
        <path d="M114 148h16M122 140v16" stroke="#f3bf43" strokeWidth="3.2" strokeLinecap="round" />
      </g>
      <g className="ob-sparkle ob-sparkle-2" fill="#f3bf43">
        <path d="M300 170h16M308 162v16" stroke="#f3bf43" strokeWidth="3.2" strokeLinecap="round" />
      </g>
      <circle className="ob-float-mote" cx="152" cy="112" r="4.5" fill="#ef5680" opacity="0.45" />
      <circle
        className="ob-float-mote ob-float-mote-2"
        cx="272"
        cy="126"
        r="3.8"
        fill="#51a467"
        opacity="0.5"
      />

      {/* Pot shadow & soil */}
      <ellipse cx="210" cy="346" rx="88" ry="9" fill="#839bb5" opacity="0.16" />
      <ellipse cx="210" cy="260" rx="72" ry="15" fill="#292c2a" />

      {/* Living swaying flower */}
      <g className="ob-flower-sway">
        <path
          d="M210 262 Q208 192 210 124"
          stroke="#267c4e"
          strokeWidth="8.5"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M208 212 Q154 208 148 166 Q188 158 208 212Z" fill="#51a467" />
        <path d="M212 192 Q232 148 274 156 Q268 194 212 192Z" fill="#2f8654" />
        <g className="ob-bloom-breathe">
          {[0, 60, 120, 180, 240, 300].map((angle) => (
            <ellipse
              key={angle}
              cx="210"
              cy="92"
              rx="18.5"
              ry="28"
              transform={`rotate(${angle} 210 122)`}
              fill="#ef5680"
            />
          ))}
          <circle cx="210" cy="122" r="22" fill="#ffda59" />
        </g>
      </g>

      {/* Terracotta pot */}
      <path d="M136 260H284V276H136Z" fill="#f3b667" />
      <path d="M143 276H277L262 344H158Z" fill="#e8a148" />
    </svg>
  );
}

/**
 * Screen 2 (Question 1 — Name): Spacious seed packet hovering gently above soil
 * with inviting warm light motes — hinting at the first planting without spoiling the ritual.
 */
export function SeedInviteVisual() {
  return (
    <svg
      className="ob-svg ob-seed-svg"
      viewBox="0 0 420 270"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="A golden packet of seeds hovering softly above a warm terracotta pot"
    >
      <rect width="420" height="270" fill="#eef4fd" />
      <path d="M0 194L76 118V194Z" fill="#d4e5fb" />
      <path d="M0 270V212A38 38 0 0 1 76 212V270Z" fill="#bbd8f6" />
      <path d="M76 194H152V270H76Z" fill="#e0ecfb" />
      <path d="M342 270V172A78 78 0 0 1 420 94V270Z" fill="#cfe2fa" />
      <path d="M342 270A78 78 0 0 1 420 192V270Z" fill="#b5d4f6" />

      {/* Warm subtle light motes */}
      <circle className="ob-float-mote" cx="152" cy="108" r="4" fill="#ffda59" />
      <circle className="ob-float-mote ob-float-mote-2" cx="272" cy="88" r="3.5" fill="#51a467" opacity="0.65" />
      <path
        className="ob-sparkle ob-sparkle-1"
        d="M288 124h12M294 118v12"
        stroke="#f3bf43"
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      {/* Inviting gently bobbing seed packet */}
      <g className="ob-seed-bob">
        <g transform="translate(154 32) rotate(-7)">
          <rect width="74" height="98" rx="8" fill="#ffda59" />
          <circle cx="37" cy="36" r="24" fill="#e0b83e" />
          <path
            d="M23 22 Q50 18 51 50 Q24 50 23 22ZM23 22 L51 50 M35 34 L44 27"
            stroke="#256849"
            strokeWidth="2.2"
            fill="none"
          />
          <text
            x="37"
            y="81"
            textAnchor="middle"
            fontSize="13.5"
            fontWeight="700"
            fill="#7a5a20"
          >
            seeds
          </text>
        </g>
        {/* Subtle waiting seed glow beneath packet */}
        <circle cx="210" cy="152" r="5" fill="#e8a148" opacity="0.55" className="ob-seed-dot" />
      </g>

      {/* Terracotta pot ready for planting */}
      <ellipse cx="210" cy="246" rx="84" ry="8" fill="#839bb5" opacity="0.16" />
      <ellipse cx="210" cy="176" rx="68" ry="13" fill="#292c2a" />
      <path d="M140 176H280V190H140Z" fill="#f3b667" />
      <path d="M147 190H273L259 244H161Z" fill="#e8a148" />
    </svg>
  );
}

/**
 * Screen 3 (Question 2 — Focus Intention): Reactive botanical scene that gently shifts
 * species & color harmony to mirror whichever intention the user chooses.
 */
export function FocusNurtureVisual({ intention }: { intention: IntentionKey }) {
  const palette: Record<IntentionKey, { bg: string; ring: string; petal: string; center: string; note: string }> = {
    'Self-love': {
      bg: '#fdf2f5',
      ring: '#f7d1de',
      petal: '#ef5680',
      center: '#ffda59',
      note: 'Gentle rose bloom',
    },
    Confidence: {
      bg: '#fef8e7',
      ring: '#f6df9d',
      petal: '#f3bf43',
      center: '#795835',
      note: 'Steady golden sun',
    },
    Gratitude: {
      bg: '#fdf3ea',
      ring: '#f5d4b6',
      petal: '#ef914b',
      center: '#ffda59',
      note: 'Warm coral tulip',
    },
    'Inner peace': {
      bg: '#eef4fd',
      ring: '#cfe1fa',
      petal: '#778de3',
      center: '#ffda59',
      note: 'Calm sky blossom',
    },
    'Personal growth': {
      bg: '#eef6ec',
      ring: '#cbe2c6',
      petal: '#ad83cf',
      center: '#ffda59',
      note: 'Rising wild lavender',
    },
  };

  const p = palette[intention];

  return (
    <div className="ob-visual-banner" style={{ background: p.bg }} aria-hidden="true">
      <svg key={intention} className="ob-svg ob-focus-svg" viewBox="0 0 360 132">
        {/* Soft breathing aura rings */}
        <circle cx="180" cy="68" r="54" fill={p.ring} opacity="0.45" className="ob-aura-pulse" />
        <circle cx="180" cy="68" r="36" fill="#ffffff" opacity="0.72" />

        {/* Subtle side leaves */}
        <path d="M56 104 Q76 74 106 86 Q88 112 56 104Z" fill="#51a467" opacity="0.22" />
        <path d="M304 104 Q284 74 254 86 Q272 112 304 104Z" fill="#256849" opacity="0.18" />

        {/* Sparkles */}
        <path
          className="ob-sparkle ob-sparkle-1"
          d="M116 38h10M121 33v10"
          stroke={p.petal}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          className="ob-sparkle ob-sparkle-2"
          d="M236 44h10M241 39v10"
          stroke="#f3bf43"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Reactive botanical bloom */}
        <g transform="translate(180 116)" className="ob-focus-bloom">
          <ellipse rx="18" ry="4" fill="#256849" opacity="0.14" />
          <path d="M0 0 Q-2 -26 0 -54" stroke="#267c4e" strokeWidth="4.2" strokeLinecap="round" fill="none" />
          <path d="M0 -14 Q-22 -12 -24 -30 Q-6 -35 0 -14Z" fill="#51a467" />
          <path d="M0 -26 Q5 -43 24 -40 Q23 -24 0 -26Z" fill="#2f8654" />
          {intention === 'Confidence' ? (
            <>
              {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((a) => (
                <ellipse
                  key={a}
                  cy="-68"
                  rx="5.2"
                  ry="12.5"
                  transform={`rotate(${a} 0 -54)`}
                  fill="#f7c641"
                />
              ))}
              <circle cy="-54" r="10.5" fill="#795835" />
            </>
          ) : intention === 'Gratitude' ? (
            <path
              d="M-19 -75 Q-8 -72 0 -61 Q8 -72 19 -75 V-55 Q19 -38 0 -38 Q-19 -38 -19 -55Z"
              fill="#ee8b6e"
            />
          ) : (
            <>
              {[0, 60, 120, 180, 240, 300].map((a) => (
                <ellipse
                  key={a}
                  cy="-67"
                  rx="9.5"
                  ry="14.5"
                  transform={`rotate(${a} 0 -54)`}
                  fill={p.petal}
                />
              ))}
              <circle cy="-54" r="10.5" fill={p.center} />
            </>
          )}
        </g>
      </svg>
      <span className="ob-visual-tag">{p.note}</span>
    </div>
  );
}

/**
 * Screen 4 (Question 3 — Tone): Interactive audio voice preview bar with
 * Play/Stop + Mute/Unmute controls so users can genuinely hear each tone or keep it silent.
 */
export function ToneCadenceVisual({
  tone,
  isPlaying,
  isMuted,
  onTogglePlay,
  onToggleMute,
}: {
  tone: AffirmationTone;
  isPlaying: boolean;
  isMuted: boolean;
  onTogglePlay: () => void;
  onToggleMute: () => void;
}) {
  const styles: Record<
    AffirmationTone,
    { bg: string; color: string; accent: string; speed: string; label: string }
  > = {
    gentle: {
      bg: '#eef6ec',
      color: '#256849',
      accent: '#7db88d',
      speed: '1.8s',
      label: 'Soft & unhurried',
    },
    warm: {
      bg: '#fef8e7',
      color: '#b06d0c',
      accent: '#f3bf43',
      speed: '1.45s',
      label: 'Warm & encouraging',
    },
    direct: {
      bg: '#eef4fd',
      color: '#2058e8',
      accent: '#778de3',
      speed: '1.15s',
      label: 'Crisp & clear',
    },
    bold: {
      bg: '#fdf2f5',
      color: '#c92a5d',
      accent: '#ef914b',
      speed: '0.95s',
      label: 'Steady & confident',
    },
  };

  const s = styles[tone];
  const barHeights = [10, 18, 24, 14, 26, 18, 12];

  const headline = isPlaying
    ? 'Playing calm AI voice…'
    : isMuted
      ? 'Voice preview muted'
      : 'Hear how this tone sounds';
  const subline = isPlaying
    ? 'Tap pause to stop'
    : isMuted
      ? 'Tap play or speaker to listen'
      : `${s.label} · Tap play`;

  return (
    <div
      className={`ob-tone-strip ${isPlaying ? 'playing' : ''} ${isMuted ? 'muted' : ''}`}
      style={{ background: isMuted ? '#f5f2eb' : s.bg }}
      data-testid="tone-audio-preview"
    >
      <button
        type="button"
        className="ob-tone-play"
        style={{ background: isPlaying ? s.color : '#ffffff', color: isPlaying ? '#ffffff' : s.color }}
        aria-label={isPlaying ? 'Stop voice preview' : 'Play calm AI voice preview'}
        aria-pressed={isPlaying}
        onClick={onTogglePlay}
      >
        <Icon name={isPlaying ? 'pause' : 'play'} />
      </button>

      <div className="ob-tone-mid">
        <div className="ob-tone-text">
          <strong className="ob-tone-headline" style={{ color: isMuted ? 'var(--muted)' : s.color }}>
            {headline}
          </strong>
          <span className="ob-tone-sub">{subline}</span>
        </div>
        <div className="ob-tone-bars" aria-hidden="true">
          {barHeights.map((h, i) => (
            <span
              key={i}
              className={`ob-tone-bar ${isPlaying ? 'active' : ''}`}
              style={{
                height: `${h}px`,
                background: isMuted ? '#c7c2b6' : i % 2 === 0 ? s.color : s.accent,
                animationDuration: s.speed,
                animationDelay: `${i * 0.1}s`,
              }}
            />
          ))}
        </div>
      </div>

      <button
        type="button"
        className={`ob-tone-mute ${isMuted ? 'is-muted' : ''}`}
        aria-label={isMuted ? 'Unmute voice preview' : 'Mute voice preview'}
        aria-pressed={isMuted}
        title={isMuted ? 'Unmute sound' : 'Mute sound'}
        onClick={onToggleMute}
      >
        <Icon name={isMuted ? 'soundOff' : 'sound'} />
      </button>
    </div>
  );
}

/**
 * Screen 5 (Question 4 — Practice Mode): Animated visual demonstration showing
 * hands-free Auto · Listen (calm waves + crystal chime rings) vs Touch to Count (tap ripple + nourishment drop).
 */
export function PracticeModeVisual({ mode }: { mode: RitualMode }) {
  if (mode === 'auto') {
    return (
      <div className="ob-visual-banner ob-mode-banner" style={{ background: '#eef4fd' }} aria-hidden="true">
        <svg key="auto" className="ob-svg ob-mode-svg" viewBox="0 0 360 156">
          {/* Expanding soft crystal chime ripples */}
          <circle cx="180" cy="78" r="30" fill="none" stroke="#2058e8" strokeWidth="2" className="ob-chime-ring ob-chime-1" />
          <circle cx="180" cy="78" r="30" fill="none" stroke="#51a467" strokeWidth="2" className="ob-chime-ring ob-chime-2" />
          <circle cx="180" cy="78" r="40" fill="#ffffff" />

          {/* Calm headphone icon inside glowing center */}
          <g transform="translate(158 56)" stroke="#256849" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 24v-4a17 17 0 0 1 34 0v4" />
            <rect x="4" y="22" width="7.5" height="13" rx="3.5" fill="#e6efe2" />
            <rect x="32.5" y="22" width="7.5" height="13" rx="3.5" fill="#e6efe2" />
          </g>

          {/* Floating crystal chime stars */}
          <path className="ob-sparkle ob-sparkle-1" d="M98 52h12M104 46v12" stroke="#f3bf43" strokeWidth="2.6" strokeLinecap="round" />
          <path className="ob-sparkle ob-sparkle-2" d="M250 48h12M256 42v12" stroke="#2058e8" strokeWidth="2.6" strokeLinecap="round" />

          {/* Mini 1->5 auto-counting dots underneath */}
          {[0, 1, 2, 3, 4].map((idx) => (
            <circle
              key={idx}
              cx={132 + idx * 24}
              cy="136"
              r="5.5"
              fill={idx < 3 ? '#256849' : '#d5e3db'}
              className={idx === 2 ? 'ob-dot-glow' : undefined}
            />
          ))}
        </svg>
        <span className="ob-visual-tag">Voice speaks · Crystal chime counts 1 → 5</span>
      </div>
    );
  }

  return (
    <div className="ob-visual-banner ob-mode-banner" style={{ background: '#eef6ec' }} aria-hidden="true">
      <svg key="touch" className="ob-svg ob-mode-svg" viewBox="0 0 360 156">
        {/* Tap ripple circle on the left */}
        <circle cx="122" cy="78" r="24" fill="none" stroke="#256849" strokeWidth="2" className="ob-chime-ring ob-chime-1" />
        <circle cx="122" cy="78" r="26" fill="#ffffff" stroke="#d4e4d0" strokeWidth="1.5" />
        <circle cx="122" cy="78" r="10" fill="#256849" className="ob-tap-dot" />
        <text x="122" y="122" textAnchor="middle" fontSize="11" fontWeight="700" fill="#256849">
          Tap
        </text>

        {/* Flowing arrow arc */}
        <path
          d="M158 76 Q180 54 202 74"
          fill="none"
          stroke="#51a467"
          strokeWidth="2.2"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />

        {/* Mini growing terracotta pot on the right */}
        <g transform="translate(238 118)">
          <ellipse rx="28" ry="4.5" fill="#487a3d" opacity="0.16" />
          <path d="M-24 -28 H24 L19 0 H-19 Z" fill="#e8a148" />
          <path d="M-27 -34 H27 V-28 H-27 Z" fill="#f3b667" />
          <g className="ob-flower-sway">
            <path d="M0 -34 Q-1 -54 0 -68" stroke="#267c4e" strokeWidth="3.8" strokeLinecap="round" fill="none" />
            <path d="M0 -46 Q-15 -44 -17 -56 Q-4 -60 0 -46Z" fill="#51a467" />
            <path d="M0 -52 Q4 -64 17 -62 Q16 -50 0 -52Z" fill="#2f8654" />
            <circle cy="-72" r="9" fill="#ef5680" />
            <circle cy="-72" r="4.5" fill="#ffda59" />
          </g>
        </g>
        <text x="238" y="138" textAnchor="middle" fontSize="11" fontWeight="700" fill="#256849">
          Grows 1 → 5
        </text>
      </svg>
      <span className="ob-visual-tag">Your pace · Tap once per repetition</span>
    </div>
  );
}
