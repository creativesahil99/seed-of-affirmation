/**
 * Motion renderer boundary for Seed of Affirmation.
 * SVG + CSS is the active production renderer until user-approved, license-cleared `.riv` files exist.
 * When `.riv` assets are introduced, `@rive-app/react-canvas` can be lazy-loaded behind this contract
 * without changing any feature screen or domain logic.
 */
export type MotionRendererMode = 'svg' | 'rive';

export type RiveSlotId = 'ritual-pot-growth' | 'hand-transplant' | 'garden-ambience';

export interface RiveAssetManifestEntry {
  slot: RiveSlotId;
  assetUrl: string;
  stateMachineName: string;
  licenseVerified: boolean;
}

const APPROVED_RIVE_MANIFEST: Partial<Record<RiveSlotId, RiveAssetManifestEntry>> = {};

export function getRendererModeForSlot(slot: RiveSlotId): MotionRendererMode {
  const entry = APPROVED_RIVE_MANIFEST[slot];
  return entry && entry.licenseVerified ? 'rive' : 'svg';
}
