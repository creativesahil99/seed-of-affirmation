import { Button } from '../../components/Button';
import { PageHeader } from '../../components/PageHeader';
import {
  GARDEN_CAPACITY_PER_LAND,
  getPlantsForLand,
  resolveEffectiveLighting,
} from '../../domain/garden';
import { useAppStore } from '../../store/useAppStore';
import { GardenIllustration } from '../garden/GardenIllustration';

export function PlantingScreen() {
  const data = useAppStore((s) => s.data);
  const finishPlanting = useAppStore((s) => s.finishPlanting);

  const targetLandIndex = Math.floor(data.plants.length / GARDEN_CAPACITY_PER_LAND);
  const landPlants = getPlantsForLand(data.plants, targetLandIndex);

  return (
    <>
      <PageHeader
        title="Make room for growth."
        subtitle="Your new flower is finding its place in the garden."
      />
      <div className="card">
        <div className="scene">
          <GardenIllustration
            plants={landPlants}
            night={resolveEffectiveLighting(data.lighting) === 'night'}
            planting={true}
            plantingSpeciesIndex={data.plants.length}
          />
        </div>
        <div className="actions">
          <Button variant="secondary" onClick={finishPlanting}>
            Continue to my garden
          </Button>
        </div>
      </div>
    </>
  );
}
