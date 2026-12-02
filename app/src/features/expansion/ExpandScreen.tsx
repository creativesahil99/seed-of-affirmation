import { Button } from '../../components/Button';
import { PageHeader } from '../../components/PageHeader';
import { isGardenFull } from '../../domain/ritual';
import { useAppStore } from '../../store/useAppStore';
import { GardenIllustration } from '../garden/GardenIllustration';

const PREVIEW_FULL_PLANTS = Array.from({ length: 30 }, (_, i) => ({ species: i }));

export function ExpandScreen() {
  const data = useAppStore((s) => s.data);
  const navigate = useAppStore((s) => s.navigate);
  const unlockSimulatedExpansion = useAppStore((s) => s.unlockSimulatedExpansion);

  const full = isGardenFull(data);

  return (
    <>
      <PageHeader
        title="More room to flourish."
        subtitle="Your existing garden will always be yours."
      />
      <div className="ritual-layout">
        <div className="scene">
          <GardenIllustration plants={PREVIEW_FULL_PLANTS} night={false} />
        </div>
        <section className="card">
          <div className="eyebrow">Garden expansion</div>
          <h2 className="mt">A new little world.</h2>
          <p className="mt">
            Unlock another 30 plant spaces after filling your existing land. Keep practicing for
            free, whether or not you expand.
          </p>
          <div className="mt">
            <h1>$1.00</h1>
            <p>One-time expansion · simulated preview (no payment collected)</p>
          </div>
          <div className="mt stack">
            <Button
              variant="blue"
              fullWidth
              disabled={!full}
              onClick={unlockSimulatedExpansion}
            >
              {full ? 'Unlock 30 spaces · preview' : 'Available when your garden is full'}
            </Button>
            <Button variant="text" fullWidth onClick={() => navigate('garden')}>
              Back to my garden
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
