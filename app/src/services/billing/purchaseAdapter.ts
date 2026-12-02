import { httpsCallable } from 'firebase/functions';
import { GARDEN_CAPACITY_PER_LAND } from '../../domain/garden';
import { getFirebaseServices } from '../firebase/config';
import { getRuntimePlatform, type RuntimePlatform } from '../native/platform';

export const EXPANSION_PRODUCT_SKU = 'garden_plot_30_usd1';
export const CUSTOM_AFFIRMATIONS_PRODUCT_SKU = 'custom_affirmations_usd2';
export const LOCAL_LEDGER_STORAGE_KEY = 'seed-entitlement-ledger-v1';

export type SandboxPurchaseProvider =
  | 'test_sandbox_web'
  | 'test_sandbox_play'
  | 'test_sandbox_apple';

export interface ExpansionProductInfo {
  sku: string;
  displayPrice: string;
  platform: RuntimePlatform;
  provider: SandboxPurchaseProvider;
  channelLabel: string;
  isLiveBillingEnabled: boolean;
}

export interface LocalEntitlementRecord {
  id: string;
  sku: string;
  provider: SandboxPurchaseProvider;
  transactionId: string;
  status: 'active' | 'revoked';
  mode: 'sandbox';
  grantedAtIso: string;
}

export interface PurchaseExpansionResult {
  ok: boolean;
  status: 'granted' | 'already_granted' | 'error';
  authoritativeCapacity: number;
  totalActivePlots: number;
  customAffirmationsUnlocked: boolean;
  transactionId?: string;
  message: string;
}

export interface RestorePurchasesResult {
  ok: boolean;
  authoritativeCapacity: number;
  totalActivePlots: number;
  customAffirmationsUnlocked: boolean;
  message: string;
}

export interface PurchaseAdapter {
  getExpansionProduct(): ExpansionProductInfo;
  getCustomAffirmationsProduct(): ExpansionProductInfo;
  purchaseExpansionTest(transactionId?: string): Promise<PurchaseExpansionResult>;
  purchaseCustomAffirmationsTest(transactionId?: string): Promise<PurchaseExpansionResult>;
  restorePurchases(): Promise<RestorePurchasesResult>;
}

export function resolveSandboxProvider(platform: RuntimePlatform): SandboxPurchaseProvider {
  if (platform === 'android') return 'test_sandbox_play';
  if (platform === 'ios') return 'test_sandbox_apple';
  return 'test_sandbox_web';
}

export function describeSandboxChannel(platform: RuntimePlatform): string {
  if (platform === 'android') {
    return 'Google Play Billing · sandbox test (no real charge)';
  }
  if (platform === 'ios') {
    return 'Apple StoreKit · sandbox test (no real charge)';
  }
  return 'Web checkout · sandbox test (no real charge)';
}

function readLocalLedger(): LocalEntitlementRecord[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_LEDGER_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LocalEntitlementRecord =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as LocalEntitlementRecord).id === 'string' &&
        typeof (item as LocalEntitlementRecord).transactionId === 'string'
    );
  } catch {
    return [];
  }
}

function writeLocalLedger(records: LocalEntitlementRecord[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LOCAL_LEDGER_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function clearLocalEntitlementLedger(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(LOCAL_LEDGER_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

function computeLocalEntitlements(records: readonly LocalEntitlementRecord[]): {
  activePlots: number;
  capacity: number;
  customAffirmationsUnlocked: boolean;
} {
  const activePlots = records.filter(
    (r) => r.sku === EXPANSION_PRODUCT_SKU && r.status === 'active'
  ).length;
  const customAffirmationsUnlocked = records.some(
    (r) => r.sku === CUSTOM_AFFIRMATIONS_PRODUCT_SKU && r.status === 'active'
  );
  return {
    activePlots,
    capacity: GARDEN_CAPACITY_PER_LAND + activePlots * GARDEN_CAPACITY_PER_LAND,
    customAffirmationsUnlocked,
  };
}

function createDeterministicTestTxId(): string {
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `sandbox-${stamp}-${rand}`;
}

export function createPurchaseAdapter(): PurchaseAdapter {
  const services = getFirebaseServices();
  const buildProduct = (sku: string, displayPrice: string): ExpansionProductInfo => {
    const platform = getRuntimePlatform();
    return {
      sku,
      displayPrice,
      platform,
      provider: resolveSandboxProvider(platform),
      channelLabel: describeSandboxChannel(platform),
      isLiveBillingEnabled: false,
    };
  };
  const getProduct = () => buildProduct(EXPANSION_PRODUCT_SKU, '$1.00');
  const getCustomProduct = () => buildProduct(CUSTOM_AFFIRMATIONS_PRODUCT_SKU, '$2.00');

  const verifyRemote = services
    ? httpsCallable<
        {
          provider: SandboxPurchaseProvider;
          sku: string;
          transactionId: string;
        },
        {
          status: 'granted' | 'already_granted';
          authoritativeCapacity: number;
          totalActivePlots: number;
          customAffirmationsUnlocked?: boolean;
        }
      >(services.functions, 'verifyExpansionPurchase')
    : null;

  const restoreRemote = services
    ? httpsCallable<
        Record<string, never>,
        {
          authoritativeCapacity: number;
          totalActivePlots: number;
          customAffirmationsUnlocked?: boolean;
        }
      >(services.functions, 'restoreEntitlements')
    : null;

  const runSandboxPurchase = async (
    product: ExpansionProductInfo,
    explicitTxId?: string
  ): Promise<PurchaseExpansionResult> => {
    const txId = explicitTxId?.trim() || createDeterministicTestTxId();
    const isCustom = product.sku === CUSTOM_AFFIRMATIONS_PRODUCT_SKU;

    if (verifyRemote && services?.auth.currentUser) {
      try {
        const res = await verifyRemote({
          provider: product.provider,
          sku: product.sku,
          transactionId: txId,
        });
        return {
          ok: true,
          status: res.data.status,
          authoritativeCapacity: res.data.authoritativeCapacity,
          totalActivePlots: res.data.totalActivePlots,
          customAffirmationsUnlocked: Boolean(res.data.customAffirmationsUnlocked || isCustom),
          transactionId: txId,
          message:
            res.data.status === 'already_granted'
              ? 'This sandbox unlock was already recorded on your account.'
              : isCustom
                ? 'Custom Affirmations unlocked (sandbox test — $0 charged).'
                : 'New 30-plant garden unlocked (sandbox test — $0 charged).',
        };
      } catch (err) {
        return {
          ok: false,
          status: 'error',
          authoritativeCapacity: GARDEN_CAPACITY_PER_LAND,
          totalActivePlots: 0,
          customAffirmationsUnlocked: false,
          message: err instanceof Error ? err.message : 'Unable to verify test purchase right now.',
        };
      }
    }

    const ledger = readLocalLedger();
    const id = `${product.provider}__${txId}`;
    const existing = ledger.find((item) => item.id === id);
    if (existing) {
      const { activePlots, capacity, customAffirmationsUnlocked } = computeLocalEntitlements(ledger);
      return {
        ok: true,
        status: 'already_granted',
        authoritativeCapacity: capacity,
        totalActivePlots: activePlots,
        customAffirmationsUnlocked,
        transactionId: txId,
        message: 'This sandbox unlock was already recorded in your local ledger.',
      };
    }

    const nextRecord: LocalEntitlementRecord = {
      id,
      sku: product.sku,
      provider: product.provider,
      transactionId: txId,
      status: 'active',
      mode: 'sandbox',
      grantedAtIso: new Date().toISOString(),
    };
    const nextLedger = [...ledger, nextRecord];
    writeLocalLedger(nextLedger);
    const { activePlots, capacity, customAffirmationsUnlocked } =
      computeLocalEntitlements(nextLedger);

    return {
      ok: true,
      status: 'granted',
      authoritativeCapacity: capacity,
      totalActivePlots: activePlots,
      customAffirmationsUnlocked,
      transactionId: txId,
      message: isCustom
        ? 'Custom Affirmations unlocked in sandbox mode. No money was charged.'
        : 'New land unlocked in sandbox mode. No money was charged.',
    };
  };

  return {
    getExpansionProduct: getProduct,
    getCustomAffirmationsProduct: getCustomProduct,

    async purchaseExpansionTest(explicitTxId?: string): Promise<PurchaseExpansionResult> {
      return runSandboxPurchase(getProduct(), explicitTxId);
    },

    async purchaseCustomAffirmationsTest(explicitTxId?: string): Promise<PurchaseExpansionResult> {
      return runSandboxPurchase(getCustomProduct(), explicitTxId);
    },

    async restorePurchases(): Promise<RestorePurchasesResult> {
      if (restoreRemote && services?.auth.currentUser) {
        try {
          const res = await restoreRemote({});
          const plots = res.data.totalActivePlots;
          const hasCustom = Boolean(res.data.customAffirmationsUnlocked);
          const parts: string[] = [];
          if (plots > 0) parts.push(`${plots} garden expansion${plots === 1 ? '' : 's'}`);
          if (hasCustom) parts.push('Custom Affirmations');
          return {
            ok: true,
            authoritativeCapacity: res.data.authoritativeCapacity,
            totalActivePlots: plots,
            customAffirmationsUnlocked: hasCustom,
            message:
              parts.length > 0
                ? `Restored ${parts.join(' and ')}.`
                : 'Account checked — no extra unlocks found yet.',
          };
        } catch (err) {
          return {
            ok: false,
            authoritativeCapacity: GARDEN_CAPACITY_PER_LAND,
            totalActivePlots: 0,
            customAffirmationsUnlocked: false,
            message: err instanceof Error ? err.message : 'Could not check purchases right now.',
          };
        }
      }

      const ledger = readLocalLedger();
      const { activePlots, capacity, customAffirmationsUnlocked } =
        computeLocalEntitlements(ledger);
      const parts: string[] = [];
      if (activePlots > 0) {
        parts.push(`${activePlots} sandbox garden expansion${activePlots === 1 ? '' : 's'}`);
      }
      if (customAffirmationsUnlocked) {
        parts.push('Custom Affirmations');
      }
      return {
        ok: true,
        authoritativeCapacity: capacity,
        totalActivePlots: activePlots,
        customAffirmationsUnlocked,
        message:
          parts.length > 0
            ? `Restored ${parts.join(' and ')}.`
            : 'Checked local ledger — no extra unlocks recorded yet.',
      };
    },
  };
}
