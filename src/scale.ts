// Tablet layout: one factor K. Phones are 1; on tablets every size grows together, so screens keep their proportions.
import { Dimensions, StyleSheet } from 'react-native';

const { width, height } = Dimensions.get('window');
const short = Math.min(width, height);
export const K = short >= 700 && height > width ? Math.min(1.7, short / 540) : 1;
export const sc = (n: number) => Math.round(n * K * 2) / 2;

const FIXED = new Set(['flex', 'flexGrow', 'flexShrink', 'opacity', 'zIndex', 'elevation', 'shadowOpacity', 'aspectRatio']);
/** StyleSheet.create, with every number scaled by K. */
export const S = {
  ...StyleSheet,
  create: ((styles: Record<string, any>) => {
    if (K === 1) return StyleSheet.create(styles);
    const out: Record<string, any> = {};
    for (const name in styles) {
      out[name] = {};
      for (const prop in styles[name]) {
        const v = styles[name][prop];
        out[name][prop] = typeof v === 'number' && !FIXED.has(prop) && Math.abs(v) >= 1 ? sc(v) : v;
      }
    }
    return StyleSheet.create(out);
  }) as typeof StyleSheet.create,
};
