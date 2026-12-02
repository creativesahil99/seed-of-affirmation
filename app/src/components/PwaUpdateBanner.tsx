import { useEffect, useState } from 'react';
import {
  applyPwaUpdate,
  dismissPwaUpdate,
  subscribePwaState,
  type PwaUpdateState,
} from '../services/pwa/registerPwa';
import { useAppStore } from '../store/useAppStore';
import { Button } from './Button';

export function PwaUpdateBanner() {
  const view = useAppStore((s) => s.view);
  const [pwaState, setPwaState] = useState<PwaUpdateState>({
    updateAvailable: false,
    offlineReady: false,
  });

  useEffect(() => subscribePwaState(setPwaState), []);

  // Never interrupt an active ritual or planting animation with a refresh banner
  if (!pwaState.updateAvailable || view === 'ritual' || view === 'planting') {
    return null;
  }

  return (
    <div className="notice green mt" role="status" aria-live="polite" data-testid="pwa-update-banner">
      <div className="between" style={{ flexWrap: 'wrap' }}>
        <span>A newer version of Seed of Affirmation is ready.</span>
        <div style={{ display: 'flex', gap: '8px' }}>
          <Button variant="primary" onClick={() => void applyPwaUpdate()}>
            Refresh now
          </Button>
          <Button variant="text" onClick={dismissPwaUpdate}>
            Later
          </Button>
        </div>
      </div>
    </div>
  );
}
