import { FLOWER_COLORS } from '../../domain/garden';

interface FlowerGroupProps {
  x: number;
  y: number;
  scale?: number;
  speciesIndex: number;
  thirsty?: boolean;
  animate?: boolean;
  label?: string;
  onSelect?: () => void;
}

export function FlowerGroup({
  x,
  y,
  scale = 1,
  speciesIndex,
  thirsty = false,
  animate = true,
  label,
  onSelect,
}: FlowerGroupProps) {
  const color = FLOWER_COLORS[speciesIndex % FLOWER_COLORS.length];
  const archetype = speciesIndex % 4;

  const petals =
    archetype === 1 ? (
      <>
        {Array.from({ length: 10 }, (_, a) => (
          <ellipse
            key={a}
            cy="-62"
            rx="5"
            ry="12"
            transform={`rotate(${36 * a} 0 -49)`}
            fill="#f7c641"
          />
        ))}
      </>
    ) : archetype === 2 ? (
      <path d="M-17 -69Q-7 -67 0 -57Q8 -67 17 -69V-51Q17 -35 0 -35Q-17 -35 -17 -51Z" fill="#ee8b6e" />
    ) : (
      <>
        {Array.from({ length: 6 }, (_, a) => (
          <ellipse
            key={a}
            cy="-62"
            rx="9"
            ry="14"
            transform={`rotate(${60 * a} 0 -49)`}
            fill={color}
          />
        ))}
      </>
    );

  const interactiveProps = onSelect
    ? {
        role: 'button' as const,
        tabIndex: 0,
        'aria-label': label ?? 'Inspect plant details',
        className: 'garden-plant-hit',
        onClick: onSelect,
        onKeyDown: (event: React.KeyboardEvent<SVGGElement>) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onSelect();
          }
        },
      }
    : {};

  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} {...interactiveProps}>
      {onSelect ? (
        <>
          <circle
            className="plant-hover-ring"
            cx="0"
            cy="-36"
            r="34"
            fill="#ffffff"
            opacity="0"
          />
          <rect x="-28" y="-78" width="56" height="86" fill="transparent" />
        </>
      ) : null}
      <ellipse rx="15" ry="4" fill="#487a3d" opacity="0.17" />
      <g transform={thirsty ? 'rotate(14)' : undefined} opacity={thirsty ? 0.57 : 1}>
        <g
          className={animate ? 'sway' : undefined}
          style={
            animate
              ? {
                  animationDuration: `${(4.2 + (speciesIndex % 5) * 0.45).toFixed(2)}s`,
                  animationDelay: `-${(speciesIndex * 0.43).toFixed(2)}s`,
                }
              : undefined
          }
        >
          <path
            d="M0 0Q-2 -25 0 -49"
            stroke={thirsty ? '#8f9e69' : '#267c4e'}
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          <path d="M0 -12Q-23 -10 -25 -28Q-6 -34 0 -12Z" fill="#51a467" />
          <path d="M0 -24Q5 -42 24 -39Q23 -23 0 -24Z" fill="#2f8654" />
          {petals}
          {archetype !== 2 ? (
            <circle cy="-49" r="10" fill={archetype === 1 ? '#795835' : '#ffd65b'} />
          ) : null}
        </g>
      </g>
    </g>
  );
}

export function PlantMiniIcon({ speciesIndex }: { speciesIndex: number }) {
  return (
    <svg viewBox="-30 -80 60 85" aria-hidden="true">
      <FlowerGroup x={0} y={0} scale={1} speciesIndex={speciesIndex} thirsty={false} animate={false} />
    </svg>
  );
}
