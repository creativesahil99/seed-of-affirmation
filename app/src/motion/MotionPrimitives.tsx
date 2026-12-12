import { MotionConfig, motion } from 'motion/react';
import type { ReactNode } from 'react';
import {
  DURATIONS,
  EASINGS,
  STAGGER_CONTAINER_VARIANTS,
  STAGGER_ITEM_VARIANTS,
  VIEWPORT_REVEAL,
} from './tokens';

export const IS_TEST_ENV = import.meta.env.MODE === 'test';

/**
 * Root motion provider synchronized with both OS `prefers-reduced-motion`
 * and the in-app Motion toggle (`enabled = false` forces `reducedMotion="always"`).
 */
export function MotionProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: ReactNode;
}) {
  return (
    <MotionConfig reducedMotion={IS_TEST_ENV || !enabled ? 'always' : 'user'}>
      {children}
    </MotionConfig>
  );
}

/**
 * Subtle GPU-accelerated scroll-triggered content reveal (`transform` + `opacity` only).
 * Uses `viewport={{ once: true }}` so scrolled cards never flicker on scroll-back.
 */
export function ScrollReveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  if (IS_TEST_ENV) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT_REVEAL}
      transition={{
        duration: DURATIONS.base,
        delay,
        ease: EASINGS.editorial,
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Staggered list/grid entrance container (`35–48ms` micro-stagger).
 */
export function StaggerGroup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  if (IS_TEST_ENV) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      variants={STAGGER_CONTAINER_VARIANTS}
      initial="hidden"
      animate="visible"
    >
      {children}
    </motion.div>
  );
}

/**
 * Individual staggered item inside `StaggerGroup`.
 */
export function StaggerItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  if (IS_TEST_ENV) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div className={className} variants={STAGGER_ITEM_VARIANTS}>
      {children}
    </motion.div>
  );
}

/**
 * Calm botanical shimmer skeleton for loading / hydration states.
 */
export function ShimmerSkeleton({
  height = 18,
  width = '100%',
  radius = 12,
  className = '',
}: {
  height?: number | string;
  width?: number | string;
  radius?: number | string;
  className?: string;
}) {
  return (
    <span
      className={`shimmer-skeleton ${className}`.trim()}
      aria-hidden="true"
      style={{
        display: 'block',
        height: typeof height === 'number' ? `${height}px` : height,
        width: typeof width === 'number' ? `${width}px` : width,
        borderRadius: typeof radius === 'number' ? `${radius}px` : radius,
      }}
    />
  );
}
