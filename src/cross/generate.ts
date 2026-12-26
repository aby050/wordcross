import { Clue, CLUES, THEME_CLUES, THEME_NAMES, ThemeKey, tooClose } from './clues';
import { PIC_WORDS } from './pics';

export type Dir = 'across' | 'down';
export type Entry = { num: number; dir: Dir; row: number; col: number; answer: string; clue: string };
/** What makes a level different from the one before it. */
export type Kind = 'classic' | 'theme' | 'picture' | 'secret' | 'dash' | 'grand';
/** A word hidden in the grid: cells[i] holds its letter i. */
export type Secret = { word: string; cells: [number, number][]; options: string[] };
export type Crossword = {
  size: number; solution: (string | null)[][]; entries: Entry[]; kind: Kind;
  theme: ThemeKey | null; themeOptions: ThemeKey[]; secret: Secret | null;
  par: number; // dash levels: seconds to beat
};

/** Small deterministic RNG so level N is always the same puzzle. */
function rng(seed: number) {
  let a = seed * 2654435761 >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(list: T[], r: () => number) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Ten levels per place, always in this rhythm: something new every level, a big one to finish the postcard. */
const RHYTHM: Kind[] = ['classic', 'theme', 'picture', 'theme', 'secret', 'classic', 'picture', 'dash', 'theme', 'grand'];
export const kindOf = (level: number): Kind => RHYTHM[(level - 1) % 10];
export const KIND_NAMES: Record<Kind, string> = {
  classic: 'Classic', theme: 'Mystery topic', picture: 'Picture clues', secret: 'Secret word', dash: 'Beat the clock', grand: 'Grand puzzle',
};

/** Grid size and word count grow with the level: easy → expert. */
export function difficulty(level: number) {
  if (level <= 20) return { size: 6, words: 5, maxLen: 5, label: 'Easy' };
  if (level <= 100) return { size: 7, words: 8, maxLen: 7, label: 'Medium' };
  if (level <= 300) return { size: 8, words: 11, maxLen: 8, label: 'Hard' };
  return { size: 9, words: 13, maxLen: 9, label: 'Expert' };
}

/** Grand levels reach one step up; picture levels stay a little smaller so the pictures don't repeat. */
function shape(level: number, kind: Kind) {
  const d = difficulty(level);
  if (kind === 'grand') return { size: Math.min(9, d.size + 1), words: d.words + 3, maxLen: Math.min(9, d.maxLen + 1) };
  if (kind === 'picture') return { size: d.size, words: Math.min(d.words, 9), maxLen: Math.max(6, d.maxLen) };
  return d;
}

const PIC_CLUES: Clue[] = PIC_WORDS.map((word) => ({ word, clue: 'What is this?' }));
const THEME_KEYS = Object.keys(THEME_NAMES) as ThemeKey[];

/** Topic levels walk through a fresh shuffle of all topics, so one never comes up twice in a row. */
export function themeFor(level: number): ThemeKey | null {
  if (kindOf(level) !== 'theme') return null;
  const nth = Math.floor((level - 1) / 10) * 3 + [2, 4, 9].indexOf(((level - 1) % 10) + 1);
  const lap = Math.floor(nth / THEME_KEYS.length);
  const order = shuffle(THEME_KEYS, rng(lap * 53 + 9));
  if (lap && order[0] === shuffle(THEME_KEYS, rng((lap - 1) * 53 + 9))[THEME_KEYS.length - 1]) [order[0], order[1]] = [order[1], order[0]];
  return order[nth % THEME_KEYS.length];
}

export function generate(level: number): Crossword {
  const kind = kindOf(level), d = shape(level, kind), theme = themeFor(level);
  const pool = kind === 'picture' ? PIC_CLUES : theme ? THEME_CLUES[theme] : CLUES;
  // Build a few grids and keep the one with the most words and crossings.
  let best: Placed[] | null = null, bestScore = -1;
  for (let attempt = 0; attempt < 7; attempt++) {
    const got = build(d.size, d.words, d.maxLen, rng(level * 97 + attempt), pool);
    const score = got.length * 10 + crossings(got);
    if (score > bestScore) { best = got; bestScore = score; }
    if (got.length >= d.words && crossings(got) >= got.length) break;
  }
  return finish(level, kind, d.size, best!, theme);
}

const cellKeys = (p: Placed) => Array.from({ length: p.word.length }, (_, i) => `${p.row + (p.dir === 'down' ? i : 0)},${p.col + (p.dir === 'across' ? i : 0)}`);
function crossings(placed: Placed[]) {
  const all = placed.flatMap(cellKeys);
  return all.length - new Set(all).size;
}

type Placed = { word: string; clue: string; row: number; col: number; dir: Dir };

function build(size: number, target: number, maxLen: number, r: () => number, words: Clue[]): Placed[] {
  const pool = shuffle(words.filter((c) => c.word.length <= Math.min(maxLen, size)), r).slice(0, 600); // plenty, and quick on old phones
  const grid: (string | null)[][] = Array.from({ length: size }, () => Array(size).fill(null));
  // Which cells already carry an across / down word, so a word never lies on top of another in its own direction.
  const used = { across: grid.map((r) => r.map(() => false)), down: grid.map((r) => r.map(() => false)) };
  const placed: Placed[] = [];
  const at = (y: number, x: number) => (y < 0 || x < 0 || y >= size || x >= size ? null : grid[y][x]);

  const fits = (w: string, row: number, col: number, dir: Dir) => {
    const dy = dir === 'down' ? 1 : 0, dx = dir === 'across' ? 1 : 0;
    const endY = row + dy * (w.length - 1), endX = col + dx * (w.length - 1);
    if (row < 0 || col < 0 || endY >= size || endX >= size) return -1;
    if (at(row - dy, col - dx) || at(endY + dy, endX + dx)) return -1;
    let crossings = 0;
    for (let i = 0; i < w.length; i++) {
      const y = row + dy * i, x = col + dx * i, cur = grid[y][x];
      if (cur) { if (cur !== w[i] || used[dir][y][x]) return -1; crossings++; continue; }
      // A new letter must not touch other letters sideways (no accidental words).
      if (at(y + dx, x + dy) || at(y - dx, x - dy)) return -1;
    }
    return crossings === w.length ? -1 : crossings;
  };
  const put = (c: { word: string; clue: string }, row: number, col: number, dir: Dir) => {
    for (let i = 0; i < c.word.length; i++) {
      const y = row + (dir === 'down' ? i : 0), x = col + (dir === 'across' ? i : 0);
      grid[y][x] = c.word[i];
      used[dir][y][x] = true;
    }
    placed.push({ ...c, row, col, dir });
  };

  const first = pool.shift()!;
  put(first, Math.floor(size / 2) - 1 + Math.floor(r() * 2), Math.floor(r() * (size - first.word.length + 1)), 'across');

  for (const c of pool) {
    if (placed.length >= target) break;
    if (placed.some((p) => p.word === c.word)) continue;
    let best: { row: number; col: number; dir: Dir; score: number } | null = null;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const ch = grid[y][x];
      if (!ch || (used.across[y][x] && used.down[y][x])) continue;
      for (let i = 0; i < c.word.length; i++) {
        if (c.word[i] !== ch) continue;
        for (const dir of ['across', 'down'] as Dir[]) {
          const row = dir === 'down' ? y - i : y, col = dir === 'across' ? x - i : x;
          const s = fits(c.word, row, col, dir);
          if (s > 0 && (!best || s + r() > best.score)) best = { row, col, dir, score: s + r() };
        }
      }
    }
    if (best) put(c, best.row, best.col, best.dir);
  }
  return placed;
}

/** Hides a word in the grid: every letter sits in its own square, spread over different answers where possible. */
function hide(level: number, solution: (string | null)[][], placed: Placed[]): Secret | null {
  const r = rng(level * 131 + 5);
  const spots = shuffle(solution.flatMap((row, y) => row.flatMap((ch, x) => (ch ? [{ ch, y, x }] : []))), r);
  const inGrid = new Set(placed.map((p) => p.word));
  const pool = shuffle(CLUES.filter((c) => c.word.length >= 5 && c.word.length <= 6 && !inGrid.has(c.word)), r);
  for (const { word } of pool) {
    const left = spots.slice();
    const cells: [number, number][] = [];
    for (const ch of word) {
      const i = left.findIndex((s) => s.ch === ch);
      if (i < 0) break;
      const [s] = left.splice(i, 1);
      cells.push([s.y, s.x]);
    }
    if (cells.length < word.length) continue;
    const others = pool.filter((c) => c.word !== word && c.word.length === word.length).slice(0, 2).map((c) => c.word);
    return { word, cells, options: shuffle([word, ...others], r) };
  }
  return null;
}

function finish(level: number, kind: Kind, size: number, placed: Placed[], theme: ThemeKey | null): Crossword {
  const solution: (string | null)[][] = Array.from({ length: size }, () => Array(size).fill(null));
  for (const p of placed) for (let i = 0; i < p.word.length; i++)
    solution[p.row + (p.dir === 'down' ? i : 0)][p.col + (p.dir === 'across' ? i : 0)] = p.word[i];
  // Standard numbering: row-major order over cells where a word starts.
  const starts = [...new Set(placed.map((p) => p.row * size + p.col))].sort((a, b) => a - b);
  const entries = placed
    .map((p) => ({ num: starts.indexOf(p.row * size + p.col) + 1, dir: p.dir, row: p.row, col: p.col, answer: p.word, clue: p.clue }))
    .sort((a, b) => (a.dir === b.dir ? a.num - b.num : a.dir === 'across' ? -1 : 1));
  const r = rng(level * 71 + 3);
  const themeOptions = theme ? shuffle([theme, ...shuffle(THEME_KEYS.filter((k) => k !== theme && !tooClose(k, theme)), r).slice(0, 2)], r) : [];
  return { size, solution, entries, kind, theme, themeOptions, secret: kind === 'secret' ? hide(level, solution, placed) : null, par: entries.length * 14 };
}

export const cellsOf = (e: Entry) =>
  Array.from({ length: e.answer.length }, (_, i) => [e.row + (e.dir === 'down' ? i : 0), e.col + (e.dir === 'across' ? i : 0)] as [number, number]);
