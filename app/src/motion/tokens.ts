import type { Transition, Variants } from 'motion/react';

/**
 * Centralized Apple / Linear / Stripe-inspired Motion Design Tokens.
 * Every duration, easing curve, spring physics preset, and stagger delay
 * lives here so every surface in Seed of Affirmation shares one calm,
 * cohesive, GPU-accelerated physical feel.
 */

export const DURATIONS = {
  instant: 0.14,
  fast: 0.22,
  base: 0.3,
  slow: 0.44,
} as const;

export const EASINGS = {
  /** Primary editorial deceleration (Apple / Linear ease-out) */
  editorial: [0.22, 1, 0.36, 1] as const,
  /** Calm symmetric ease for opacity & color transitions */
  calm: [0.4, 0, 0.2, 1] as const,
  /** Soft exit acceleration */
  exit: [0.4, 0, 1, 1] as const,
} as const;

export const SPRINGS = {
  /** Shared-layout tab pills, segmented controls, switches */
  snappy: {
    type: 'spring',
    stiffness: 420,
    damping: 34,
    mass: 0.8,
  } satisfies Transition,

  /** Modals, bottom sheets, walkthrough spotlight morphing */
  gentle: {
    type: 'spring',
    stiffness: 320,
    damping: 32,
    mass: 0.9,
  } satisfies Transition,

  /** Tactile button press/release, repetition dots, checkmarks */
  tactile: {
    type: 'spring',
    stiffness: 520,
    damping: 30,
    mass: 0.7,
  } satisfies Transition,

  /** iOS-style mobile bottom sheet glide */
  sheet: {
    type: 'spring',
    stiffness: 360,
    damping: 36,
    mass: 0.85,
  } satisfies Transition,
} as const;

export const STAGGER = {
  tight: 0.032,
  base: 0.048,
  relaxed: 0.07,
} as const;

export const VIEWPORT_REVEAL = {
  once: true,
  amount: 0.12,
} as const;

export const TRANSITIONS = {
  page: {
    duration: DURATIONS.fast,
    ease: EASINGS.editorial,
  } satisfies Transition,
  fade: {
    duration: DURATIONS.instant,
    ease: EASINGS.calm,
  } satisfies Transition,
  quoteSwap: {
    duration: DURATIONS.fast,
    ease: EASINGS.editorial,
  } satisfies Transition,
  backdrop: {
    duration: 0.2,
    ease: EASINGS.calm,
  } satisfies Transition,
} as const;

export const STAGGER_CONTAINER_VARIANTS: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: STAGGER.base,
      delayChildren: 0.02,
    },
  },
};

export const STAGGER_ITEM_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: DURATIONS.base,
      ease: EASINGS.editorial,
    },
  },
};

export const STEP_SLIDE_VARIANTS: Variants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 22 : -22,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: {
      duration: DURATIONS.base,
      ease: EASINGS.editorial,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -16 : 16,
    transition: {
      duration: DURATIONS.instant,
      ease: EASINGS.exit,
    },
  }),
};
