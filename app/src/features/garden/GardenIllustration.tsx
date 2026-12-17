import { memo, useId } from 'react';
import { GARDEN_SLOT_COORDS } from '../../domain/garden';
import type { PlantRecord } from '../../domain/types';
import { FlowerGroup } from './FlowerSvg';

interface TreeProps {
  x: number;
  y: number;
  scale?: number;
  delaySeconds?: number;
  durationSeconds?: number;
}

function TreeSvg({
  x,
  y,
  scale = 1,
  delaySeconds = 0,
  durationSeconds = 6.2,
}: TreeProps) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse rx="38" ry="8" fill="#427a3c" opacity="0.12" />
      <path d="M-9 0Q-4 -25 -6 -73L6 -73Q3 -24 12 0Z" fill="#a4774e" />
      <path
        d="M0 -42L-25 -71M2 -52L28 -83"
        stroke="#a4774e"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <g
        className="sway"
        style={{
          animationDelay: `-${delaySeconds}s`,
          animationDuration: `${durationSeconds}s`,
        }}
      >
        <circle cx="-27" cy="-78" r="29" fill="#529954" />
        <circle cx="24" cy="-85" r="35" fill="#438e51" />
        <circle cx="-4" cy="-110" r="40" fill="#77b861" />
        <circle cx="25" cy="-111" r="25" fill="#91c66c" />
        <circle cx="-30" cy="-102" r="23" fill="#8dc56c" />
      </g>
    </g>
  );
}

const GRASS_TUFTS = Array.from({ length: 35 }, (_, i) => ({
  x: 12 + ((i * 83) % 677),
  y: 275 + ((i * 37) % 122),
}));

const FOREGROUND_GRASS_TUFTS = Array.from({ length: 28 }, (_, i) => ({
  x: 18 + ((i * 97) % 664),
  y: 422 + ((i * 53) % 235),
}));

const UPPER_SKY_STARS = [
  { x: 64, y: -188, r: 2.2, d: '-0.4s' },
  { x: 148, y: -112, r: 1.7, d: '-1.8s' },
  { x: 226, y: -206, r: 2.5, d: '-2.3s' },
  { x: 298, y: -134, r: 1.8, d: '-0.9s' },
  { x: 374, y: -192, r: 2.1, d: '-1.5s' },
  { x: 446, y: -96, r: 1.6, d: '-2.7s' },
  { x: 512, y: -178, r: 2.4, d: '-0.6s' },
  { x: 590, y: -124, r: 1.9, d: '-2.1s' },
  { x: 648, y: -202, r: 2.2, d: '-1.2s' },
  { x: 112, y: -42, r: 1.6, d: '-2.9s' },
  { x: 416, y: -32, r: 1.8, d: '-0.3s' },
  { x: 632, y: -48, r: 2.0, d: '-1.7s' },
] as const;

const STEPPING_STONES = [
  { cx: 344, cy: 442, rx: 24, ry: 8, rot: -4 },
  { cx: 372, cy: 486, rx: 28, ry: 9.5, rot: 5 },
  { cx: 332, cy: 534, rx: 32, ry: 11, rot: -6 },
  { cx: 368, cy: 588, rx: 36, ry: 12, rot: 4 },
  { cx: 336, cy: 646, rx: 42, ry: 14, rot: -3 },
] as const;

const FENCE_POSTS = Array.from({ length: 8 }, (_, i) => ({
  x: i * 26,
  y: 239 - i * 1.5,
}));

export interface GardenIllustrationProps {
  plants: ReadonlyArray<
    Pick<PlantRecord, 'species'> & Partial<Pick<PlantRecord, 'id' | 'date' | 'intention'>>
  >;
  night?: boolean;
  thirsty?: boolean;
  planting?: boolean;
  plantingSpeciesIndex?: number;
  waterAnimation?: boolean;
  fullScreen?: boolean;
  onSelectPlant?: (dateKey: string) => void;
}

export const GardenIllustration = memo(function GardenIllustration({
  plants,
  night = false,
  thirsty = false,
  planting = false,
  plantingSpeciesIndex = 0,
  waterAnimation = false,
  fullScreen = false,
  onSelectPlant,
}: GardenIllustrationProps) {
  const uid = useId();
  const skyGradId = `sky-${uid}`;
  const lawnGradId = `lawn-${uid}`;

  const n = plants.length;
  const hasMidScenery = n >= 8;
  const mature = n >= 21;
  const skyTop = night ? '#6b82b2' : '#83cfee';
  const skyBottom = night ? '#b1a9d1' : '#d6f3f5';

  const targetSlot = GARDEN_SLOT_COORDS[Math.min(29, n)];

  const placedPlants = plants
    .slice(0, 30)
    .map((plant, idx) => ({
      ...GARDEN_SLOT_COORDS[idx],
      plant,
      species: plant.species ?? idx,
      idx,
    }))
    .sort((a, b) => a.y - b.y);

  return (
    <svg
      viewBox={fullScreen ? '0 -240 700 920' : '0 0 700 405'}
      preserveAspectRatio={fullScreen ? 'xMidYMid slice' : 'xMidYMid meet'}
      role="img"
      aria-label={`${n} virtual plants in an animated garden`}
    >
      <defs>
        <linearGradient id={skyGradId} x2="0" y2="1">
          <stop stopColor={night ? '#4e6391' : '#6dc5eb'} />
          <stop offset="0.45" stopColor={skyTop} />
          <stop offset="1" stopColor={skyBottom} />
        </linearGradient>
        <linearGradient id={lawnGradId} x2="0" y2="1">
          <stop stopColor={night ? '#829c73' : '#bbdb77'} />
          <stop offset="0.58" stopColor={night ? '#536f60' : '#8ac35d'} />
          <stop offset="1" stopColor={night ? '#3c5447' : '#6aa648'} />
        </linearGradient>
      </defs>

      <rect
        y={fullScreen ? -240 : 0}
        width="700"
        height={fullScreen ? 645 : 405}
        fill={`url(#${skyGradId})`}
      />

      {/* Expanded full-screen upper sky atmosphere (stars/aurora at night, high clouds/birds in day) */}
      {fullScreen ? (
        night ? (
          <g aria-hidden="true">
            <path
              d="M-20 -130Q180 -195 360 -138T720 -165V-105Q520 -78 340 -106T-20 -78Z"
              fill="#8fd8b8"
              opacity="0.11"
            />
            <g fill="#fff7d9">
              {UPPER_SKY_STARS.map((s, idx) => (
                <circle
                  key={idx}
                  className="star-twinkle"
                  style={{ animationDelay: s.d }}
                  cx={s.x}
                  cy={s.y}
                  r={s.r}
                />
              ))}
            </g>
            <g className="cloud" style={{ animationDuration: '34s', animationDelay: '-7s' }} fill="#fff" opacity="0.22">
              <ellipse cx="260" cy="-98" rx="64" ry="16" />
              <circle cx="235" cy="-108" r="24" />
              <circle cx="268" cy="-118" r="28" />
            </g>
          </g>
        ) : (
          <g aria-hidden="true">
            <circle cx="350" cy="65" r="140" fill="#ffeb99" opacity="0.12" />
            <g className="cloud" style={{ animationDuration: '32s', animationDelay: '-5s' }} fill="#fff" opacity="0.72">
              <ellipse cx="220" cy="-120" rx="66" ry="17" />
              <circle cx="192" cy="-132" r="25" />
              <circle cx="226" cy="-142" r="32" />
              <circle cx="260" cy="-128" r="21" />
            </g>
            <g className="cloud" style={{ animationDuration: '38s', animationDelay: '-16s' }} fill="#fff" opacity="0.58">
              <ellipse cx="520" cy="-165" rx="54" ry="14" />
              <circle cx="498" cy="-174" r="21" />
              <circle cx="528" cy="-182" r="26" />
            </g>
            <g fill="none" stroke="#4f8ba6" strokeWidth="2.2" strokeLinecap="round" opacity="0.55">
              <path d="M430 -64q8 -8 16 0q8 -8 16 0" />
              <path d="M468 -86q6 -6 12 0q6 -6 12 0" />
              <path d="M160 -52q7 -7 14 0q7 -7 14 0" />
            </g>
          </g>
        )
      ) : null}

      {night ? (
        <>
          <path d="M367 30A34 34 0 1 0 394 85A36 36 0 0 1 367 30" fill="#fff1bd" />
          <g fill="#fff7d9">
            <circle className="star-twinkle" cx="100" cy="45" r="2" />
            <circle
              className="star-twinkle"
              style={{ animationDelay: '-1.3s' }}
              cx="520"
              cy="70"
              r="2"
            />
            <circle
              className="star-twinkle"
              style={{ animationDelay: '-2.6s' }}
              cx="620"
              cy="32"
              r="2.5"
            />
            <circle
              className="star-twinkle"
              style={{ animationDelay: '-0.8s' }}
              cx="210"
              cy="110"
              r="1.8"
            />
          </g>
        </>
      ) : (
        <>
          <circle cx="350" cy="65" r="32" fill="#ffdd70" />
          <circle cx="350" cy="65" r="43" fill="#ffdd70" opacity="0.16" />
        </>
      )}

      {/* Drifting clouds on independent asynchronous cycles */}
      <g className="cloud" style={{ animationDuration: '22s' }} fill="#fff" opacity="0.83">
        <ellipse cx="108" cy="63" rx="58" ry="16" />
        <circle cx="85" cy="52" r="23" />
        <circle cx="116" cy="39" r="31" />
        <circle cx="147" cy="55" r="21" />
      </g>
      <g
        className="cloud"
        style={{ animationDuration: '29s', animationDelay: '-11s' }}
        fill="#fff"
        opacity="0.84"
      >
        <ellipse cx="570" cy="89" rx="58" ry="15" />
        <circle cx="544" cy="77" r="24" />
        <circle cx="575" cy="64" r="30" />
        <circle cx="607" cy="80" r="18" />
      </g>

      {/* Rolling hills */}
      <g fill={night ? '#76927f' : '#80bc79'}>
        <path d="M0 234Q105 161 232 225T475 216T700 214V405H0Z" />
        <path d="M0 254Q166 199 338 244T700 233V405H0Z" fill={night ? '#8aa27e' : '#9bcf8a'} />
      </g>

      {/* Main meadow lawn (seamlessly extends to bottom in full-screen explorer) */}
      <path
        d={`M0 263Q172 227 350 252T700 248V${fullScreen ? 680 : 405}H0Z`}
        fill={`url(#${lawnGradId})`}
      />

      {/* Expanded full-screen foreground meadow: stepping-stone path, wildflowers, bushes & glow */}
      {fullScreen ? (
        <g aria-hidden="true">
          {/* Soft deeper foreground meadow undulation */}
          <path
            d="M0 510Q180 470 360 502T700 486V680H0Z"
            fill={night ? '#3f5a4c' : '#73b34f'}
            opacity="0.45"
          />

          {/* Winding stepping-stone garden path leading toward the flowers */}
          <g fill={night ? '#7a8a7e' : '#e4dcc7'} opacity={night ? 0.55 : 0.82}>
            {STEPPING_STONES.map((st, idx) => (
              <ellipse
                key={idx}
                cx={st.cx}
                cy={st.cy}
                rx={st.rx}
                ry={st.ry}
                transform={`rotate(${st.rot} ${st.cx} ${st.cy})`}
              />
            ))}
          </g>

          {/* Extra foreground grass tufts */}
          <g
            fill="none"
            stroke={night ? '#5a7a64' : '#5e963f'}
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.65"
          >
            {FOREGROUND_GRASS_TUFTS.map((tuft, idx) => (
              <path key={idx} d={`M${tuft.x} ${tuft.y}l-5 -8m5 8v-10m0 10l6 -7`} />
            ))}
          </g>

          {/* Soft foreground botanical corner bushes */}
          <g fill={night ? '#2f493c' : '#4e944b'}>
            <circle cx="18" cy="656" r="68" />
            <circle cx="88" cy="672" r="54" />
            <circle cx="678" cy="652" r="74" />
            <circle cx="604" cy="676" r="52" />
          </g>
          <g fill={night ? '#3b5c4b' : '#65ab5a'}>
            <circle cx="44" cy="678" r="46" />
            <circle cx="648" cy="678" r="48" />
          </g>

          {/* Tiny wildflower accents in foreground */}
          <g opacity="0.9">
            <circle cx="122" cy="542" r="4.5" fill="#ffda59" />
            <circle cx="142" cy="560" r="3.5" fill="#fff7e0" />
            <circle cx="556" cy="526" r="4.5" fill="#f58fa0" />
            <circle cx="582" cy="548" r="3.8" fill="#ffda59" />
            <circle cx="212" cy="612" r="4" fill="#a8c9ff" />
            <circle cx="496" cy="604" r="4.2" fill="#fff7e0" />
          </g>

          {/* Soft ambient fireflies at night */}
          {night ? (
            <g fill="#ffe894">
              <circle className="star-twinkle" cx="176" cy="472" r="3.2" opacity="0.85" />
              <circle
                className="star-twinkle"
                style={{ animationDelay: '-1.1s' }}
                cx="512"
                cy="456"
                r="2.8"
                opacity="0.8"
              />
              <circle
                className="star-twinkle"
                style={{ animationDelay: '-2.2s' }}
                cx="264"
                cy="576"
                r="3"
                opacity="0.75"
              />
              <circle
                className="star-twinkle"
                style={{ animationDelay: '-0.7s' }}
                cx="458"
                cy="558"
                r="3.2"
                opacity="0.82"
              />
            </g>
          ) : null}
        </g>
      ) : null}

      {/* Edge decorative bushes */}
      <g fill={night ? '#688d6d' : '#6bb16a'}>
        <circle cx="4" cy="249" r="29" />
        <circle cx="33" cy="241" r="25" />
        <circle cx="59" cy="253" r="19" />
        <circle cx="694" cy="244" r="35" />
        <circle cx="659" cy="251" r="23" />
      </g>

      {/* Progressive scenery: 8-20 plants (fence + right tree) */}
      {hasMidScenery ? (
        <>
          <g stroke="#b18a58" strokeLinecap="round">
            <path d="M0 253L185 241M0 265L185 253" strokeWidth="6" />
            {FENCE_POSTS.map((post, idx) => (
              <path key={idx} d={`M${post.x} ${post.y}v34`} strokeWidth="6" />
            ))}
          </g>
          <TreeSvg x={642} y={275} scale={1.55} delaySeconds={2} durationSeconds={6.8} />
        </>
      ) : null}

      {/* Progressive scenery: 21-30 plants (additional trees) */}
      {mature ? (
        <>
          <TreeSvg x={65} y={265} scale={1.05} delaySeconds={1.1} durationSeconds={5.7} />
          <TreeSvg x={504} y={251} scale={0.63} delaySeconds={3.4} durationSeconds={7.3} />
        </>
      ) : null}

      {/* Grass tufts */}
      <g fill="none" stroke="#72a651" strokeWidth="2" strokeLinecap="round" opacity="0.7">
        {GRASS_TUFTS.map((tuft, idx) => (
          <path key={idx} d={`M${tuft.x} ${tuft.y}l-5 -7m5 7v-9m0 9l6 -6`} />
        ))}
      </g>

      {/* Earned plants (stable deterministic positions, depth-sorted, tappable) */}
      {placedPlants.map((item) => {
        const plantDate = item.plant.date;
        const canTap = Boolean(onSelectPlant && plantDate);
        return (
          <FlowerGroup
            key={item.plant.id ?? `preview-${item.idx}`}
            x={item.x}
            y={item.y}
            scale={item.scale}
            speciesIndex={item.species}
            thirsty={thirsty}
            animate={true}
            label={
              plantDate
                ? `Plant ${item.idx + 1}, grown on ${plantDate}${
                    item.plant.intention ? ` (${item.plant.intention})` : ''
                  }`
                : undefined
            }
            onSelect={canTap && plantDate ? () => onSelectPlant?.(plantDate) : undefined}
          />
        );
      })}

      {/* Mature wildlife (daylight only): butterflies, gentle bee, and birds */}
      {mature && !night ? (
        <>
          <g transform="translate(150 200)">
            <g className="flutter">
              <g className="wing" fill="#f495b2">
                <ellipse cx="-7" cy="-4" rx="8" ry="12" transform="rotate(-25 -7 -4)" />
                <ellipse cx="7" cy="-4" rx="8" ry="12" transform="rotate(25 7 -4)" />
              </g>
              <path d="M0 -9V7" stroke="#785b62" strokeWidth="2" />
            </g>
          </g>
          <g transform="translate(430 207)">
            <g className="flutter" style={{ animationDelay: '-4s', animationDuration: '11s' }}>
              <g className="wing" fill="#e5b54d">
                <ellipse cx="-7" cy="-4" rx="8" ry="11" />
                <ellipse cx="7" cy="-4" rx="8" ry="11" />
              </g>
              <path d="M0 -8V7" stroke="#785b62" strokeWidth="2" />
            </g>
          </g>
          {/* Gentle bumblebee */}
          <g transform="translate(295 232)">
            <g className="bee-flight">
              <ellipse className="wing" cx="-2" cy="-7" rx="5" ry="3.5" fill="#ffffff" opacity="0.85" />
              <ellipse cx="0" cy="0" rx="7" ry="5" fill="#ffda59" />
              <path d="M-2 -4.5v9M2 -4.5v9" stroke="#20372e" strokeWidth="2" />
            </g>
          </g>
          <g
            className="cloud"
            style={{ animationDuration: '18s' }}
            stroke="#477c9b"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
          >
            <path d="M220 110q8 -8 16 0q8 -8 16 0M254 100q6 -6 12 0q6 -6 12 0" />
          </g>
        </>
      ) : null}

      {/* Gentle wind lines */}
      <g stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round">
        <path className="wind" d="M-20 190Q100 170 180 187T400 183" />
        <path
          className="wind"
          style={{ animationDelay: '-3s', animationDuration: '7.4s' }}
          d="M240 308Q330 289 420 305T725 298"
        />
      </g>

      {/* Improved planting transplant overlay: root ball + blue hand + release + settle water */}
      {planting ? (
        <>
          <ellipse cx={targetSlot.x} cy={targetSlot.y + 1} rx="25" ry="7" fill="#8b6d43" />
          <ellipse cx={targetSlot.x} cy={targetSlot.y} rx="18" ry="5" fill="#5e462a" opacity="0.6" />
          <g className="plant-in">
            <g className="plant-settle">
              {/* Root ball & organic roots */}
              <ellipse cx={targetSlot.x} cy={targetSlot.y + 1} rx="12" ry="6" fill="#795e40" />
              <path
                d={`M${targetSlot.x - 5} ${targetSlot.y + 4}q-3 7 -7 10M${targetSlot.x} ${targetSlot.y + 5}v11M${targetSlot.x + 5} ${targetSlot.y + 4}q3 7 7 9`}
                stroke="#b8986b"
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
              />
              <FlowerGroup
                x={targetSlot.x}
                y={targetSlot.y}
                scale={targetSlot.scale}
                speciesIndex={plantingSpeciesIndex}
                thirsty={false}
                animate={false}
              />
            </g>
          </g>
          <g transform={`translate(${targetSlot.x - 350} ${targetSlot.y - 340})`}>
            <g className="hand-in" fill="#2058e8">
              <path d="M700 228L517 224L435 192Q413 183 401 198L370 236Q364 246 372 253Q381 260 391 250L411 228V273Q411 285 424 285Q438 285 438 270Q452 280 462 267Q479 277 488 259L700 273Z" />
            </g>
          </g>
          {/* Gentle settling droplets right as the hand releases */}
          <g fill="#438ce3" aria-hidden="true">
            <path
              className="settle-drop"
              style={{ animationDelay: '1.65s' }}
              d={`M${targetSlot.x - 16} ${targetSlot.y - 44}q-5 8 0 11q5 -3 0 -11Z`}
            />
            <path
              className="settle-drop"
              style={{ animationDelay: '1.78s' }}
              d={`M${targetSlot.x + 2} ${targetSlot.y - 52}q-5 8 0 11q5 -3 0 -11Z`}
            />
            <path
              className="settle-drop"
              style={{ animationDelay: '1.9s' }}
              d={`M${targetSlot.x + 17} ${targetSlot.y - 42}q-5 8 0 11q5 -3 0 -11Z`}
            />
          </g>
        </>
      ) : null}

      {/* Watering droplets */}
      {waterAnimation ? (
        <>
          {Array.from({ length: 9 }, (_, i) => (
            <path
              key={i}
              className="droplet"
              style={{ animationDelay: `${(i * 0.11).toFixed(2)}s` }}
              d={`M${50 + i * 73} 190q-12 17 0 22q12 -5 0 -22Z`}
              fill="#438ce3"
            />
          ))}
        </>
      ) : null}
    </svg>
  );
});
