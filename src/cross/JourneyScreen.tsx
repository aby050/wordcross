// The trip: one postcard per place. Finish its ten levels to clear the photo, get the postmark and open the chest.
import { useMemo, useRef, useState } from 'react';
import { Animated, FlatList, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Icon from '../Icon';
import { S, sc } from '../scale';
import { chestReward, getGame, updateGame, useGame } from './store';
import { F } from '../ui';
import { fmt, IconButton, ScreenHeader, Stat } from './chrome';
import { calm, FadeIn, Float } from './motion';
import { ChestArt, ChestReveal } from './Chest';
import { LEVELS_PER_PLACE as PER, PLACES, placeOfStop, stopOf } from './places';
import { Postcard, Postmark } from './Postcard';
import { KIND_NAMES, kindOf } from './generate';

export default function JourneyScreen({ onBack, onPlay }: { onBack: () => void; onPlay: (level: number) => void }) {
  const g = useGame();
  const { width, height } = useWindowDimensions();
  const W = Math.min(width - sc(32), sc(460));
  const now = stopOf(g.level);
  const stops = useMemo(() => Array.from({ length: Math.max(PLACES.length, now + 6) }, (_, i) => i), [now]);
  const total = Object.values(g.stars).reduce((a, b) => a + b, 0);
  const [opening, setOpening] = useState<number | null>(null);
  // The starting index is dropped after the first scroll: while it is set, the list draws nothing at the very top.
  const [moved, setMoved] = useState(false);
  const [viewing, setViewing] = useState<number | null>(null);
  // Open on the place just finished while its chest is still waiting.
  const [start] = useState(() => (now > 0 && !g.chests.includes(now) ? now - 1 : now));
  const cardH = Math.round(W * 0.625) + sc(74), gap = sc(18), row = cardH + gap;

  const scroll = useRef(new Animated.Value(start * row)).current;
  const view = height - sc(70);

  const open = (k: number) => {
    if (getGame().chests.includes(k)) return;
    const r = chestReward(k);
    updateGame((s) => ({ coins: s.coins + r.coins, ink: s.ink + r.ink, chests: [...s.chests, k] }));
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Your journey" onBack={onBack} right={<Stat art="star" value={fmt(total)} label={`${total} stars`} />} />
      <FlatList data={stops} scrollEventThrottle={16} onScroll={(e) => { const y = e.nativeEvent.contentOffset.y; scroll.setValue(y); if (!moved && Math.abs(y - start * row) > 4) setMoved(true); }} keyExtractor={(i) => String(i)} initialScrollIndex={moved ? undefined : start} windowSize={9} initialNumToRender={3} maxToRenderPerBatch={4} updateCellsBatchingPeriod={16}
        getItemLayout={(_, i) => ({ length: row, offset: row * i, index: i })}
        showsVerticalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center', paddingBottom: sc(50) }}
        renderItem={({ item: stop }) => {
          const place = placeOfStop(stop), first = stop * PER + 1, k = stop + 1;
          const done = g.level > stop * PER + PER, locked = stop > now;
          const chest = done && !g.chests.includes(k);
          return (
            <Animated.View style={[s.card, { width: W, height: cardH, marginBottom: gap }, locked && s.cardLocked, !calm() && {
              // Cards grow into place as they scroll up from the bottom.
              transform: [{ scale: scroll.interpolate({ inputRange: [stop * row - view, stop * row - view + row], outputRange: [0.88, 1], extrapolate: 'clamp' }) }] }]}>
              <View style={s.photo}>
                <Postcard place={place} first={first} level={g.level} width={W} onPlay={locked ? undefined : onPlay} />
                {done && (
                  <Pressable onPress={() => setViewing(stop)} style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel={`Open the ${place.name} postcard`}>
                    <View style={s.mark}><Postmark size={86} name={place.name} /></View>
                  </Pressable>
                )}
              </View>
              <View style={s.foot}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.name, locked && { color: '#fff' }]} numberOfLines={1}>{place.name}</Text>
                  <Text style={[s.sub, locked && { color: 'rgba(255,255,255,0.8)' }]} numberOfLines={1}>
                    {done ? place.country : locked ? `Levels ${first} to ${first + PER - 1}` : `${place.country}, ${g.level - first} of ${PER} pieces`}
                  </Text>
                </View>
                {chest ? (
                  <Pressable onPress={() => setOpening(k)} style={({ pressed }) => [s.chest, pressed && { transform: [{ scale: 0.96 }] }]} accessibilityRole="button">
                    <Float range={2} period={1300}><ChestArt size={sc(38)} /></Float>
                    <Text style={s.chestText}>Open</Text>
                  </Pressable>
                ) : done ? <Icon name="chevron-right" size={26} color="#9BB1AD" /> : locked ? <Icon name="lock" size={22} color="rgba(255,255,255,0.6)" /> : <ChestArt size={sc(38)} />}
              </View>
            </Animated.View>
          );
        }} />

      {viewing !== null && <Viewer stop={viewing} onClose={() => setViewing(null)} onPlay={onPlay} />}
      {opening !== null && (
        <ChestReveal chest={opening} {...chestReward(opening)} onOpen={() => open(opening)} onClose={() => setOpening(null)} />
      )}
    </View>
  );
}

/** A finished postcard, full screen, with its levels to replay. */
function Viewer({ stop, onClose, onPlay }: { stop: number; onClose: () => void; onPlay: (level: number) => void }) {
  const g = useGame();
  const p = placeOfStop(stop);
  return (
    <FadeIn y={0} scale={1.04} duration={320} style={s.viewer}>
      <Image source={p.photo} style={s.full} resizeMode="cover" accessibilityLabel={`Photo of ${p.name}`} />
      <LinearGradient colors={['rgba(4,34,32,0.45)', 'rgba(4,34,32,0)', 'rgba(4,34,32,0.9)']} locations={[0, 0.25, 0.72]} style={StyleSheet.absoluteFill} />
      <View style={s.viewTop}><IconButton icon="close" label="Close" onPress={onClose} /></View>
      <View style={s.viewBody}>
        <Text style={s.viewName}>{p.name}</Text>
        <Text style={s.viewFact}>{p.fact}</Text>
        <View style={s.levels}>
          {Array.from({ length: PER }, (_, i) => {
            const lv = stop * PER + 1 + i, st = g.stars[lv] ?? 0;
            return (
              <Pressable key={lv} onPress={() => onPlay(lv)} style={({ pressed }) => [s.lv, pressed && { opacity: 0.8 }]} accessibilityRole="button"
                accessibilityLabel={`Replay level ${lv}, ${KIND_NAMES[kindOf(lv)]}, ${st} stars`}>
                <Text style={s.lvNum}>{lv}</Text>
                <View style={{ flexDirection: 'row' }}>{[1, 2, 3].map((n) => <Icon key={n} name="star" size={13} color={n <= st ? '#F0A400' : '#CFE0DB'} />)}</View>
              </Pressable>
            );
          })}
        </View>
        <Text style={s.credit}>Photo by {p.by} on Unsplash</Text>
      </View>
    </FadeIn>
  );
}

const s = S.create({
  card: { borderRadius: 24, backgroundColor: '#fff', overflow: 'hidden' },
  cardLocked: { backgroundColor: 'rgba(5,60,53,0.85)' },
  photo: { overflow: 'hidden' },
  mark: { position: 'absolute', right: 8, top: 8, transform: [{ rotate: '-12deg' }] },
  foot: { height: 74, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 },
  name: { fontFamily: F.black, fontSize: 21, lineHeight: 26, color: '#10302D' },
  sub: { fontFamily: F.bold, fontSize: 14, color: '#587370' },
  chest: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 52, borderRadius: 18, paddingLeft: 8, paddingRight: 14, backgroundColor: '#FFC93C', borderBottomWidth: 4, borderBottomColor: '#D99400' },
  chestText: { fontFamily: F.black, fontSize: 16, color: '#3D2600' },
  viewer: { position: 'absolute', top: -60, left: 0, right: 0, bottom: -60, backgroundColor: '#0A5A52' },
  full: { position: 'absolute', width: '100%', height: '100%' },
  viewTop: { position: 'absolute', top: 70, left: 16 },
  viewBody: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 90 },
  viewName: { fontFamily: F.black, fontSize: 38, lineHeight: 44, color: '#fff', textAlign: 'center' },
  viewFact: { fontFamily: F.bold, fontSize: 17, lineHeight: 24, color: '#fff', textAlign: 'center', marginTop: 6, maxWidth: 380 },
  levels: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 20, maxWidth: 360 },
  lv: { width: 60, height: 54, borderRadius: 16, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  lvNum: { fontFamily: F.black, fontSize: 18, lineHeight: 23, color: '#10302D' },
  credit: { fontFamily: F.bold, fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 16 },
});
