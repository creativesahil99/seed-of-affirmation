import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { PageHeader } from '../../components/PageHeader';
import { isGardenFull } from '../../domain/ritual';
import { useAppStore } from '../../store/useAppStore';
import { PotIllustration } from './PotIllustration';

export function BloomScreen() {
  const data = useAppStore((s) => s.data);
  const triggerPlanting = useAppStore((s) => s.triggerPlanting);

  const practiceOnly = Boolean(data.draft?.practice) || isGardenFull(data);

  return (
    <div className="bloom-screen">
      <PageHeader
        title="Look what you’ve grown."
        subtitle="Every small moment of care has helped your seed bloom."
      />
      <div className="ritual-layout">
        <div className="art-panel">
          <PotIllustration stage={5} variant={data.plants.length} />
        </div>
        <section className="card">
          <div className="eyebrow">5 / 5 repetitions complete</div>
          <h2 className="mt">Your flower is ready.</h2>
          <p className="mt">
            {practiceOnly
              ? 'You can finish your daily practice even without collecting another plant.'
              : 'Give your new flower a home in your personal garden.'}
          </p>
          <div className="mt">
            <Button variant="blue" fullWidth onClick={triggerPlanting}>
              {practiceOnly ? (
                'Finish my practice'
              ) : (
                <>
                  Plant in my garden <Icon name="arrow" />
                </>
              )}
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}
