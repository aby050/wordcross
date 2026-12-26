import { S, sc } from '../scale';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Icon from '../Icon';
import { F } from '../ui';
import { FadeIn } from './motion';
import { DAILY_BONUS, HINT_COST } from './store';

const STEPS = [
  { icon: 'gesture-tap', color: '#0B8A78', title: 'Pick a word',
    body: 'Tap a square to choose a word. Tap it again to turn between across and down. The clue is under the grid.' },
  { icon: 'alphabetical-variant', color: '#E8452A', title: 'Tap the letters',
    body: 'Build the word from the yellow tiles. A few of them don\'t belong! You can switch to a full keyboard at any time.' },
  { icon: 'image-filter-hdr', color: '#0E7FB8', title: 'Clear the photo',
    body: 'Every word melts the frost a little. Ten levels finish a postcard from a real place, and a new trip begins.' },
  { icon: 'lightbulb-on', color: '#B87400', title: 'Stuck? Take a hint',
    body: `Solved words earn letter points. Spend 12 of them, or ${HINT_COST} coins, on a hint. You get ${DAILY_BONUS} free coins every day you come back.` },
];

/** First-launch walkthrough, also reachable from Settings. */
export default function Tutorial({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <View style={s.overlay}>
      <FadeIn y={30} scale={0.96} style={s.card}>
        <FadeIn key={i} y={10} duration={380} style={{ alignItems: 'center', gap: 10 }}>
          <View style={[s.badge, { backgroundColor: step.color }]}><Icon name={step.icon as any} size={40} color="#fff" /></View>
          <Text style={s.title}>{step.title}</Text>
          <Text style={s.body}>{step.body}</Text>
        </FadeIn>
        <View style={s.dots}>
          {STEPS.map((_, k) => <View key={k} style={[s.dot, k === i && s.dotOn]} />)}
        </View>
        <Pressable onPress={() => (last ? onDone() : setI(i + 1))} style={s.btn} accessibilityRole="button">
          <Text style={s.btnText}>{last ? "Let's play" : 'Next'}</Text>
        </Pressable>
        {!last && <Pressable onPress={onDone} hitSlop={8}><Text style={s.skip}>Skip</Text></Pressable>}
      </FadeIn>
    </View>
  );
}

const s = S.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(4,30,28,0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: '#fff', borderRadius: 28, padding: 24, alignItems: 'center', gap: 16, width: '100%', maxWidth: 360 },
  badge: { width: 80, height: 80, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: F.heavy, fontSize: 24, color: '#10302D', textAlign: 'center' },
  body: { fontFamily: F.regular, fontSize: 16, color: '#28474A', textAlign: 'center', lineHeight: 22, minHeight: 88 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#D3E4DF' },
  dotOn: { width: 22, backgroundColor: '#0B8A78' },
  btn: { backgroundColor: '#0B8A78', borderRadius: 24, paddingVertical: 13, alignSelf: 'stretch', alignItems: 'center', borderBottomWidth: 4, borderBottomColor: '#076457' },
  btnText: { color: '#fff', fontFamily: F.heavy, fontSize: 18 },
  skip: { fontFamily: F.bold, color: '#587370', fontSize: 14 },
});
