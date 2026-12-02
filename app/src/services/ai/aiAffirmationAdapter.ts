import { httpsCallable } from 'firebase/functions';
import { AFFIRMATION_SETS } from '../../domain/affirmations';
import type { IntentionKey } from '../../domain/types';
import { getFirebaseServices } from '../firebase/config';

export interface DailyAffirmationResponse {
  intention: IntentionKey;
  quotes: string[];
  source: 'ai' | 'curated';
  fallbackReason:
    | 'none'
    | 'ai_disabled'
    | 'quota_exceeded'
    | 'unsafe_input'
    | 'crisis_redirect'
    | 'invalid_ai_output'
    | 'provider_error'
    | 'offline_or_local';
  remainingToday: number;
  dailyLimit: number;
  supportNote?: string;
}

export interface AiAffirmationAdapter {
  requestDailyAffirmations(params: {
    intention: IntentionKey;
    localDate: string;
    focusNote?: string;
  }): Promise<DailyAffirmationResponse>;
}

const DEFAULT_DAILY_LIMIT = 2;

export function buildCuratedFallback(
  intention: IntentionKey,
  reason: DailyAffirmationResponse['fallbackReason']
): DailyAffirmationResponse {
  return {
    intention,
    quotes: [...AFFIRMATION_SETS[intention]],
    source: 'curated',
    fallbackReason: reason,
    remainingToday: 0,
    dailyLimit: DEFAULT_DAILY_LIMIT,
  };
}

export function createAiAffirmationAdapter(): AiAffirmationAdapter {
  const services = getFirebaseServices();
  if (!services) {
    return {
      async requestDailyAffirmations({ intention }) {
        return buildCuratedFallback(intention, 'offline_or_local');
      },
    };
  }

  const callGenerate = httpsCallable<
    { intention: IntentionKey; localDate: string; focusNote?: string },
    DailyAffirmationResponse
  >(services.functions, 'generateDailyAffirmations');

  return {
    async requestDailyAffirmations({ intention, localDate, focusNote }) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return buildCuratedFallback(intention, 'offline_or_local');
      }
      try {
        const res = await callGenerate({
          intention,
          localDate,
          focusNote: focusNote?.trim().slice(0, 120) || '',
        });
        const data = res.data;
        if (!Array.isArray(data?.quotes) || data.quotes.length !== 5) {
          return buildCuratedFallback(intention, 'invalid_ai_output');
        }
        return data;
      } catch {
        return buildCuratedFallback(intention, 'provider_error');
      }
    },
  };
}
