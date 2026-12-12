import { AnimatePresence, motion } from 'motion/react';
import { IS_TEST_ENV } from '../motion/MotionPrimitives';
import { SPRINGS } from '../motion/tokens';
import { useAppStore } from '../store/useAppStore';

export function Toast() {
  const message = useAppStore((s) => s.toastMessage);

  if (IS_TEST_ENV) {
    return (
      <div aria-live="polite" aria-atomic="true">
        {message ? (
          <div className="toast" role="status">
            {message}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div aria-live="polite" aria-atomic="true">
      <AnimatePresence>
        {message ? (
          <motion.div
            key={message}
            className="toast"
            role="status"
            initial={{ opacity: 0, y: 14, scale: 0.96, x: '-50%' }}
            animate={{ opacity: 1, y: 0, scale: 1, x: '-50%' }}
            exit={{ opacity: 0, y: 10, scale: 0.97, x: '-50%', transition: { duration: 0.15 } }}
            transition={SPRINGS.snappy}
          >
            {message}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
