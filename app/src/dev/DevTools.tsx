import { Button } from '../components/Button';
import { useAppStore } from '../store/useAppStore';

/**
 * Developer-only simulation controls.
 * Strictly guarded by `import.meta.env.DEV` so release builds never include demo controls.
 */
export function DevTools() {
  const devShiftDay = useAppStore((s) => s.devShiftDay);
  const openModal = useAppStore((s) => s.openModal);

  if (!import.meta.env.DEV) {
    return null;
  }

  return (
    <details className="demo" data-testid="dev-tools">
      <summary>Developer simulation tools (dev build only)</summary>
      <p className="small mt">
        Simulate daily progression locally without waiting. Automatically excluded from production
        builds.
      </p>
      <div className="actions">
        <Button variant="outline" onClick={() => devShiftDay(1)}>
          Next day
        </Button>
        <Button variant="outline" onClick={() => devShiftDay(2)}>
          Skip a day
        </Button>
        <Button variant="outline" onClick={() => openModal({ type: 'confirmFullDemo' })}>
          Preview full garden
        </Button>
        <Button variant="outline" onClick={() => openModal({ type: 'confirmReset' })}>
          Reset
        </Button>
      </div>
    </details>
  );
}
