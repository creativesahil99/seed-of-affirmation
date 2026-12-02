import { httpsCallable } from 'firebase/functions';
import { GARDEN_CAPACITY_PER_LAND } from '../../domain/garden';
import { getFirebaseServices } from '../firebase/config';
import { getRuntimePlatform, type RuntimePlatform } from '../native/platform';

export const EXPANSION_PRODUCT_SKU = 'garden_plot_30_usd1';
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
  transactionId?: string;
  message: string;
}

export interface RestorePurchasesResult {
  ok: boolean;
  authoritativeCapacity: number;
  totalActivePlots: number;
  message: string;
}

export interface PurchaseAdapter {
  getExpansionProduct(): ExpansionProductInfo;
  purchaseExpansionTest(transactionId?: string): Promise<PurchaseExpansionResult>;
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

function computeLocalCapacity(records: readonly LocalEntitlementRecord[]): {
  activePlots: number;
  capacity: number;
} {
  const activePlots = records.filter(
    (r) => r.sku === EXPANSION_PRODUCT_SKU && r.status === 'active'
  ).length;
  return {
    activePlots,
    capacity: GARDEN_CAPACITY_PER_LAND + activePlots * GARDEN_CAPACITY_PER_LAND,
  };
}

function createDeterministicTestTxId(): string {
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `sandbox-${stamp}-${rand}`;
}

export function createPurchaseAdapter(): PurchaseAdapter {
  const services = getFirebaseServices();
  const getProduct = (): ExpansionProductInfo => {
    const platform = getRuntimePlatform();
    return {
      sku: EXPANSION_PRODUCT_SKU,
      displayPrice: '$1.00',
      platform,
      provider: resolveSandboxProvider(platform),
      channelLabel: describeSandboxChannel(platform),
      isLiveBillingEnabled: false,
    };
  };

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
        }
      >(services.functions, 'verifyExpansionPurchase')
    : null;

  const restoreRemote = services
    ? httpsCallable<
        Record<string, never>,
        {
          authoritativeCapacity: number;
          totalActivePlots: number;
        }
      >(services.functions, 'restoreEntitlements')
    : null;

  return {
    getExpansionProduct: getProduct,

    async purchaseExpansionTest(explicitTxId?: string): Promise<PurchaseExpansionResult> {
      const product = getProduct();
      const txId = explicitTxId?.trim() || createDeterministicTestTxId();

      // When cloud backend is configured and user is signed in, verify authoritatively via Cloud Function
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
            transactionId: txId,
            message:
              res.data.status === 'already_granted'
                ? 'This test expansion was already unlocked on your account.'
                : 'New 30-plant garden unlocked (sandbox test — $0 charged).',
          };
        } catch (err) {
          return {
            ok: false,
            status: 'error',
            authoritativeCapacity: GARDEN_CAPACITY_PER_LAND,
            totalActivePlots: 0,
            message:
              err instanceof Error ? err.message : 'Unable to verify test expansion right now.',
          };
        }
      }

      // Local sandbox ledger fallback when Firebase is not configured yet (preserves idempotency by txId)
      const ledger = readLocalLedger();
      const id = `${product.provider}__${txId}`;
      const existing = ledger.find((item) => item.id === id);
      if (existing) {
        const { activePlots, capacity } = computeLocalCapacity(ledger);
        return {
          ok: true,
          status: 'already_granted',
          authoritativeCapacity: capacity,
          totalActivePlots: activePlots,
          transactionId: txId,
          message: 'This test expansion was already recorded in your local ledger.',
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
      const { activePlots, capacity } = computeLocalCapacity(nextLedger);

      return {
        ok: true,
        status: 'granted',
        authoritativeCapacity: capacity,
        totalActivePlots: activePlots,
        transactionId: txId,
        message: 'New land unlocked in sandbox mode. No money was charged.',
      };
    },

    async restorePurchases(): Promise<RestorePurchasesResult> {
      if (restoreRemote && services?.auth.currentUser) {
        try {
          const res = await restoreRemote({});
          const plots = res.data.totalActivePlots;
          return {
            ok: true,
            authoritativeCapacity: res.data.authoritativeCapacity,
            totalActivePlots: plots,
            message:
              plots > 0
                ? `Restored ${plots} unlocked expansion${plots === 1 ? '' : 's'} (${res.data.authoritativeCapacity} total spaces).`
                : 'Account checked — no extra land expansions found yet.',
          };
        } catch (err) {
          return {
            ok: false,
            authoritativeCapacity: GARDEN_CAPACITY_PER_LAND,
            totalActivePlots: 0,
            message:
              err instanceof Error ? err.message : 'Could not check purchases right now.',
          };
        }
      }

      const ledger = readLocalLedger();
      const { activePlots, capacity } = computeLocalCapacity(ledger);
      return {
        ok: true,
        authoritativeCapacity: capacity,
        totalActivePlots: activePlots,
        message:
          activePlots > 0
            ? `Restored ${activePlots} local sandbox expansion${activePlots === 1 ? '' : 's'} (${capacity} total spaces).`
            : 'Checked local ledger — no extra expansions recorded yet.',
      };
    },
  };
}
