import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAiConsentStore, ensureAiConsent } from '../../src/stores/aiConsentStore';

const reset = () =>
  useAiConsentStore.setState({ userId: null, status: 'unknown', promptVisible: false, pending: null });

beforeEach(async () => {
  await AsyncStorage.clear();
  reset();
});

test('asks once, then remembers the answer for that user', async () => {
  await useAiConsentStore.getState().load('user-1');
  const asked = ensureAiConsent();
  expect(useAiConsentStore.getState().promptVisible).toBe(true);

  await useAiConsentStore.getState().answer(true);

  await expect(asked).resolves.toBe(true);
  expect(useAiConsentStore.getState().promptVisible).toBe(false);
  await expect(ensureAiConsent()).resolves.toBe(true);
  expect(useAiConsentStore.getState().promptVisible).toBe(false);
  expect(await AsyncStorage.getItem('ai_consent:user-1')).toBe('granted');
});

test('declining sends nothing and asks again at the next AI action', async () => {
  await useAiConsentStore.getState().load('user-1');
  const asked = ensureAiConsent();
  await useAiConsentStore.getState().answer(false);
  await expect(asked).resolves.toBe(false);

  void ensureAiConsent();
  expect(useAiConsentStore.getState().promptVisible).toBe(true);
});

test('two features asking together share one answer', async () => {
  await useAiConsentStore.getState().load('user-1');
  const first = ensureAiConsent();
  const second = ensureAiConsent();
  await useAiConsentStore.getState().answer(true);
  await expect(first).resolves.toBe(true);
  await expect(second).resolves.toBe(true);
});

test('an answer belongs to the user who gave it', async () => {
  await AsyncStorage.setItem('ai_consent:user-1', 'granted');
  await useAiConsentStore.getState().load('user-2');
  expect(useAiConsentStore.getState().status).toBe('unknown');
  await useAiConsentStore.getState().load('user-1');
  expect(useAiConsentStore.getState().status).toBe('granted');
});

test('first visit prompts only while the answer is unknown', async () => {
  await AsyncStorage.setItem('ai_consent:user-1', 'declined');
  await useAiConsentStore.getState().load('user-1');
  useAiConsentStore.getState().promptIfUnknown();
  expect(useAiConsentStore.getState().promptVisible).toBe(false);
});

test('consent can be withdrawn', async () => {
  await AsyncStorage.setItem('ai_consent:user-1', 'granted');
  await useAiConsentStore.getState().load('user-1');
  await useAiConsentStore.getState().revoke();
  expect(useAiConsentStore.getState().status).toBe('declined');
  expect(await AsyncStorage.getItem('ai_consent:user-1')).toBe('declined');
});
