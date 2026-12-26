// Store ratings move ranking more than anything else we control, so keep asking, the
// same way for new, daily and old users: at a good moment, from the 2nd day on, until they
// tap Rate in the app (Abhay, 2026-12-24 and 26). iOS: Apple's own sheet, every 30 days,
// because 5.6.1 bans home-made prompts and Apple shows the sheet 3 times a year at most.
// Android: our own card (RateCard), every 3 days. The stores
// never tell us whether someone rated in the system sheet, so that tap is all we can know.
// The system sheet is shown on its own, with no "do you like the app?" question in
// front of it (App Store 5.6.1 and Google Play both forbid filtering who gets asked).
// Apple and Google also cap how often the sheet really appears.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import * as StoreReview from 'expo-store-review';
import { AppState, Linking, Platform } from 'react-native';

const KEY = 'rva.reviewPrompt';
const DAY = 864e5;
const MIN_DAYS = 2;
const MIN_MOMENTS = 2;
const GAP_DAYS = Platform.OS === 'ios' ? 30 : 3;

let showCard: (() => void) | null = null;
/** RateCard registers itself here. */
export function onRateCard(show: () => void) {
  showCard = show;
  return () => { if (showCard === show) showCard = null; };
}

// They can leave the app in the moment before it shows. A sheet asked for then is never seen, so wait until they are back.
function whenInFront(): void {
  const ask = () => { if (Platform.OS !== 'ios') return showCard?.(); StoreReview.requestReview().catch(() => {}); };
  if (AppState.currentState === 'active') return ask();
  const sub = AppState.addEventListener('change', (st) => {
    if (st !== 'active') return;
    sub.remove();
    setTimeout(ask, 1200);
  });
}

/** Call at a happy moment. It counts the moment and asks only when it is fair to. */
export async function goodMoment(delayMs = 1500) {
  try {
    const now = Date.now();
    const s = JSON.parse((await AsyncStorage.getItem(KEY)) || 'null') || { since: now, moments: 0, askedAt: 0 };
    s.moments += 1;
    const due = !s.rated && now - s.since >= MIN_DAYS * DAY && s.moments >= MIN_MOMENTS && now - s.askedAt >= GAP_DAYS * DAY;
    const ask = due && (Platform.OS !== 'ios' || (await StoreReview.hasAction()));
    if (ask) s.askedAt = now; // stamped first, so a failed sheet never turns into a loop
    await AsyncStorage.setItem(KEY, JSON.stringify(s));
    if (ask) setTimeout(whenInFront, delayMs);
  } catch {
    // No store on this device, or storage failed: never block the app over a rating.
  }
}

const ratedWatch = new Set<(v: boolean) => void>();
/** Whether they have tapped Rate yet; null until it is known. */
export function useRated() {
  const [rated, set] = useState<boolean | null>(null);
  useEffect(() => {
    ratedWatch.add(set);
    AsyncStorage.getItem(KEY).then((raw) => set(!!JSON.parse(raw || 'null')?.rated)).catch(() => {});
    return () => { ratedWatch.delete(set); };
  }, []);
  return rated;
}

/** They went to the store page to rate: stop asking. */
export async function noteRated() {
  ratedWatch.forEach((f) => f(true));
  try {
    const s = JSON.parse((await AsyncStorage.getItem(KEY)) || 'null') || { since: Date.now(), moments: 0, askedAt: 0 };
    await AsyncStorage.setItem(KEY, JSON.stringify({ ...s, rated: true }));
  } catch {
    // Asked again another month, nothing worse.
  }
}

/** This app's own store page, for the Rate button. */
export const openStorePage = () => Linking.openURL(Platform.OS === 'ios'
  ? 'https://apps.apple.com/app/id6817191231?action=write-review'
  : 'https://play.google.com/store/apps/details?id=com.abhay.wordcross').then(noteRated, () => {});
