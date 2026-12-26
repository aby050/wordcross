// A place's postcard: ten tiles over its photo, and every solved level lifts one away.
import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import Icon from '../Icon';
import { S, sc } from '../scale';
import { F } from '../ui';
import { LEVELS_PER_PLACE, Place } from './places';
import { calm, EASE } from './motion';

const nd = Platform.OS !== 'web';
const COLS = 5;

export function Postcard({ place, first, level, width, lifting, onPlay }: {
  place: Place; first: number; level: number; width: number; lifting?: number; onPlay?: (level: number) => void;
}) {
  const height = Math.round(width * 0.625), tw = width / COLS, th = height / 2;
  const complete = level >= first + LEVELS_PER_PLACE;
  return (
    <View style={{ width, height, backgroundColor: '#0A5A52' }}>
      <Image source={place.thumb} style={{ width, height }} resizeMode="cover" accessibilityLabel={complete ? `Photo of ${place.name}` : undefined} />
      {Array.from({ length: LEVELS_PER_PLACE }, (_, i) => {
        const lv = first + i;
        const box = { position: 'absolute' as const, left: (i % COLS) * tw, top: Math.floor(i / COLS) * th, width: tw, height: th };
        if (lv === lifting) return <Lift key={i} box={box} />;
        if (lv < level) {
          return onPlay && !complete ? <Pressable key={i} onPress={() => onPlay(lv)} style={box} accessibilityRole="button" accessibilityLabel={`Replay level ${lv}`} /> : null;
        }
        const now = lv === level && !!onPlay;
        return (
          <View key={i} style={[box, { padding: 1.5 }]}>
            {now ? (
              <Pulse>
                <Pressable onPress={() => onPlay!(lv)} style={[s.tile, s.now]} accessibilityRole="button" accessibilityLabel={`Play level ${lv}`}>
                  <Text style={s.nowNum}>{lv}</Text>
                  <Icon name="play" size={18} color="#3D2600" />
                </Pressable>
              </Pulse>
            ) : <View style={s.tile}><Text style={s.num}>{lv}</Text></View>}
          </View>
        );
      })}
    </View>
  );
}

function Pulse({ children }: { children: React.ReactNode }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (calm()) return;
    const loop = Animated.loop(Animated.sequence([1, 0].map((toValue) => Animated.timing(a, { toValue, duration: 800, easing: Easing.inOut(Easing.sin), useNativeDriver: nd }))));
    loop.start();
    return () => loop.stop();
  }, []);
  return <Animated.View style={{ flex: 1, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) }] }}>{children}</Animated.View>;
}

/** The tile this level earned, flipping up and off the card. */
function Lift({ box }: { box: { position: 'absolute'; left: number; top: number; width: number; height: number } }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([Animated.delay(700), Animated.timing(a, { toValue: 1, duration: 800, easing: EASE, useNativeDriver: nd })]).start();
  }, []);
  return (
    <Animated.View style={[box, { padding: 1.5, opacity: a.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
      transform: [
        { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -box.height * 0.9] }) },
        { rotate: a.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '24deg'] }) },
        { scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 1.2] }) },
      ] }]}>
      <View style={[s.tile, s.now]}><Icon name="check-bold" size={24} color="#3D2600" /></View>
    </Animated.View>
  );
}

/** Postmark stamped on a finished card. */
export function Postmark({ size, name, color = '#fff' }: { size: number; name: string; color?: string }) {
  const text = name.toUpperCase();
  return (
    <Svg width={sc(size)} height={sc(size)} viewBox="0 0 120 120" pointerEvents="none">
      <Circle cx="60" cy="60" r="54" stroke={color} strokeWidth="4" fill="rgba(5,40,37,0.35)" />
      <Circle cx="60" cy="60" r="45" stroke={color} strokeWidth="1.6" fill="none" />
      <Path d="M40 40 L52 52 L80 26" stroke={color} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <SvgText x="60" y="75" fill={color} fontFamily={F.black} fontSize={Math.min(17, 128 / text.length)} textAnchor="middle">{text}</SvgText>
      <Path d="M30 84 q7.5 -6 15 0 t15 0 t15 0 t15 0" stroke={color} strokeWidth="2.4" fill="none" />
    </Svg>
  );
}

const s = S.create({
  tile: { flex: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(9,104,92,0.93)', borderBottomWidth: 3, borderBottomColor: 'rgba(4,60,53,0.95)' },
  num: { fontFamily: F.black, fontSize: 18, color: 'rgba(255,255,255,0.75)' },
  now: { backgroundColor: '#FFC93C', borderBottomWidth: 4, borderBottomColor: '#D99400' },
  nowNum: { fontFamily: F.black, fontSize: 20, lineHeight: 24, color: '#3D2600' },
});
