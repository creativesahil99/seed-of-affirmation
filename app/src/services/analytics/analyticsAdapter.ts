/**
 * Privacy-first product milestone analytics contract.
 * Records ONLY non-PII lifecycle milestones (`activation`, `first_plant`, `return_day`, `expansion_interest`).
 * Strictly prohibits spoken transcripts, raw audio, custom names, emails, or affirmation text.
 */
export type ProductMilestoneName =
  | 'activation'
  | 'first_plant'
  | 'return_day'
  | 'expansion_interest';

export interface SafeMilestonePayload {
  event: ProductMilestoneName;
  dayCount?: number;
  gardenCount?: number;
}

const FORBIDDEN_KEYS = new Set([
  'transcript',
  'audio',
  'speech',
  'quote',
  'affirmation',
  'email',
  'name',
  'displayName',
  'text',
]);

export function sanitizeMilestonePayload(
  raw: Record<string, unknown> & { event: ProductMilestoneName }
): SafeMilestonePayload {
  const clean: SafeMilestonePayload = { event: raw.event };
  for (const [key, value] of Object.entries(raw)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    if (key === 'dayCount' && typeof value === 'number' && Number.isFinite(value)) {
      clean.dayCount = Math.max(0, Math.floor(value));
    }
    if (key === 'gardenCount' && typeof value === 'number' && Number.isFinite(value)) {
      clean.gardenCount = Math.max(1, Math.floor(value));
    }
  }
  return clean;
}

export interface AnalyticsAdapter {
  track(payload: SafeMilestonePayload): void;
}

export function createNoopAnalyticsAdapter(): AnalyticsAdapter {
  return {
    track() {
      // Disabled by default until explicit privacy-reviewed beta telemetry approval
    },
  };
}
