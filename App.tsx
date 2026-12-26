import { useEffect, useState } from 'react';
import { Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Icon from '@expo/vector-icons/MaterialCommunityIcons';
import { useFonts } from 'expo-font';
import { BricolageGrotesque_500Medium } from '@expo-google-fonts/bricolage-grotesque/500Medium';
import { BricolageGrotesque_600SemiBold } from '@expo-google-fonts/bricolage-grotesque/600SemiBold';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import ArrowGame from './src/ArrowGame';
import WordGame from './src/WordGame';
import { PUZZLES } from './src/arrowPuzzles';
import { C, F } from './src/ui';
import { sc } from './src/scale';
import { setHaptics, setMuted } from './src/sound';
import { isUnlocked, useStars } from './src/progress';
import HomeScreen from './src/cross/HomeScreen';
import CrosswordScreen from './src/cross/CrosswordScreen';
import { themeById } from './src/cross/themes';
import JourneyScreen from './src/cross/JourneyScreen';
import ThemesScreen from './src/cross/ThemesScreen';
import StatsScreen from './src/cross/StatsScreen';
import WordBookScreen from './src/cross/WordBookScreen';
import { claimDailyBonus, dailyBonus, dailyLevel, DAILY_BONUS, ready, ThemeId, updateGame, useGame } from './src/cross/store';
import SettingsScreen from './src/cross/SettingsScreen';
import Tutorial from './src/cross/Tutorial';
import { Toast } from './src/ui';
import { Stage } from './src/cross/motion';
import { RateCard } from './src/cross/RateCard';
import { stopOf } from './src/cross/places';
import { Scenery } from './src/cross/Scenery';
import { PlacePhoto } from './src/cross/PlacePhoto';
import { Art, BG, IconButton, ScreenBg, ScreenHeader } from './src/cross/chrome';

type Screen =
  | { kind: 'home' } | { kind: 'play'; level: number; daily?: boolean } | { kind: 'themes'; from?: 'settings' } | { kind: 'map' } | { kind: 'stats' } | { kind: 'book' } | { kind: 'settings' }
  | { kind: 'arrowMenu' } | { kind: 'arrow'; level: number; id?: number } | { kind: 'battle'; id: number };

/** The backdrop is drawn once here, edge to edge, so it runs under the status bar and the home indicator. */
function Backdrop({ kind, theme, level }: { kind: Screen['kind']; theme: ThemeId; level: number }) {
  if (kind === 'home') return <PlacePhoto still level={level} />;
  if (kind === 'play') return <Scenery key={level} theme={theme} level={level} />;
  return <ScreenBg />;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>({ kind: 'home' });
  const [fontsLoaded] = useFonts({ BricolageGrotesque_500Medium, BricolageGrotesque_600SemiBold, BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold, ...Icon.font });
  const game = useGame();
  const stars = useStars();
  const total = Object.values(stars).reduce((a, b) => a + b, 0);
  const home = () => setScreen({ kind: 'home' });
  const arrowMenu = () => setScreen({ kind: 'arrowMenu' });
  useEffect(() => { setMuted(game.muted); }, [game.muted]);
  useEffect(() => { setHaptics(game.haptics); }, [game.haptics]);
  const [replayN, setReplayN] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [tutorial, setTutorial] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    ready.then(() => {
      setLoaded(true);
      if (claimDailyBonus()) { setToast(`Welcome back! +${dailyBonus()} coins for today`); setTimeout(() => setToast(null), 2600); }
    });
  }, []);
  const showTutorial = tutorial || (loaded && !game.seenTutorial && screen.kind === 'home');
  const closeTutorial = () => { setTutorial(false); updateGame({ seenTutorial: true }); };

  if (!fontsLoaded) return <View style={[s.root, { backgroundColor: BG[0] }]} />;

  return (
    <SafeAreaView style={[s.root, { backgroundColor: BG[2] }]}>
      <StatusBar style={screen.kind === 'play' ? (themeById(game.theme).headerText === '#FFFFFF' ? 'light' : 'dark') : 'light'} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}><Stage backdrop id={screen.kind === 'home' ? `home${stopOf(game.level)}` : screen.kind === 'play' ? `play${screen.level}${game.theme}` : 'plain'}><Backdrop kind={screen.kind} theme={game.theme} level={screen.kind === 'play' ? screen.level : game.level} /></Stage></View>
      {/* The home and play panels are white: carry them down through the home-indicator inset. */}
      {(screen.kind === 'play' || screen.kind === 'home') && <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, height: 80, width: '100%', maxWidth: screen.kind === 'home' ? sc(560) : undefined, alignSelf: 'center', backgroundColor: '#fff' }} />}

      <Stage depth={screen.kind === 'home' ? 0 : screen.kind === 'play' || screen.kind === 'arrow' ? 2 : 1}
        id={`${screen.kind}-${'level' in screen ? screen.level : ''}-${'id' in screen ? screen.id : ''}-${screen.kind === 'play' ? `${!!screen.daily}${replayN}` : ''}`}>
      {screen.kind === 'home' && <HomeScreen go={(n) => setScreen(
        n === 'play' ? { kind: 'play', level: game.level } : n === 'daily' ? { kind: 'play', level: dailyLevel(), daily: true } : n === 'arrow' ? { kind: 'arrowMenu' }
          : n === 'battle' ? { kind: 'battle', id: Date.now() } : { kind: n })} />}
      {screen.kind === 'play' && <CrosswordScreen key={`${screen.level}${screen.daily}${replayN}`} onReplay={() => setReplayN((n) => n + 1)} level={screen.level} daily={screen.daily} onBack={home} onMap={() => setScreen({ kind: 'map' })}
        onNext={() => (screen.daily ? home() : setScreen({ kind: 'play', level: screen.level + 1 }))} />}
      {screen.kind === 'map' && <JourneyScreen onBack={home} onPlay={(level) => setScreen({ kind: 'play', level })} />}
      {screen.kind === 'themes' && <ThemesScreen onBack={screen.from === 'settings' ? () => setScreen({ kind: 'settings' }) : home} />}
      {screen.kind === 'stats' && <StatsScreen onBack={home} />}
      {screen.kind === 'book' && <WordBookScreen onBack={home} />}
      {screen.kind === 'settings' && <SettingsScreen onBack={home} onTutorial={() => setTutorial(true)} onThemes={() => setScreen({ kind: 'themes', from: 'settings' })} />}

      {(screen.kind === 'arrowMenu' || screen.kind === 'arrow' || screen.kind === 'battle') && (
        <ScreenHeader title={screen.kind === 'arrow' ? `Arrow Puzzle ${screen.level + 1}` : screen.kind === 'battle' ? 'Word Battle' : 'Arrow Puzzles'}
          onBack={screen.kind === 'arrow' ? arrowMenu : home}
          right={<IconButton icon={game.muted ? 'volume-off' : 'volume-high'} label={game.muted ? 'Sound on' : 'Sound off'} onPress={() => updateGame({ muted: !game.muted })} />} />
      )}
      {screen.kind === 'arrowMenu' && (
        <View style={s.sheet}>
        <ScrollView contentContainerStyle={s.menu}>
          <View style={s.progress}>
            <Art name="star" size={46} />
            <View style={{ flex: 1 }}>
              <Text style={s.progressTitle}>{total} of {PUZZLES.length * 3} stars</Text>
              <View style={s.bar}><View style={[s.barFill, { width: `${Math.round((total / (PUZZLES.length * 3)) * 100)}%` }]} /></View>
              <Text style={s.progressSub}>Solve picture-clue grids. Fewer hints, more stars.</Text>
            </View>
          </View>
          <View style={s.levels}>
            {PUZZLES.map((p, i) => (
              isUnlocked(stars, i) ? (
                <Pressable key={i} style={({ pressed }) => [s.level, stars[i] ? s.levelDone : s.levelNext, pressed && { transform: [{ scale: 0.96 }] }]} onPress={() => setScreen({ kind: 'arrow', level: i })}>
                  <Text style={s.levelNum}>{i + 1}</Text>
                  <View style={{ flexDirection: 'row' }}>
                    {[1, 2, 3].map((k) => <Icon key={k} name={k <= (stars[i] ?? 0) ? 'star' : 'star-outline'} size={14} color={k <= (stars[i] ?? 0) ? '#F5B301' : '#C2D3CF'} />)}
                  </View>
                </Pressable>
              ) : (
                <View key={i} style={[s.level, s.locked]}>
                  <Icon name="lock" size={22} color="#9BB1AD" />
                  <Text style={s.levelSub}>{i + 1}</Text>
                </View>
              )
            ))}
          </View>
        </ScrollView>
        </View>
      )}
      {screen.kind === 'arrow' && <View style={s.sheet}><ArrowGame key={`${screen.level}-${screen.id ?? 0}`} level={screen.level}
        onRetry={() => setScreen({ kind: 'arrow', level: screen.level, id: Date.now() })} puzzle={PUZZLES[screen.level]} onExit={arrowMenu}
        onNext={screen.level + 1 < PUZZLES.length ? () => setScreen({ kind: 'arrow', level: screen.level + 1 }) : undefined} /></View>}
      {screen.kind === 'battle' && <View style={s.sheet}><WordGame key={screen.id} onExit={home} /></View>}
      </Stage>
      {showTutorial && <Tutorial onDone={closeTutorial} />}
      <RateCard />
      <Toast text={toast} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, userSelect: 'none', paddingTop: Platform.OS === 'android' ? 32 : 0 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  title: { fontSize: 22, fontFamily: F.heavy, color: '#fff' },
  sheet: { flex: 1, backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden', marginTop: 4 },
  menu: { alignItems: 'center', padding: 24, paddingBottom: 48, gap: 12, flexGrow: 1 },
  section: { alignSelf: 'stretch', maxWidth: 420, fontSize: 18, fontFamily: F.heavy, color: C.ink },
  levels: { flexDirection: 'row', gap: 10, flexWrap: 'wrap', maxWidth: 420, alignSelf: 'stretch', justifyContent: 'center' },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 20, padding: 14, alignSelf: 'stretch', maxWidth: 420,
    shadowColor: '#06302B', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  progressTitle: { fontFamily: F.black, fontSize: 17, color: '#10302D' },
  progressSub: { fontFamily: F.regular, fontSize: 13, color: '#587370', marginTop: 4 },
  bar: { height: 8, borderRadius: 4, backgroundColor: '#E8ECF5', overflow: 'hidden', marginTop: 4 },
  barFill: { height: 8, borderRadius: 4, backgroundColor: '#F5B301' },
  level: { width: 72, height: 76, borderRadius: 20, backgroundColor: '#fff', borderWidth: 2, borderColor: '#E3E8F2', borderBottomWidth: 4, alignItems: 'center', justifyContent: 'center', gap: 2 },
  levelDone: { borderColor: '#FFD66B', backgroundColor: '#FFFBEF' },
  levelNext: { borderColor: '#F7A600', backgroundColor: '#FFE7A0' },
  levelNum: { fontSize: 26, fontFamily: F.black, color: '#2B2F3A', lineHeight: 36 },
  levelStars: { fontSize: 12, color: '#E0A10E', letterSpacing: 1 },
  locked: { backgroundColor: '#E9F2EF', borderColor: '#DDE2EA' },
  levelSub: { fontSize: 11, color: '#7A6440', fontFamily: F.bold },
});
