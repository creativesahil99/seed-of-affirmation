import { FLOWER_COLORS } from '../../domain/garden';

const STAGE_SCALES = [0, 0, 0.4, 0.7, 1, 1] as const;

function SeedPacketGraphic() {
  return (
    <>
      <rect width="65" height="87" rx="6" fill="#ffda59" />
      <circle cx="32.5" cy="32" r="21" fill="#ddb53b" />
      <path
        d="M20 19Q44 15 45 44Q21 44 20 19ZM20 19L45 44M31 30L39 24"
        stroke="#256849"
        strokeWidth="2"
        fill="none"
      />
      <text
        x="32"
        y="72"
        textAnchor="middle"
        fontSize="12"
        fontWeight="600"
        fill="#7a5a20"
      >
        seeds
      </text>
    </>
  );
}

export function PotIllustration({
  stage = 0,
  variant = 0,
  repPulse = 0,
}: {
  stage?: number;
  variant?: number;
  repPulse?: number;
}) {
  const s = Math.min(5, Math.max(0, stage));
  const scale = STAGE_SCALES[s];
  const bloomColor = FLOWER_COLORS[variant % FLOWER_COLORS.length];

  return (
    <svg
      viewBox="0 0 420 365"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={`Plant growth stage ${s} of five`}
    >
      <rect width="420" height="365" fill="#f1f5fe" />
      <path d="M0 249L82 167V249Z" fill="#d4e5fb" />
      <path d="M0 365V290A41 41 0 0 1 82 290V365Z" fill="#bbd8f6" />
      <path d="M82 249H164V365H82Z" fill="#e0ecfb" />
      <path d="M338 365V235A82 82 0 0 1 420 153V365Z" fill="#cfe2fa" />
      <path d="M338 365A82 82 0 0 1 420 283V365Z" fill="#b5d4f6" />

      {s >= 4 ? <circle cx="327" cy="62" r="27" fill="#ffda59" /> : null}

      {/* Stage 0: waiting seed packet gently responds on each repetition */}
      {s === 0 ? (
        <g transform="translate(65 85) rotate(-8)">
          <g key={`pkt-${repPulse}`} className={repPulse > 0 ? 'seed-packet-nudge' : undefined}>
            <SeedPacketGraphic />
          </g>
        </g>
      ) : null}

      {/* Stage 1: seed packet arcs over the pot, tilts to pour the seed into soil, then fades out */}
      {s === 1 ? (
        <g className="seed-packet-pour" aria-hidden="true">
          <g transform="translate(65 85) rotate(-8)">
            <SeedPacketGraphic />
          </g>
        </g>
      ) : null}

      <ellipse cx="210" cy="332" rx="85" ry="8" fill="#839bb5" opacity="0.15" />
      <ellipse cx="210" cy="248" rx="70" ry="15" fill="#292c2a" />

      {/* Calm per-repetition water/energy nourishment droplet */}
      {repPulse > 0 && s !== 1 ? (
        <g key={`pulse-${repPulse}`} className="nourish-burst" aria-hidden="true">
          <path
            className="nourish-drop"
            d="M210 156q-7 11 0 15q7 -4 0 -15Z"
            fill="#438ce3"
          />
          <circle className="nourish-spark" cx="182" cy="196" r="3.5" fill="#ffda59" />
          <circle
            className="nourish-spark"
            style={{ animationDelay: '0.08s' }}
            cx="238"
            cy="192"
            r="3"
            fill="#51a467"
          />
        </g>
      ) : null}

      {/* Stage 1: golden seed drops cleanly from tilted packet into soil with subtle settle ring */}
      {s === 1 ? (
        <>
          <ellipse
            className="soil-settle-ring"
            cx="210"
            cy="245"
            rx="16"
            ry="4"
            fill="none"
            stroke="#f0b75c"
            strokeWidth="2"
          />
          <g className="seed-drop-in">
            <ellipse
              cx="210"
              cy="242"
              rx="7.5"
              ry="4.5"
              fill="#f0b75c"
              transform="rotate(-15 210 242)"
            />
          </g>
        </>
      ) : null}

      {/* Stages 2-5: grows on stage transition and sways gently in the breeze like garden flowers */}
      {s >= 2 ? (
        <g transform={`translate(210 248) scale(${scale})`}>
          <g className="pot-sway">
            <g key={s} className="plant-grow">
              <path
                d="M0 0Q-3 -80 0 -152"
                fill="none"
                stroke="#267c4e"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <path d="M0 -45Q-65 -44 -71 -93Q-12 -105 0 -45Z" fill="#4ba766" />
              {s >= 3 ? <path d="M0 -84Q11 -137 70 -132Q63 -83 0 -84Z" fill="#247e50" /> : null}
              {s === 4 ? (
                <path
                  d="M0 -150Q-38 -173 -20 -205Q-4 -202 0 -182Q11 -203 26 -205Q41 -169 0 -150"
                  fill="#f13d70"
                />
              ) : null}
              {s >= 5 ? (
                <>
                  {Array.from({ length: 6 }, (_, i) => (
                    <ellipse
                      key={i}
                      cy="-186"
                      rx="20"
                      ry="31"
                      fill={bloomColor}
                      transform={`rotate(${60 * i} 0 -152)`}
                    />
                  ))}
                  <circle cy="-152" r="26" fill="#ffda59" />
                </>
              ) : null}
            </g>
          </g>
        </g>
      ) : null}

      {/* Terracotta pot */}
      <path d="M140 251H280L267 324Q266 333 255 333H165Q154 333 153 324Z" fill="#f2b260" />
      <path d="M140 251H176V333H165Q154 333 153 324Z" fill="#e99a42" />
      <rect x="130" y="244" width="160" height="19" fill="#f4b562" />
      <rect x="130" y="244" width="46" height="19" fill="#e99a42" />

      {s === 5 ? (
        <>
          <path
            className="bloom-sparkle"
            d="M104 121v16m-8 -8h16"
            stroke="#e7b538"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            className="bloom-sparkle"
            style={{ animationDelay: '-1.4s' }}
            d="M320 145v18m-9 -9h18"
            stroke="#e7b538"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </>
      ) : null}
    </svg>
  );
}
