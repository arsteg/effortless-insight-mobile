/**
 * Consent to send notice content to the third-party AI provider.
 *
 * App Store guideline 5.1.2(i): "You must clearly disclose where personal data
 * will be shared with third parties, including with third-party AI, and obtain
 * explicit permission before doing so." Notice text, images and voice questions
 * are analysed by OpenAI (servers in the US), so every action that sends them —
 * uploading or scanning a notice, the EI Assistant, connecting GST email or the
 * GST portal — first calls `ensureAiConsent()`.
 *
 * The answer is kept per user on the device. "Not now" is respected: nothing is
 * sent, and the next AI action asks again.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export type AiConsentStatus = 'unknown' | 'granted' | 'declined';

const storageKey = (userId: string) => `ai_consent:${userId}`;

interface AiConsentState {
  userId: string | null;
  status: AiConsentStatus;
  /** True while the consent sheet is on screen. */
  promptVisible: boolean;
  /** Resolves the pending ensureAiConsent() call when the user answers. */
  pending: ((granted: boolean) => void) | null;

  /** Reads the saved answer for this user (call on sign-in). */
  load: (userId: string) => Promise<void>;
  /** Resolves true once the user has allowed AI processing, asking if needed. */
  ensureAiConsent: () => Promise<boolean>;
  /** Shows the sheet without waiting (first visit after sign-in). */
  promptIfUnknown: () => void;
  /** Records the answer from the sheet. */
  answer: (granted: boolean) => Promise<void>;
  /** Withdraws consent (Profile → Privacy). */
  revoke: () => Promise<void>;
}

export const useAiConsentStore = create<AiConsentState>((set, get) => ({
  userId: null,
  status: 'unknown',
  promptVisible: false,
  pending: null,

  load: async (userId) => {
    if (get().userId === userId && get().status !== 'unknown') return;
    let status: AiConsentStatus = 'unknown';
    try {
      const saved = await AsyncStorage.getItem(storageKey(userId));
      if (saved === 'granted' || saved === 'declined') status = saved;
    } catch {
      // Unreadable storage: ask again rather than assume.
    }
    set({ userId, status });
  },

  ensureAiConsent: () => {
    if (get().status === 'granted') return Promise.resolve(true);
    return new Promise<boolean>((resolve) => {
      // A second caller while the sheet is open shares the same answer.
      const previous = get().pending;
      set({
        promptVisible: true,
        pending: (granted) => {
          previous?.(granted);
          resolve(granted);
        },
      });
    });
  },

  promptIfUnknown: () => {
    if (get().status === 'unknown' && !get().promptVisible) {
      set({ promptVisible: true });
    }
  },

  answer: async (granted) => {
    const { userId, pending } = get();
    const status: AiConsentStatus = granted ? 'granted' : 'declined';
    set({ status, promptVisible: false, pending: null });
    if (userId) {
      await AsyncStorage.setItem(storageKey(userId), status).catch(() => undefined);
    }
    pending?.(granted);
  },

  revoke: async () => {
    const { userId } = get();
    set({ status: 'declined' });
    if (userId) {
      await AsyncStorage.setItem(storageKey(userId), 'declined').catch(() => undefined);
    }
  },
}));

/** For non-React callers (services, event handlers outside components). */
export const ensureAiConsent = () => useAiConsentStore.getState().ensureAiConsent();
