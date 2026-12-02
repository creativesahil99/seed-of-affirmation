import {
  BASE_GARDEN_CAPACITY,
  computeAuthoritativeCapacity,
  type CloudEntitlementDoc,
  type CloudTransactionStore,
  type CloudUserProfile,
} from './rewardTransaction.js';

export const EXPANSION_SKU = 'garden_plot_30_usd1';
export const EXPANSION_PRICE_CENTS = 100;
export const EXPANSION_CURRENCY = 'USD';

export type SandboxBillingProvider =
  | 'test_sandbox_web'
  | 'test_sandbox_play'
  | 'test_sandbox_apple';

export type LiveBillingProvider = 'stripe_web' | 'google_play' | 'apple_app_store';

export type BillingProvider = SandboxBillingProvider | LiveBillingProvider;

export const SANDBOX_PROVIDERS: readonly SandboxBillingProvider[] = [
  'test_sandbox_web',
  'test_sandbox_play',
  'test_sandbox_apple',
] as const;

export const LIVE_PROVIDERS: readonly LiveBillingProvider[] = [
  'stripe_web',
  'google_play',
  'apple_app_store',
] as const;

export function isSandboxProvider(provider: string): provider is SandboxBillingProvider {
  return (SANDBOX_PROVIDERS as readonly string[]).includes(provider);
}

export function isLiveProvider(provider: string): provider is LiveBillingProvider {
  return (LIVE_PROVIDERS as readonly string[]).includes(provider);
}

const SAFE_TX_RE = /^[A-Za-z0-9._:-]{6,120}$/;

export function buildDeterministicEntitlementId(provider: BillingProvider, transactionId: string): string {
  const sanitized = transactionId.trim().replace(/[^A-Za-z0-9._-]/g, '_');
  return `${provider}__${sanitized}`;
}

export interface VerifyExpansionPurchaseInput {
  uid: string;
  isAnonymous: boolean;
  provider: string;
  sku: string;
  transactionId: string;
  receiptOrToken?: string;
  liveBillingEnabled: boolean;
  serverNowUtc?: Date;
}

export interface VerifyExpansionPurchaseResult {
  status: 'granted' | 'already_granted';
  entitlement: CloudEntitlementDoc;
  authoritativeCapacity: number;
  totalActivePlots: number;
}

/**
 * Server-authoritative, idempotent $1 garden expansion verification & ledger grant.
 * - Never trusts client capacity flags; always computes capacity from active ledger entries.
 * - Rejects live billing providers when `liveBillingEnabled` is false (no live charges without approval).
 * - Deduplicates repeated receipts/webhooks by deterministic `provider__transactionId`.
 */
export async function executeVerifyExpansionPurchase(
  store: CloudTransactionStore,
  input: VerifyExpansionPurchaseInput
): Promise<VerifyExpansionPurchaseResult> {
  if (!store.getEntitlement || !store.setEntitlement) {
    throw new Error('STORE_MISCONFIGURED: Entitlement persistence methods are required.');
  }
  if (input.sku !== EXPANSION_SKU) {
    throw new Error(`INVALID_SKU: Expected ${EXPANSION_SKU}.`);
  }

  const txId = input.transactionId.trim();
  if (!SAFE_TX_RE.test(txId)) {
    throw new Error('INVALID_TRANSACTION_ID: Transaction identifier format is invalid.');
  }

  const sandbox = isSandboxProvider(input.provider);
  const live = isLiveProvider(input.provider);
  if (!sandbox && !live) {
    throw new Error('UNSUPPORTED_PROVIDER: Unknown purchase verification provider.');
  }

  if (live && !input.liveBillingEnabled) {
    throw new Error(
      'LIVE_BILLING_DISABLED: Live payments are disabled until explicitly approved and verified.'
    );
  }

  if (live && (!input.receiptOrToken || input.receiptOrToken.trim().length < 16)) {
    throw new Error('MISSING_RECEIPT: Verified store receipt or payment token is required.');
  }

  const provider = input.provider as BillingProvider;
  const entitlementId = buildDeterministicEntitlementId(provider, txId);
  const now = input.serverNowUtc ?? new Date();

  const [existingEntitlement, allEntitlements, existingProfile] = await Promise.all([
    store.getEntitlement(input.uid, entitlementId),
    store.listEntitlements(input.uid),
    store.getProfile(input.uid),
  ]);

  if (existingEntitlement) {
    const authoritativeCapacity = computeAuthoritativeCapacity(allEntitlements);
    const totalActivePlots = allEntitlements.filter(
      (e) => e.type === 'garden_plot_30' && e.status === 'active'
    ).length;
    return {
      status: 'already_granted',
      entitlement: existingEntitlement,
      authoritativeCapacity,
      totalActivePlots,
    };
  }

  const entitlement: CloudEntitlementDoc = {
    id: entitlementId,
    type: 'garden_plot_30',
    status: 'active',
    provider,
    transactionId: txId,
    grantedAtIso: now.toISOString(),
    sku: EXPANSION_SKU,
    amountCents: EXPANSION_PRICE_CENTS,
    currency: EXPANSION_CURRENCY,
    mode: sandbox ? 'sandbox' : 'live',
  };

  await store.setEntitlement(input.uid, entitlement);

  const nextEntitlements = [...allEntitlements, entitlement];
  const authoritativeCapacity = computeAuthoritativeCapacity(nextEntitlements);
  const totalActivePlots = nextEntitlements.filter(
    (e) => e.type === 'garden_plot_30' && e.status === 'active'
  ).length;

  const nextProfile: CloudUserProfile = {
    schemaVersion: 2,
    displayName: existingProfile?.displayName ?? null,
    isAnonymous: input.isAnonymous,
    watered: existingProfile?.watered ?? null,
    timezone: existingProfile?.timezone ?? 'UTC',
    capacity: authoritativeCapacity,
    started: existingProfile?.started ?? true,
    updatedAtIso: now.toISOString(),
  };
  await store.setProfile(input.uid, nextProfile);

  return {
    status: 'granted',
    entitlement,
    authoritativeCapacity,
    totalActivePlots,
  };
}

export interface RestoreEntitlementsResult {
  authoritativeCapacity: number;
  totalActivePlots: number;
  activeEntitlements: CloudEntitlementDoc[];
}

/**
 * Server-authoritative entitlement restoration for reinstalls and multi-device sign-ins.
 * Recomputes garden capacity purely from durable active entitlements.
 */
export async function executeRestoreEntitlements(
  store: CloudTransactionStore,
  uid: string,
  isAnonymous: boolean,
  serverNowUtc?: Date
): Promise<RestoreEntitlementsResult> {
  const [allEntitlements, existingProfile] = await Promise.all([
    store.listEntitlements(uid),
    store.getProfile(uid),
  ]);

  const activeEntitlements = allEntitlements.filter(
    (e) => e.type === 'garden_plot_30' && e.status === 'active'
  );
  const authoritativeCapacity = Math.max(
    BASE_GARDEN_CAPACITY,
    computeAuthoritativeCapacity(allEntitlements)
  );

  if (existingProfile && existingProfile.capacity !== authoritativeCapacity) {
    await store.setProfile(uid, {
      ...existingProfile,
      isAnonymous,
      capacity: authoritativeCapacity,
      updatedAtIso: (serverNowUtc ?? new Date()).toISOString(),
    });
  }

  return {
    authoritativeCapacity,
    totalActivePlots: activeEntitlements.length,
    activeEntitlements,
  };
}
