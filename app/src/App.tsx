import { useEffect } from 'react';
import { AppShell } from './components/AppShell';
import { BrandPreloader } from './components/BrandPreloader';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { ThemeChoiceModal } from './components/ThemeChoiceModal';
import { Toast } from './components/Toast';
import { DevTools } from './dev/DevTools';
import { applyThemeToDocument } from './domain/theme';
import { probeCustomTtsCapability, wakeDirectTtsServer } from './services/speech/customVoiceCache';
import { ExpandScreen } from './features/expansion/ExpandScreen';
import { GardenScreen } from './features/garden/GardenScreen';
import { GrowthScreen } from './features/growth/GrowthScreen';
import { AppModals } from './features/modals/AppModals';
import { WelcomeScreen } from './features/onboarding/WelcomeScreen';
import { ProfileScreen } from './features/profile/ProfileScreen';
import { BloomScreen } from './features/ritual/BloomScreen';
import { CelebrateScreen } from './features/ritual/CelebrateScreen';
import { IntentionScreen } from './features/ritual/IntentionScreen';
import { PlantingScreen } from './features/ritual/PlantingScreen';
import { RitualScreen } from './features/ritual/RitualScreen';
import { MotionProvider } from './motion/MotionPrimitives';
import { useAppStore } from './store/useAppStore';

export function App() {
  const hydrated = useAppStore((s) => s.hydrated);
  const view = useAppStore((s) => s.view);
  const motion = useAppStore((s) => s.data.motion);
  const theme = useAppStore((s) => s.data.theme);
  const sound = useAppStore((s) => s.data.sound);
  const lighting = useAppStore((s) => s.data.lighting);
  const bgm = useAppStore((s) => s.data.bgm);
  const intention = useAppStore((s) => s.data.draft?.intention ?? s.data.intention);
  const speakingTts = useAppStore((s) => s.speakingTts);
  const listening = useAppStore((s) => s.listening);
  const guidedPhase = useAppStore((s) => s.guidedPhase);
  const autoFlowPhase = useAppStore((s) => s.autoFlowPhase);
  const plantCount = useAppStore((s) => s.data.plants.length);
  const clockTick = useAppStore((s) => s.clockTick);
  const pageHidden = useAppStore((s) => s.pageHidden);
  const hydrate = useAppStore((s) => s.hydrate);
  const initCloudListeners = useAppStore((s) => s.initCloudListeners);
  const syncFromPopState = useAppStore((s) => s.syncFromPopState);
  const setPageHidden = useAppStore((s) => s.setPageHidden);
  const checkForegroundReminder = useAppStore((s) => s.checkForegroundReminder);
  const bumpClockTick = useAppStore((s) => s.bumpClockTick);
  const syncGardenAmbience = useAppStore((s) => s.syncGardenAmbience);
  const stopMic = useAppStore((s) => s.stopMic);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!hydrated) return;
    return initCloudListeners();
  }, [hydrated, initCloudListeners]);

  useEffect(() => {
    document.body.classList.toggle('motion-off', !motion);
  }, [motion]);

  useEffect(() => {
    applyThemeToDocument(theme);
    if (theme !== 'system' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyThemeToDocument('system');
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, [theme]);

  useEffect(() => {
    document.body.classList.toggle('page-hidden', pageHidden);
  }, [pageHidden]);

  // Pre-wake the Kokoro studio voice server on app startup & keep it warm while the app is open
  // so custom affirmations synthesize in seconds instead of waiting on a cold container boot.
  useEffect(() => {
    if (!hydrated || import.meta.env.MODE === 'test') return;
    void probeCustomTtsCapability().then((ok) => {
      if (ok) wakeDirectTtsServer();
    });
    const keepAlive = setInterval(() => {
      if (!document.hidden) wakeDirectTtsServer();
    }, 9 * 60_000);
    return () => clearInterval(keepAlive);
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    syncGardenAmbience();
  }, [
    hydrated,
    view,
    sound,
    lighting,
    bgm,
    intention,
    speakingTts,
    listening,
    guidedPhase,
    autoFlowPhase,
    plantCount,
    clockTick,
    pageHidden,
    syncGardenAmbience,
  ]);

  useEffect(() => {
    const onPopState = () => syncFromPopState();
    const onVisibilityChange = () => {
      setPageHidden(document.hidden);
      if (document.hidden) {
        stopMic();
      }
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onPopState);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onPopState);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [syncFromPopState, setPageHidden, stopMic]);

  useEffect(() => {
    const interval = setInterval(() => {
      checkForegroundReminder();
      bumpClockTick();
    }, 60_000);
    return () => clearInterval(interval);
  }, [checkForegroundReminder, bumpClockTick]);

  if (!hydrated) {
    return (
      <MotionProvider enabled={motion}>
        <BrandPreloader ready={false} motionEnabled={motion} />
      </MotionProvider>
    );
  }

  const screen = (() => {
    switch (view) {
      case 'welcome':
        return <WelcomeScreen />;
      case 'intention':
        return <IntentionScreen />;
      case 'ritual':
        return <RitualScreen />;
      case 'bloom':
        return <BloomScreen />;
      case 'planting':
        return <PlantingScreen />;
      case 'celebrate':
        return <CelebrateScreen />;
      case 'growth':
        return <GrowthScreen />;
      case 'profile':
        return <ProfileScreen />;
      case 'expand':
        return <ExpandScreen />;
      case 'garden':
      default:
        return <GardenScreen />;
    }
  })();

  return (
    <MotionProvider enabled={motion}>
      <AppShell footer={import.meta.env.DEV ? <DevTools /> : null}>
        {screen}
        <PwaUpdateBanner />
      </AppShell>
      <BrandPreloader ready={hydrated} motionEnabled={motion} />
      <AppModals />
      <ThemeChoiceModal />
      <Toast />
    </MotionProvider>
  );
}

export default App;
