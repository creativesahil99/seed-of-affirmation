import type { ReactNode } from 'react';

export type IconName =
  | 'garden'
  | 'mic'
  | 'calendar'
  | 'user'
  | 'sun'
  | 'moon'
  | 'arrow'
  | 'drop'
  | 'sound'
  | 'soundOff'
  | 'check'
  | 'spark';

const ICON_PATHS: Record<IconName, ReactNode> = {
  garden: (
    <path d="M12 22V12M12 15C5 15 2 11 2 5c6 0 10 3 10 10ZM12 12C12 5 16 2 22 2c0 6-4 10-10 10Z" />
  ),
  mic: (
    <>
      <rect x="9" y="2" width="6" height="13" rx="3" />
      <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M7 2v6M17 2v6M3 11h18M8 15h2M14 15h2" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 22v-2a8 8 0 0 1 16 0v2" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" />
    </>
  ),
  moon: <path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z" />,
  arrow: <path d="M4 12h15M13 6l6 6-6 6" />,
  drop: <path d="M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13Z" />,
  sound: (
    <path d="M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14" />
  ),
  soundOff: (
    <path d="M3 9h4l5-5v16l-5-5H3zM16 9l5 6M21 9l-5 6" />
  ),
  check: <path d="m5 12 4 4L19 6" />,
  spark: <path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z" />,
};

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}
