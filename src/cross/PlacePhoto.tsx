// The photo behind the game. In a level it starts frosted and clears a little with every solved word.
import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { calm } from './motion';
import { pieceOf, placeOf } from './places';

const nd = Platform.OS !== 'web';

// How much of the photo is still frosted: 1 when a level starts, 0 when it is solved.
const frost = new Animated.Value(0);
let owner = 0;
/** The level on screen holds the frost, so an old one still fading out can't clear the new one's photo. */
export const holdFrost = () => { const me = ++owner; return () => { if (me === owner) setFrost(0, 0); }; };
export function setFrost(to: number, ms = 900) {
  Animated.timing(frost, { toValue: to, duration: calm() ? 0 : ms, easing: Easing.out(Easing.cubic), useNativeDriver: nd }).start();
}

// Each level looks at another corner of the place; the tenth steps back to the whole view.
const LOOK: [number, number, number][] = [
  [1.4, -0.2, 0], [1.4, 0.2, 0.08], [1.5, 0, -0.15], [1.35, 0.15, -0.1], [1.55, -0.1, 0],
  [1.4, 0.2, 0.12], [1.35, -0.15, -0.1], [1.5, 0.1, 0.12], [1.2, 0, 0.05], [1, 0, 0],
];

export function PlacePhoto({ level, still }: { level: number; still?: boolean }) {
  const p = placeOf(level);
  const [zoom, x, y] = still ? [1, 0, 0] : LOOK[pieceOf(level) - 1];
  // Never slide past the photo's own edge.
  const edge = (zoom - 1) / (2 * zoom), keep = (v: number) => Math.max(-edge, Math.min(edge, v));
  const dx = keep(x), dy = keep(y);
  // A slow drift keeps the view alive.
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (calm()) return;
    const loop = Animated.loop(Animated.sequence([1, 0].map((toValue) => Animated.timing(drift, { toValue, duration: 16000, easing: Easing.inOut(Easing.sin), useNativeDriver: nd }))));
    loop.start();
    return () => loop.stop();
  }, []);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: '#0A5A52' }, still && s.still]}>
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: drift.interpolate({ inputRange: [0, 1], outputRange: [1.01, 1.07] }) }] }]}>
        <View style={[StyleSheet.absoluteFill, { transform: [{ scale: zoom }, { translateX: `${dx * 100}%` }, { translateY: `${dy * 100}%` }] }]}>
          <Image source={p.photo} style={s.fill} resizeMode="cover" />
          {!still && <Animated.Image source={p.photo} blurRadius={Platform.OS === 'web' ? 9 : Platform.OS === 'ios' ? 18 : 12} style={[s.fill, { opacity: frost }]} resizeMode="cover" />}
        </View>
      </Animated.View>
      {!still && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#E9FBF6', opacity: frost.interpolate({ inputRange: [0, 1], outputRange: [0, 0.1] }) }]} />}
      <LinearGradient colors={['rgba(4,34,32,0.62)', 'rgba(4,34,32,0.06)', 'rgba(4,34,32,0)']} locations={[0, 0.24, 1]} style={StyleSheet.absoluteFill} />
    </View>
  );
}

// Home covers the lower part with its sheet, so the photo sits in what is left.
const s = StyleSheet.create({ still: { bottom: '36%' }, fill: { position: 'absolute', width: '100%', height: '100%' } });
