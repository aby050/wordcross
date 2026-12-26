// Level-complete celebration: ribbon, stars that pop one by one, an itemised reward that rolls up, and what comes next.
import { S, sc } from '../scale';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Icon from '../Icon';
import { Confetti, CountUp, F } from '../ui';
import { play } from '../sound';
import { getGame } from './store';
import { EASE, Shimmer, Squish } from './motion';
import { Art } from './chrome';
import { ChestArt, SoftGlow } from './Chest';
import type { Award } from './awards';
import { LEVELS_PER_PLACE, placeOf, stopOf } from './places';
import { Postcard, Postmark } from './Postcard';

const nd = Platform.OS !== 'web';
export type RewardLine = { label: string; amount: number };

const PRAISE = ['Solved!', 'Great job!', 'Brilliant!'];

export function WinCard({ level, daily, stars, lines, awards, onNext, onReplay, onHome, onMap }: {
  level: number; daily?: boolean; stars: number; lines: RewardLine[]; awards: Award[];
  onNext: () => void; onReplay: () => void; onHome: () => void; onMap: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const [tall, setTall] = useState(0);
  const fit = tall ? Math.min(1, (height - 36) / tall) : 1; // short phones: shrink the whole card so the buttons stay on screen
  const W = Math.min(sc(372), width - 28);
  const total = lines.reduce((n, l) => n + l.amount, 0) + awards.reduce((n, a) => n + a.reward, 0);
  const scrim = useRef(new Animated.Value(0)).current;
  const card = useRef(new Animated.Value(0)).current;
  const [rolled, setRolled] = useState(0);
  const place = placeOf(level);
  const chestDone = !daily && level % 10 === 0;
  const toChest = 10 - (level % 10);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(scrim, { toValue: 1, duration: 400, delay: 1000, useNativeDriver: nd }),
      Animated.sequence([Animated.delay(1100), Animated.spring(card, { toValue: 1, tension: 80, friction: 8, useNativeDriver: nd })]),
    ]).start();
    const id = setTimeout(() => setRolled(total), 2500);
    return () => clearTimeout(id);
  }, []);

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(4,30,28,0.5)', opacity: scrim }]} />
      <View style={s.center}>
        <Animated.View style={{ width: W, opacity: card, transform: [
          { translateY: card.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) },
          { scale: card.interpolate({ inputRange: [0, 1], outputRange: [0.9 * fit, fit] }) },
        ] }}>
          <View style={s.card} onLayout={(e) => setTall(e.nativeEvent.layout.height)}>
            {/* The postcard, with this level's tile lifting off it. A replay or the daily just shows the place. */}
            <View style={s.photo}>
              <Postcard place={place} width={W} first={daily ? 1 : stopOf(level) * LEVELS_PER_PLACE + 1} level={daily ? 99 : Math.max(level + 1, getGame().level)} lifting={daily ? undefined : level} />
              {chestDone && <Stamp name={place.name} />}
            </View>
            <View style={s.starsRow}>{[1, 2, 3].map((n) => <Star key={n} n={n} on={n <= stars} />)}</View>
            <Text style={s.praise}>{chestDone ? `${place.name}, complete!` : PRAISE[stars - 1]}</Text>
            {(chestDone || daily) && <Text style={s.fact}>{place.fact}</Text>}

            <View style={s.lines}>
              {lines.map((l, i) => <Line key={l.label} i={i} label={l.label} amount={l.amount} />)}
              {awards.map((a, i) => (
                <Line key={a.id} i={lines.length + i} label={`Award: ${a.title}`} amount={a.reward}
                  icon={<Icon name={a.icon as any} size={16} color={a.color} />} />
              ))}
              <View style={s.totalRow}>
                <Text style={s.totalLabel}>Total</Text>
                <View style={s.totalAmt}>
                  <Art name="coin" size={28} />
                  <CountUp value={rolled} style={s.totalNum} />
                </View>
              </View>
            </View>

            {!daily && (chestDone ? (
              <Pressable onPress={onMap} style={({ pressed }) => [s.chestCard, pressed && { opacity: 0.85 }]} accessibilityRole="button">
                <View style={{ alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ position: 'absolute' }}><SoftGlow size={90} /></View>
                  <ChestArt size={sc(50)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.chestTitle}>You earned a chest</Text>
                  <Text style={s.chestSub}>It's waiting on your journey</Text>
                </View>
                <Icon name="chevron-right" size={24} color="#B97700" />
              </Pressable>
            ) : (
              <View style={s.progress}>
                <ChestArt size={sc(30)} />
                <View style={s.track}><Bar to={(10 - toChest) / 10} /></View>
                <Text style={s.progressText}>{toChest} to chest</Text>
              </View>
            ))}

            <View style={s.buttons}>
              <Round icon="home" label="Home" onPress={onHome} />
              <Squish onPress={onNext} accessibilityRole="button" style={s.next}>
                <Text style={s.nextText}>{daily ? 'Done' : 'Next level'}</Text>
                <Shimmer width={240} />
              </Squish>
              {!daily && stars < 3 ? <Round icon="replay" label="Replay for 3 stars" onPress={onReplay} /> : <Round icon="cards" label="Your journey" onPress={onMap} />}
            </View>
          </View>
        </Animated.View>
      </View>
      <Confetti count={60} />
    </View>
  );
}

/** Thumps down once the last tile is gone. */
function Stamp({ name }: { name: string }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([Animated.delay(2400), Animated.spring(a, { toValue: 1, tension: 170, friction: 9, useNativeDriver: nd })]).start();
  }, []);
  return (
    <Animated.View style={{ position: 'absolute', right: sc(10), top: sc(10), opacity: a, transform: [{ rotate: '-12deg' }, { scale: a.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] }) }] }}>
      <Postmark size={104} name={name} />
    </Animated.View>
  );
}

function Star({ n, on }: { n: number; on: boolean }) {
  const a = useRef(new Animated.Value(0)).current;
  const glow = useRef(new Animated.Value(0)).current;
  const big = n === 2;
  useEffect(() => {
    const delay = 1500 + n * 240;
    Animated.sequence([
      Animated.delay(delay),
      Animated.spring(a, { toValue: 1, tension: 160, friction: 6, useNativeDriver: nd }),
    ]).start();
    if (!on) return;
    const id = setTimeout(() => play('word'), delay + 60);
    Animated.sequence([
      Animated.delay(delay + 80),
      Animated.timing(glow, { toValue: 1, duration: 160, useNativeDriver: nd }),
      Animated.timing(glow, { toValue: 0, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: nd }),
    ]).start();
    return () => clearTimeout(id);
  }, []);
  const size = big ? 62 : 48;
  return (
    <View style={{ width: sc(size), height: sc(size), marginTop: big ? 0 : 14, marginHorizontal: big ? 2 : -4, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', opacity: glow, transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.4] }) }] }}>
        <SoftGlow size={sc(size * 2)} color="#FFE066" />
      </Animated.View>
      <Animated.View style={{ opacity: a, transform: [
        { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) },
        { rotate: a.interpolate({ inputRange: [0, 1], outputRange: [`${n === 1 ? -60 : n === 3 ? 60 : -30}deg`, `${n === 1 ? -14 : n === 3 ? 14 : 0}deg`] }) },
      ] }}>
        <Art name="star" size={size} style={on ? undefined : { tintColor: '#3C5F5A', opacity: 0.9 }} />
      </Animated.View>
    </View>
  );
}

function Line({ i, label, amount, icon }: { i: number; label: string; amount: number; icon?: React.ReactNode }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([Animated.delay(1700 + i * 90), Animated.timing(a, { toValue: 1, duration: 320, easing: EASE, useNativeDriver: nd })]).start();
  }, []);
  return (
    <Animated.View style={[s.line, { opacity: a, transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }] }]}>
      {icon ?? <View style={s.dot} />}
      <Text style={s.lineLabel} numberOfLines={1}>{label}</Text>
      <Text style={s.lineAmt}>+{amount}</Text>
    </Animated.View>
  );
}

function Bar({ to }: { to: number }) {
  const a = useRef(new Animated.Value(Math.max(0, to - 0.1))).current;
  useEffect(() => {
    Animated.sequence([Animated.delay(2300), Animated.timing(a, { toValue: to, duration: 700, easing: EASE, useNativeDriver: false })]).start();
  }, []);
  return <Animated.View style={[s.fill, { width: a.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />;
}

function Round({ icon, label, onPress }: { icon: any; label: string; onPress: () => void }) {
  return (
    <Squish to={0.88} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} style={s.round}>
      <Icon name={icon} size={24} color="#0B7A6B" />
    </Squish>
  );
}

const s = S.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 12 },
  starsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', marginTop: -30, height: 64 },
  photo: { borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden', marginHorizontal: -18 },
  fact: { fontFamily: F.bold, fontSize: 14.5, lineHeight: 20, color: '#3F5C59', textAlign: 'center', marginTop: 4 },
  card: { backgroundColor: '#fff', borderRadius: 28, paddingHorizontal: 18, paddingBottom: 18,
    shadowColor: '#06302B', shadowOpacity: 0.4, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 },
  praise: { fontFamily: F.black, fontSize: 27, lineHeight: 33, color: '#10302D', textAlign: 'center' },
  lines: { marginTop: 12, backgroundColor: '#F1F8F6', borderRadius: 18, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 6 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#B9D5CE', marginHorizontal: 5 },
  lineLabel: { flex: 1, fontFamily: F.bold, fontSize: 14.5, color: '#3F5C59' },
  lineAmt: { fontFamily: F.black, fontSize: 15, color: '#8A5A00' },
  totalRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#D6E4E0', marginTop: 6, paddingTop: 8 },
  totalLabel: { flex: 1, fontFamily: F.black, fontSize: 16, color: '#10302D' },
  totalAmt: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  totalNum: { fontFamily: F.black, fontSize: 26, color: '#10302D' },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, paddingHorizontal: 4 },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: '#DDECE8', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: '#FFC933' },
  progressText: { fontFamily: F.heavy, fontSize: 13, color: '#587370' },
  chestCard: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, backgroundColor: '#FFF6D9', borderRadius: 18, padding: 10,
    borderWidth: 1.5, borderColor: '#FFD966' },
  chestTitle: { fontFamily: F.black, fontSize: 16, color: '#7A4300' },
  chestSub: { fontFamily: F.bold, fontSize: 13, color: '#9A6A1A' },
  buttons: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  next: { flex: 1, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
    backgroundColor: '#E8452A', borderBottomWidth: 5, borderBottomColor: '#AE2D16' },
  nextText: { fontFamily: F.black, fontSize: 21, color: '#fff' },
  round: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#E6F3EF', alignItems: 'center', justifyContent: 'center',
    borderBottomWidth: 3, borderBottomColor: '#C6DDD7' },
});
