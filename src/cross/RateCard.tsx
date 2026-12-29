// Our own rating card, on both phones. When it opens is decided in reviewPrompt.ts.
// The stars are decoration: whoever taps goes to the store, nobody is sorted by how they feel.
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { S } from '../scale';
import { F } from '../ui';
import { onRateCard, openStorePage } from '../reviewPrompt';
import { Art } from './chrome';
import { calm, FadeIn, Shimmer, Squish } from './motion';

const nd = Platform.OS !== 'web';

export function RateCard() {
  const [open, setOpen] = useState(false);
  useEffect(() => onRateCard(() => setOpen(true)), []);
  if (!open) return null;
  const close = () => setOpen(false);
  return (
    <View style={s.scrim} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel="Close" />
      <FadeIn y={60} scale={0.92} duration={460} style={s.card}>
        <View style={s.stars}>{[0, 1, 2, 3, 4].map((i) => <PopStar key={i} i={i} />)}</View>
        <Text style={s.title}>Rate WordCross</Text>
        <Text style={s.body}>Ratings help other puzzle fans find the game. It takes a few seconds.</Text>
        <Squish style={s.go} onPress={() => { close(); openStorePage(); }} accessibilityRole="button">
          <Text style={s.goText}>Rate on {Platform.OS === 'ios' ? 'the App Store' : 'Google Play'}</Text>
          <Shimmer width={320} />
        </Squish>
        <Pressable onPress={close} hitSlop={8} style={s.later} accessibilityRole="button"><Text style={s.laterText}>Later</Text></Pressable>
      </FadeIn>
    </View>
  );
}

function PopStar({ i }: { i: number }) {
  const a = useRef(new Animated.Value(calm() ? 1 : 0)).current;
  useEffect(() => { Animated.spring(a, { toValue: 1, delay: 260 + i * 110, tension: 150, friction: 7, useNativeDriver: nd }).start(); }, []);
  return (
    <Animated.View style={{ opacity: a.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [
      { translateY: [10, 2, 0, 2, 10][i] }, { scale: a }, { rotate: a.interpolate({ inputRange: [0, 1], outputRange: ['-80deg', `${(i - 2) * 7}deg`] }) },
    ] }}><Art name="star" size={44} /></Animated.View>
  );
}

const s = S.create({
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50, backgroundColor: 'rgba(4,30,28,0.62)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 350, backgroundColor: '#fff', borderRadius: 30, padding: 24, alignItems: 'center' },
  stars: { flexDirection: 'row', gap: 4, height: 62, alignItems: 'flex-start' },
  title: { fontFamily: F.black, fontSize: 25, lineHeight: 31, color: '#10302D', marginTop: 6 },
  body: { fontFamily: F.bold, fontSize: 15, lineHeight: 21, color: '#3F5C59', textAlign: 'center', marginTop: 4 },
  go: { alignSelf: 'stretch', height: 58, borderRadius: 20, marginTop: 20, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#E8452A', borderBottomWidth: 5, borderBottomColor: '#AE2D16' },
  goText: { fontFamily: F.black, fontSize: 19, color: '#fff' },
  later: { marginTop: 14, paddingVertical: 4, paddingHorizontal: 20 },
  laterText: { fontFamily: F.heavy, fontSize: 15.5, color: '#587370' },
});
