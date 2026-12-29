// Ratings move store rank more than anything else we control, so ask by use, not by the calendar
// (Abhay, 2026-12-29): our own popup on both phones, first at the 2nd good moment, then at most once every
// 3 days, until they tap Rate. The button opens the store's review page, which always works; the stores' own
// sheet shows about three times a year and never says whether it did.
// Everyone gets the same button: never ask "do you like it?" first or sort people by their answer.
// Apple's 5.6.1 prefers its own sheet, so if App Review objects, bring StoreReview.requestReview() back on iOS.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';

const KEY = 'rva.reviewPrompt';
const DAY = 864e5;
const MIN_MOMENTS = 2;
const GAP_DAYS = 3;

let showCard: (() => void) | null = null;
/** RateCard registers itself here. */
export function onRateCard(show: () => void) {
  showCard = show;
  return () => { if (showCard === show) showCard = null; };
}

// They can leave the app in the moment before it shows. A sheet asked for then is never seen, so wait until they are back.
function whenInFront(): void {
  const ask = () => showCard?.();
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
    const due = !s.rated && s.moments >= MIN_MOMENTS && now - s.askedAt >= GAP_DAYS * DAY;
    const ask = due && !!showCard;
    if (ask) s.askedAt = now;
    await AsyncStorage.setItem(KEY, JSON.stringify(s));
    if (ask) setTimeout(whenInFront, delayMs);
  } catch {
    // Storage failed: never block the app over a rating.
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
    // Asked again in a few days, nothing worse.
  }
}

/** This app's own store page, for the Rate button. */
export const openStorePage = () => Linking.openURL(Platform.OS === 'ios'
  ? 'https://apps.apple.com/app/id6817191231?action=write-review'
  : 'https://play.google.com/store/apps/details?id=com.abhay.wordcross').then(noteRated, () => {});
