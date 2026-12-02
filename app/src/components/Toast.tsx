import { useAppStore } from '../store/useAppStore';

export function Toast() {
  const message = useAppStore((s) => s.toastMessage);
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
