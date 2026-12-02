import { Button } from '../../components/Button';
import { Icon } from '../../components/Icons';
import { useAppStore } from '../../store/useAppStore';
import { PotIllustration } from '../ritual/PotIllustration';

export function WelcomeScreen() {
  const beginRitual = useAppStore((s) => s.beginRitual);

  return (
    <section className="welcome">
      <div className="copy">
        <div className="eyebrow">A little moment for you</div>
        <h1>
          Good things
          <br />
          grow within.
        </h1>
        <p>
          Speak kind words to yourself and watch them become a living garden. A gentle daily ritual
          for your own pace of growth.
        </p>
        <Button variant="blue" onClick={() => beginRitual(false)}>
          Plant my first seed <Icon name="arrow" />
        </Button>
        <p className="small mt">Your first plant is free. No account needed.</p>
      </div>
      <div className="welcome-art">
        <PotIllustration stage={5} variant={0} />
      </div>
    </section>
  );
}
