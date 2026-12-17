import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IS_TEST_ENV } from '../motion/MotionPrimitives';
import { SPRINGS, TRANSITIONS } from '../motion/tokens';
import { Icon } from './Icons';

interface ModalProps {
  isOpen: boolean;
  ariaLabel: string;
  onClose: () => void;
  children: ReactNode;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function useIsMobileSheet(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 700 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 700px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  return isMobile;
}

export function Modal({ isOpen, ariaLabel, onClose, children }: ModalProps) {
  const dialogRef = useRef<HTMLElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const isMobile = useIsMobileSheet();

  // Lock background scrolling while open so the page behind a sheet never drags or bounces.
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    document.body.classList.add('modal-open');
    return () => {
      document.body.classList.remove('modal-open');
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const dialog = dialogRef.current;
    // Only move initial focus into the dialog when opening — never steal focus from an input inside it
    if (dialog && !dialog.contains(document.activeElement)) {
      const focusables = dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        dialog.focus();
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key === 'Tab' && dialog) {
        const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen]);

  if (IS_TEST_ENV) {
    if (!isOpen) return null;
    const testContent = (
      <div
        className="modal-backdrop"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
      >
        <section
          ref={dialogRef}
          className="modal"
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          tabIndex={-1}
        >
          <button
            type="button"
            className="modal-close"
            aria-label="Close dialog"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
          {children}
        </section>
      </div>
    );
    return typeof document !== 'undefined' ? createPortal(testContent, document.body) : testContent;
  }

  const animatedContent = (
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          key="modal-backdrop"
          className={`modal-backdrop ${isMobile ? 'modal-backdrop-sheet' : ''}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={TRANSITIONS.backdrop}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              onClose();
            }
          }}
        >
          <motion.section
            ref={dialogRef}
            className={`modal ${isMobile ? 'modal-sheet' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            tabIndex={-1}
            initial={
              isMobile
                ? { opacity: 0.5, y: 56 }
                : { opacity: 0, scale: 0.96, y: 12 }
            }
            animate={
              isMobile
                ? { opacity: 1, y: 0 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              isMobile
                ? { opacity: 0, y: 48, transition: { duration: 0.18, ease: [0.4, 0, 1, 1] } }
                : { opacity: 0, scale: 0.97, y: 8, transition: { duration: 0.15, ease: [0.4, 0, 1, 1] } }
            }
            transition={isMobile ? SPRINGS.sheet : SPRINGS.gentle}
          >
            {isMobile ? <span className="modal-sheet-handle" aria-hidden="true" /> : null}
            <button
              type="button"
              className="modal-close"
              aria-label="Close dialog"
              onClick={onClose}
            >
              <Icon name="close" />
            </button>
            {children}
          </motion.section>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );

  return typeof document !== 'undefined'
    ? createPortal(animatedContent, document.body)
    : animatedContent;
}
