import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Icon from '../Icon';
import { S, sc } from '../scale';
import { dayKey, DAILY_REWARD, streak, useGame } from './store';
import { F } from '../ui';
import { Art, ArtName, fmt, IconButton, Stat } from './chrome';
import { FadeIn, Grow, Shimmer, Squish } from './motion';
import { AppLogo, openApp, useMoreApps } from './moreApps';
import { openStorePage, useRated } from '../reviewPrompt';
import { rankOf } from './awards';
import { LEVELS_PER_PLACE, pieceOf, placeOf } from './places';
import { KIND_NAMES, kindOf } from './generate';

export type Nav = 'play' | 'daily' | 'map' | 'themes' | 'stats' | 'arrow' | 'battle' | 'settings' | 'book';

/** The name as crossword tiles: WORD across, CROSS running down through its O. */
function Wordmark() {
  const T = sc(50), G = sc(4);
  const tiles: [string, number, number, string, string][] = [
    ['W', 0, 0, '#fff', '#B9D5CE'], ['O', 1, 0, '#FFC93C', '#D99400'], ['R', 2, 0, '#fff', '#B9D5CE'], ['D', 3, 0, '#fff', '#B9D5CE'],
    ['C', -1, 1, '#FF5A3C', '#C93A20'], ['R', 0, 1, '#FF5A3C', '#C93A20'], ['O', 1, 1, '#FF5A3C', '#C93A20'], ['S', 2, 1, '#FF5A3C', '#C93A20'], ['S', 3, 1, '#FF5A3C', '#C93A20'],
  ];
  return (
    <View style={{ width: 5 * (T + G), height: 2 * (T + G) }} accessible accessibilityRole="header" accessibilityLabel="WordCross">
      {tiles.map(([l, x, y, bg, edge], i) => (
        <FadeIn key={i} delay={150 + i * 55} y={-22} duration={560} style={{ position: 'absolute', left: (x + 1) * (T + G), top: y * (T + G) }}>
          <View style={[s.tile, { width: T, height: T, backgroundColor: bg, borderBottomColor: edge }]}>
            <Text style={[s.tileText, { color: y ? '#fff' : '#10302D' }]}>{l}</Text>
          </View>
        </FadeIn>
      ))}
    </View>
  );
}

export default function HomeScreen({ go }: { go: (n: Nav) => void }) {
  const g = useGame();
  const days = streak(g.days);
  const { height } = useWindowDimensions();
  const dailyDone = g.dailyDone.includes(dayKey());
  const apps = useMoreApps(), rated = useRated();
  const place = placeOf(g.level), piece = pieceOf(g.level);
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
      <View style={{ minHeight: Math.max(sc(560), height - sc(76)) }}>
        <FadeIn y={-10} style={s.top}>
          <Stat art="fire" value={`${days}`} label={`${days} day streak`} />
          <Stat art="coin" value={fmt(g.coins)} label={`${g.coins} coins`} />
          <View style={{ flex: 1 }} />
          <IconButton icon="palette" label="Themes" onPress={() => go('themes')} />
          <IconButton icon="cog" label="Settings" onPress={() => go('settings')} />
        </FadeIn>
        <View style={s.brand}><Wordmark /></View>
        <View style={{ flex: 1 }} />

        <FadeIn delay={350} y={40} style={s.sheet}>
          <Pressable onPress={() => go('map')} style={({ pressed }) => [s.placeRow, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={`${place.name}, open your journey`}>
            <View style={{ flex: 1 }}>
              <Text style={s.place} numberOfLines={1} adjustsFontSizeToFit>{place.name}</Text>
              <Text style={s.placeSub}>{place.country}, piece {piece} of {LEVELS_PER_PLACE}</Text>
            </View>
            <View style={s.mapBtn}><Icon name="cards" size={22} color="#0B7A6B" /></View>
          </Pressable>
          <View style={s.pieces}>
            {Array.from({ length: LEVELS_PER_PLACE }, (_, i) => (
              <View key={i} style={s.piece}>{i < piece && <Grow to={1} delay={650 + i * 70} style={[s.pieceFill, i === piece - 1 && s.pieceNow]} />}</View>
            ))}
          </View>
          <Squish onPress={() => go('play')} accessibilityRole="button" style={s.play}>
            <Text style={s.playText}>Play level {g.level}</Text>
            <Text style={s.playSub}>{KIND_NAMES[kindOf(g.level)]}</Text>
            <Shimmer width={sc(400)} />
          </Squish>
          <Squish onPress={() => go('daily')} accessibilityRole="button" style={s.daily}>
            <Art name={dailyDone ? 'check' : 'calendar'} size={34} />
            <View style={{ flex: 1 }}>
              <Text style={s.dailyTitle}>Daily puzzle</Text>
              <Text style={s.dailySub}>{dailyDone ? 'Done! Next one tomorrow' : 'A new one every day'}</Text>
            </View>
            {!dailyDone && <View style={s.reward}><Art name="coin" size={18} /><Text style={s.rewardText}>+{DAILY_REWARD}</Text></View>}
          </Squish>
        </FadeIn>
      </View>

      <View style={s.more}>
        <View style={s.grid}>
          <Mode art="arrows" title="Picture arrows" sub="Small word squares" onPress={() => go('arrow')} />
          <Mode art="battle" title="Word battle" sub="You against the bot" onPress={() => go('battle')} />
          <Mode art="book" title="Word book" sub={`${Object.keys(g.book).length} words saved`} onPress={() => go('book')} />
          <Mode art="trophy" title="Awards" sub={rankOf(g).rank.name} onPress={() => go('stats')} />
        </View>
        {rated === false && g.solved >= 5 && (
          <Squish onPress={openStorePage} accessibilityRole="button" style={s.rate}>
            <Art name="star" size={34} />
            <View style={{ flex: 1 }}>
              <Text style={s.modeTitle0}>Rate WordCross</Text>
              <Text style={s.modeSub}>Help other puzzle fans find it</Text>
            </View>
            <Icon name="chevron-right" size={24} color="#0B7A6B" />
          </Squish>
        )}
        {apps.length > 0 && (
          <View style={s.apps}>
            <Text style={s.appsTitle}>More apps by RVA Studio</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.appRow} contentContainerStyle={s.appList}>
              {apps.map((a, i) => (
                <FadeIn key={a.id} delay={300 + i * 60} x={24} y={0}>
                  <Squish onPress={() => openApp(a)} accessibilityRole="link" accessibilityLabel={`${a.name}. ${a.line}`} style={s.app}>
                    <AppLogo app={a} size={sc(58)} />
                    <Text style={s.appName} numberOfLines={1}>{a.name}</Text>
                    <Text style={s.appLine} numberOfLines={3}>{a.line}</Text>
                  </Squish>
                </FadeIn>
              ))}
            </ScrollView>
          </View>
        )}
        <Text style={s.promise}>Works without internet. No sign-up.</Text>
      </View>
    </ScrollView>
  );
}

function Mode({ art, title, sub, onPress }: { art: ArtName; title: string; sub: string; onPress: () => void }) {
  return (
    <Squish onPress={onPress} accessibilityRole="button" style={s.mode}>
      <Art name={art} size={44} />
      <Text style={s.modeTitle} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
      <Text style={s.modeSub} numberOfLines={1}>{sub}</Text>
    </Squish>
  );
}

const s = S.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingTop: 6 },
  brand: { alignItems: 'center', marginTop: 26 },
  tile: { borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 5,
    shadowColor: '#06302B', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 5 }, elevation: 5 },
  tileText: { fontFamily: F.black, fontSize: 30, lineHeight: 38 },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 20, gap: 14, width: '100%', maxWidth: 560, alignSelf: 'center' },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  place: { fontFamily: F.black, fontSize: 32, lineHeight: 38, color: '#10302D' },
  placeSub: { fontFamily: F.bold, fontSize: 15, color: '#587370' },
  mapBtn: { width: 48, height: 48, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#D3F0E8' },
  pieces: { flexDirection: 'row', gap: 4 },
  piece: { flex: 1, height: 10, borderRadius: 4, backgroundColor: '#DDECE8', overflow: 'hidden' },
  pieceFill: { height: 10, borderRadius: 4, backgroundColor: '#0E9B86' },
  pieceNow: { backgroundColor: '#FFC93C' },
  play: { height: 78, borderRadius: 26, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#E8452A', borderBottomWidth: 6, borderBottomColor: '#AE2D16' },
  playText: { fontFamily: F.black, fontSize: 27, lineHeight: 32, color: '#fff' },
  playSub: { fontFamily: F.heavy, fontSize: 14.5, color: '#fff' },
  daily: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 22, padding: 12, backgroundColor: '#FFF1C9' },
  dailyTitle: { fontFamily: F.black, fontSize: 18, lineHeight: 22, color: '#3D2600' },
  dailySub: { fontFamily: F.bold, fontSize: 13.5, color: '#6E5320' },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rewardText: { fontFamily: F.black, fontSize: 17, color: '#3D2600' },
  more: { backgroundColor: '#fff', marginTop: -1, paddingHorizontal: 20, paddingBottom: 34, width: '100%', maxWidth: 560, alignSelf: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  mode: { flexGrow: 1, flexBasis: '46%', borderRadius: 22, padding: 14, backgroundColor: '#E6F5F1' },
  modeTitle: { fontFamily: F.black, fontSize: 17, lineHeight: 22, color: '#10302D', marginTop: 6 },
  modeSub: { fontFamily: F.bold, fontSize: 13.5, color: '#587370' },
  modeTitle0: { fontFamily: F.black, fontSize: 17, lineHeight: 22, color: '#10302D' },
  rate: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 22, padding: 14, marginTop: 10, backgroundColor: '#FFF1C9' },
  apps: { marginTop: 26 },
  appsTitle: { fontFamily: F.black, fontSize: 18, lineHeight: 23, color: '#10302D' },
  appRow: { marginHorizontal: -20, marginTop: 10 },
  appList: { paddingHorizontal: 20, gap: 14 },
  app: { width: 104 },
  appName: { fontFamily: F.heavy, fontSize: 15, lineHeight: 20, color: '#10302D', marginTop: 7 },
  appLine: { fontFamily: F.bold, fontSize: 12.5, lineHeight: 16, color: '#587370' },
  promise: { fontFamily: F.bold, fontSize: 14, color: '#587370', textAlign: 'center', marginTop: 20 },
});
