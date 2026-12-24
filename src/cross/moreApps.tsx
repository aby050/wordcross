/**
 * "More apps by RVA Studio" in Settings. Which apps show here is picked in Command Center
 * (admin.rvastudio.in, Apps), so a change there needs no new version of this app:
 *   GET https://www.rvastudio.in/api/more-apps?in=wordcross&os=ios|android
 *     -> { apps: [{ id, name, line, icon, url }] }
 * Nothing about the person is sent. The last answer is kept on the phone; DEFAULTS stand until the first one,
 * and an empty list hides the section.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Image, Linking, Platform, Text, View } from 'react-native';

export type OurApp = { id: string; name: string; line: string; icon: string | null; url: string };

const HOST = 'wordcross';
const KEY = `${HOST}.moreApps.v1`;
const EVERY = 60 * 60 * 1000;

const store = (ios: string, android: string) => (Platform.OS === 'ios'
  ? `https://apps.apple.com/app/id${ios}`
  : `https://play.google.com/store/apps/details?id=${android}&referrer=utm_source%3D${HOST}`);
const DEFAULTS: OurApp[] = [
  { id: 'migrasync', name: 'MigraSync', line: 'Migraine diary and pressure forecast', icon: null, url: store('6801609819', 'com.abhay.migrasync') },
  { id: 'gymrex-member', name: 'GymRex', line: 'Workout and diet plan', icon: null, url: store('6837335500', 'com.abhay.spotter.member') },
  { id: 'wealthaxis', name: 'WealthAxis', line: 'Track expenses and trades', icon: null, url: store('6802030540', 'com.abhay.wealthaxispro') },
  { id: 'adopto', name: 'Adopto', line: 'Give a street dog or cat a home', icon: null, url: store('6836327155', 'com.abhay.gharpaw') },
];
// Bundled, so these show at once and without internet.
const LOGOS: Record<string, number> = {
  migrasync: require('../../assets/apps/migrasync.png'),
  'gymrex-member': require('../../assets/apps/gymrex-member.png'),
  wealthaxis: require('../../assets/apps/wealthaxis.png'),
  adopto: require('../../assets/apps/adopto.png'),
};

// Only the two stores and our own site open from here, whatever the answer says.
const OPENS = /^https:\/\/(apps\.apple\.com|play\.google\.com|www\.rvastudio\.in)\//;
/** The answer as a list, or null when it is not one (an error page, say). */
export function readApps(body: any): OurApp[] | null {
  if (!Array.isArray(body?.apps)) return null;
  return body.apps
    .filter((a: any) => a?.id && a.name && OPENS.test(a.url))
    .slice(0, 30)
    .map((a: any) => ({ id: `${a.id}`, name: `${a.name}`, line: `${a.line || ''}`, icon: /^https:\/\//.test(a.icon) ? a.icon : null, url: a.url }));
}

let list = DEFAULTS;
let askedAt = 0;
let kept: Promise<void> | null = null;
const watching = new Set<(apps: OurApp[]) => void>();
const show = (next: OurApp[]) => { list = next; watching.forEach((f) => f(next)); };

async function refresh() {
  kept ??= AsyncStorage.getItem(KEY).then((raw) => { const was = raw && readApps(JSON.parse(raw)); if (was) show(was); }).catch(() => {});
  await kept;
  if (Date.now() - askedAt < EVERY) return;
  askedAt = Date.now();
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 10000);
  try {
    const os = Platform.OS === 'web' ? '' : `&os=${Platform.OS}`;
    const res = await fetch(`https://www.rvastudio.in/api/more-apps?in=${HOST}${os}`, { signal: stop.signal });
    const next = res.ok ? readApps(await res.json()) : null;
    if (!next) throw new Error('not a list');
    show(next);
    await AsyncStorage.setItem(KEY, JSON.stringify({ apps: next }));
  } catch {
    askedAt = 0; // the list stays as it is; asked again the next time Settings opens
  } finally { clearTimeout(timer); }
}

export function useMoreApps(): OurApp[] {
  const [apps, setApps] = useState(list);
  useEffect(() => {
    watching.add(setApps);
    setApps(list);
    refresh();
    return () => { watching.delete(setApps); };
  }, [])
  return apps
}

export const openApp = (app: OurApp) => { Linking.openURL(app.url).catch(() => {}); };

/** The app's icon: the bundled or downloaded one, over its first letter. */
export function AppLogo({ app, size = 40 }: { app: OurApp; size?: number }) {
  const box = { width: size, height: size, borderRadius: size * 0.24 };
  const source = LOGOS[app.id] ?? (app.icon ? { uri: app.icon } : null);
  return (
    <View style={[box, { overflow: 'hidden', backgroundColor: '#8A8F98', alignItems: 'center', justifyContent: 'center' }]}>
      <Text allowFontScaling={false} style={{ color: '#FFFFFF', fontSize: size * 0.45, fontWeight: '700' }}>{app.name[0]}</Text>
      {source ? <Image source={source} accessible={false} style={{ position: 'absolute', width: size, height: size }} /> : null}
    </View>
  )
}
