import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Icon from '../Icon';
import { K, S, sc } from '../scale';
import { cellsOf, Dir, Entry, generate, difficulty, KIND_NAMES, kindOf } from './generate';
import { PICS } from './pics';
import { placeOf } from './places';
import { holdFrost, setFrost } from './PlacePhoto';
import { THEME_NAMES, ThemeKey } from './clues';
import { Award, checkAwards, trackStreak } from './awards';
import { COMBO_BONUS, COMBO_MS, DAILY_REWARD, dayKey, earnInk, getGame, DASH_BONUS, HINT_COST, INK_HINT, SECRET_BONUS, THEME_BONUS, recordWords, LEVEL_REWARD, NO_HINT_BONUS, updateGame, useGame } from './store';
import { themeById } from './themes';
import { F, Toast } from '../ui';
import { calm, EASE, FadeIn, Squish } from './motion';
import { Art, BackButton, fmt, Stat } from './chrome';
import { RewardLine, WinCard } from './WinCard';
import { play } from '../sound';
import { goodMoment } from '../reviewPrompt';

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const ERASERS = 3;

export default function CrosswordScreen({ level, onBack, onNext, onMap, daily, onReplay }: { level: number; onBack: () => void; onNext: () => void; onMap: () => void; daily?: boolean; onReplay: () => void }) {
  const game = useGame();
  const t = themeById(game.theme);
  const { width } = useWindowDimensions();
  const puzzle = useMemo(() => generate(level), [level]);
  const { size, solution, entries } = puzzle;
  const [newAwards, setNewAwards] = useState<Award[]>([]);
  const [guess, setGuess] = useState<'idle' | 'open' | 'right' | 'wrong'>('idle');
  const guessRef = useRef(guess);
  guessRef.current = guess;
  // Topic levels hide what the words share; secret levels hide a word in the ringed squares. Both can be called early.
  const { secret, kind } = puzzle;
  const pickSecret = (w: string) => {
    if (w === secret!.word) { setGuess('right'); updateGame((g) => ({ coins: g.coins + SECRET_BONUS })); say(`Yes, ${w}! +${SECRET_BONUS} coins`); play('word'); }
    else { setGuess('wrong'); say('Not that one. Fill the ringed squares to see it'); play('wrong'); }
  };
  const pickTheme = (k: ThemeKey) => {
    if (k === puzzle.theme) { setGuess('right'); updateGame((g) => ({ coins: g.coins + THEME_BONUS, themeWins: g.themeWins + 1 })); const got = checkAwards(); if (got.length) setNewAwards((n) => [...n, ...got]); say(got.length ? `Award: ${got[0].title}!` : `Yes, ${THEME_NAMES[k]}! +${THEME_BONUS} coins`); play('word'); }
    else { setGuess('wrong'); say(`Not quite, it was ${THEME_NAMES[puzzle.theme!]}`); play('wrong'); }
  };

  const [fill, setFill] = useState<string[][]>(() => solution.map((row) => row.map(() => '')));
  const [locked, setLocked] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState<[number, number]>([entries[0].row, entries[0].col]);
  const [dir, setDir] = useState<Dir>(entries[0].dir);
  const [erasers, setErasers] = useState(ERASERS);
  // Solved-word light sweep: cell key → its position along the word.
  const [flash, setFlash] = useState<Map<string, number>>(new Map());
  const [sweepId, setSweepId] = useState(0);
  // Grid cascades in from the top-left on each level.
  const intro = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(intro, { toValue: 1, duration: 900, easing: EASE, useNativeDriver: Platform.OS !== 'web' }).start();
  }, []);
  const wave = useRef(new Animated.Value(0)).current; // the solved board ripples before the card comes up
  const [toast, setToast] = useState<string | null>(null);
  // Dash levels race a clock; running out costs only the bonus.
  const [left, setLeft] = useState(puzzle.par);
  useEffect(() => {
    if (kind !== 'dash' || won) return;
    const id = setInterval(() => setLeft(Math.max(0, Math.ceil(puzzle.par - (Date.now() - startedAt.current) / 1000))), 500);
    return () => clearInterval(id);
  });
  const [stuck, setStuck] = useState(false);
  const [won, setWon] = useState(false);
  const combo = useRef(0), lastWord = useRef(0), comboCoins = useRef(0), startedAt = useRef(Date.now());
  const [stars, setStars] = useState(1);
  const [comboShow, setComboShow] = useState(0);
  const comboAnim = useRef(new Animated.Value(0)).current;
  const comboTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Stats are buffered and written once, so typing doesn't hammer storage.
  const pending = useRef({ typed: 0, correct: 0, seconds: 0 });
  useEffect(() => {
    const id = setInterval(() => { if (!won) pending.current.seconds++; }, 1000);
    return () => { clearInterval(id); flushStats(); };
  }, [won]);
  const flushStats = () => {
    const p = pending.current;
    if (!p.typed && !p.seconds) return;
    updateGame((s) => ({ typed: s.typed + p.typed, correct: s.correct + p.correct, playSeconds: s.playSeconds + p.seconds }));
    pending.current = { typed: 0, correct: 0, seconds: 0 };
  };

  const k = (r: number, c: number) => `${r},${c}`;
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(null), 1400); };
  const entryAt = (r: number, c: number, d: Dir) => entries.find((e) => e.dir === d && cellsOf(e).some(([y, x]) => y === r && x === c));
  const current: Entry = entryAt(sel[0], sel[1], dir) ?? entryAt(sel[0], sel[1], dir === 'across' ? 'down' : 'across')!;
  const curCells = cellsOf(current);
  const inCur = (r: number, c: number) => curCells.some(([y, x]) => y === r && x === c);
  const solvedEntry = (e: Entry, f = fill) => cellsOf(e).every(([y, x]) => f[y][x] === solution[y][x]);
  const fullEntry = (e: Entry, f = fill) => cellsOf(e).every(([y, x]) => f[y][x]);

  // The photo behind the grid thaws word by word.
  const solvedN = entries.filter((e) => solvedEntry(e)).length;
  useEffect(() => { setFrost(1 - solvedN / entries.length, solvedN ? 900 : 650); }, [solvedN]);
  useEffect(() => holdFrost(), []);

  const select = (r: number, c: number) => {
    if (!solution[r][c]) return;
    if (r === sel[0] && c === sel[1]) {
      const other = dir === 'across' ? 'down' : 'across';
      if (entryAt(r, c, other)) setDir(other);
      return;
    }
    play('pickup');
    setSel([r, c]);
    if (!entryAt(r, c, dir)) setDir(dir === 'across' ? 'down' : 'across');
  };

  const goEntry = (e: Entry) => {
    const cells = cellsOf(e);
    const empty = cells.find(([y, x]) => !fill[y][x]) ?? cells[0];
    setDir(e.dir); setSel(empty);
  };
  const step = (delta: number) => goEntry(entries[(entries.indexOf(current) + delta + entries.length) % entries.length]);

  const afterChange = (next: string[][], touched: Entry[]) => {
    setFill(next);
    const newly = touched.filter((e) => solvedEntry(e, next) && !solvedEntry(e, fill));
    if (newly.length) {
      const keys = new Set(newly.flatMap((e) => cellsOf(e).map(([y, x]) => k(y, x))));
      setLocked((l) => new Set([...l, ...keys]));
      setFlash(new Map(newly.flatMap((e) => cellsOf(e).map(([y, x], i) => [k(y, x), i] as [string, number]))));
      setSweepId((n) => n + 1);
      setTimeout(() => setFlash(new Map()), 1400);
      recordWords(newly);
      const now = Date.now();
      combo.current = now - lastWord.current < COMBO_MS ? combo.current + newly.length : 0;
      lastWord.current = now;
      comboCoins.current += combo.current * COMBO_BONUS;
      if (combo.current > 0) {
        setComboShow(combo.current + 1);
        comboAnim.setValue(1);
        Animated.timing(comboAnim, { toValue: 0, duration: COMBO_MS, easing: Easing.linear, useNativeDriver: false }).start();
      } else setComboShow(0);
      clearTimeout(comboTimer.current);
      comboTimer.current = setTimeout(() => setComboShow(0), COMBO_MS);
      const gain = earnInk(newly);
      const got = checkAwards();
      say(got.length ? `Award: ${got.map((a) => a.title).join(', ')} +${got.reduce((n, a) => n + a.reward, 0)}` : `+${gain} letter points`);
      if (got.length) setNewAwards((n) => [...n, ...got]);
      play('word');
    }
    if (touched.some((e) => fullEntry(e, next) && !solvedEntry(e, next))) play('wrong');
    if (entries.every((e) => solvedEntry(e, next))) win();
  };

  // A tapped tray tile flies to its square; the letter shows once it lands. The game itself never waits for it.
  const rootRef = useRef<View>(null), gridRef = useRef<View>(null), tileRefs = useRef<Record<number, View | null>>({});
  const inFlight = useRef(new Set<string>());
  const [flights, setFlights] = useState<Flight[]>([]);
  const flyId = useRef(0);
  const typeFrom = (i: number) => {
    const at = type(bank[i]);
    const tile = tileRefs.current[i], root = rootRef.current, grid = gridRef.current;
    if (!at || calm() || !tile || !root || !grid) return;
    const key = k(at[0], at[1]), ch = bank[i], id = ++flyId.current;
    inFlight.current.add(key);
    setTimeout(() => inFlight.current.delete(key), FLY_MS);
    root.measureInWindow((rx, ry) => tile.measureInWindow((tx, ty) => grid.measureInWindow((gx, gy) => {
      setFlights((f) => [...f, { id, ch, x: tx - rx, y: ty - ry, size: bankTile,
        toX: gx - rx + 4 + (at[1] - c0) * (cell + gap), toY: gy - ry + 4 + (at[0] - r0) * (cell + gap), toSize: cell }]);
    })));
  };
  const land = (id: number) => setFlights((f) => f.filter((x) => x.id !== id));

  const type = (letter: string): [number, number] | undefined => {
    if (won) return;
    // Solved squares can't change: type into the next open square of this word instead.
    const i0 = curCells.findIndex(([y, x]) => y === sel[0] && x === sel[1]);
    const target = curCells.slice(i0).find(([y, x]) => !locked.has(k(y, x)));
    if (!target) return;
    const [r, c] = target;
    const next = fill.map((row) => row.slice());
    next[r][c] = letter;
    pending.current.typed++;
    if (letter === solution[r][c]) pending.current.correct++;
    play('place', 1 + 0.07 * curCells.filter(([y, x]) => next[y][x]).length);
    afterChange(next, entries.filter((e) => cellsOf(e).some(([y, x]) => y === r && x === c)));
    advance(r, c, next);
    return [r, c];
  };

  // Next empty square in this word, else the next unsolved word.
  const advance = (r: number, c: number, f = fill) => {
    const i = curCells.findIndex(([y, x]) => y === r && x === c);
    const after = curCells.slice(i + 1).find(([y, x]) => !f[y][x]) ?? curCells.find(([y, x]) => !f[y][x]);
    if (after) return setSel(after);
    const open = curCells.slice(i + 1).find(([y, x]) => !locked.has(k(y, x)) && f[y][x] !== solution[y][x]);
    if (open) return setSel(open);
    const nextE = [...entries.slice(entries.indexOf(current) + 1), ...entries].find((e) => !fullEntry(e, f));
    if (nextE) { const cells = cellsOf(nextE); setDir(nextE.dir); setSel(cells.find(([y, x]) => !f[y][x]) ?? cells[0]); }
  };

  const backspace = () => {
    const [r, c] = sel;
    const next = fill.map((row) => row.slice());
    if (fill[r][c] && !locked.has(k(r, c))) { next[r][c] = ''; setFill(next); return; }
    const i = curCells.findIndex(([y, x]) => y === r && x === c);
    if (i > 0) {
      const [y, x] = curCells[i - 1];
      setSel([y, x]);
      if (!locked.has(k(y, x))) { next[y][x] = ''; setFill(next); }
    }
  };

  const hint = () => {
    if (won) return;
    const useInk = getGame().ink >= INK_HINT;
    if (!useInk && getGame().coins < HINT_COST) { say(`A hint costs ${INK_HINT} letter points or ${HINT_COST} coins`); play('wrong'); return; }
    const target = [sel, ...curCells].find(([y, x]) => fill[y][x] !== solution[y][x] && !locked.has(k(y, x)))
      ?? entries.flatMap(cellsOf).find(([y, x]) => fill[y][x] !== solution[y][x]);
    if (!target) return;
    const [r, c] = target;
    updateGame((s) => (useInk ? { ink: s.ink - INK_HINT } : { coins: s.coins - HINT_COST }));
    hintsUsed.current++;
    const next = fill.map((row) => row.slice());
    next[r][c] = solution[r][c]!;
    setLocked((l) => new Set([...l, k(r, c)]));
    play('place');
    afterChange(next, entries.filter((e) => cellsOf(e).some(([y, x]) => y === r && x === c)));
  };

  const erase = () => {
    if (!erasers || won) return;
    const wrong = entries.flatMap(cellsOf).filter(([y, x]) => fill[y][x] && fill[y][x] !== solution[y][x]);
    if (!wrong.length) { say('No wrong letters'); return; }
    const next = fill.map((row) => row.slice());
    wrong.forEach(([y, x]) => { next[y][x] = ''; });
    setFill(next); setErasers(erasers - 1);
    say(`Removed ${new Set(wrong.map(([y, x]) => k(y, x))).size} wrong letters`);
    play('pickup');
  };

  const shuffleClue = () => {
    const open = entries.filter((e) => e !== current && !solvedEntry(e));
    if (open.length) goEntry(open[Math.floor(Math.random() * open.length)]);
  };

  // Stuck nudge: after 75s with no move, point at the open word's first empty square instead of giving the answer away.
  useEffect(() => {
    setStuck(false);
    if (won) return;
    const id = setTimeout(() => { setStuck(true); say('Stuck? Try another clue, or tap Hint'); }, 75000);
    return () => clearTimeout(id);
  }, [fill, sel, won]);

  const hintsUsed = useRef(0);
  const [lines, setLines] = useState<RewardLine[]>([]);
  const win = () => {
    const secs = (Date.now() - startedAt.current) / 1000;
    const st = 1 + (hintsUsed.current ? 0 : 1) + (secs < entries.length * 30 ? 1 : 0);
    setStars(st);
    const firstDaily = !!daily && !getGame().dailyDone.includes(dayKey());
    const parts: RewardLine[] = [
      { label: daily ? 'Daily Challenge' : 'Level complete', amount: LEVEL_REWARD },
      { label: 'Daily reward', amount: firstDaily ? DAILY_REWARD : 0 },
      { label: 'No hints used', amount: hintsUsed.current ? 0 : NO_HINT_BONUS },
      { label: 'Combo bonus', amount: comboCoins.current },
      { label: 'Beat the clock', amount: kind === 'dash' && secs <= puzzle.par ? DASH_BONUS : 0 },
      { label: '3-star bonus', amount: st === 3 ? 20 : 0 },
    ].filter((l) => l.amount > 0);
    const reward = parts.reduce((n, l) => n + l.amount, 0);
    // The theme bonus was paid when it was guessed; list it so the card shows everything this level earned.
    setLines(guessRef.current === 'right' ? [...parts, secret ? { label: 'Secret word called', amount: SECRET_BONUS } : { label: 'Topic guessed', amount: THEME_BONUS }] : parts);
    setWon(true);
    if (!calm()) Animated.timing(wave, { toValue: 1, duration: 1000, delay: 260, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' }).start();
    play('win');
    flushStats();
    updateGame((s) => ({
      coins: s.coins + reward,
      solved: s.solved + 1,
      level: daily ? s.level : Math.max(s.level, level + 1),
      stars: daily ? s.stars : { ...s.stars, [level]: Math.max(s.stars[level] ?? 0, st) },
      dailyDone: daily && !s.dailyDone.includes(dayKey()) ? [...s.dailyDone, dayKey()] : s.dailyDone,
      days: s.days.includes(dayKey()) ? s.days : [...s.days, dayKey()],
      noHint: s.noHint + (hintsUsed.current ? 0 : 1),
    }));
    trackStreak();
    const got = checkAwards();
    if (got.length) setNewAwards((n) => [...n, ...got]);
  };

  /** The rating sheet comes after the celebration, never on top of it. */
  const leaveWin = (go: () => void) => {
    // Not over a level with a running clock.
    if (go !== onNext || daily || kindOf(level + 1) !== 'dash') void goodMoment(1100);
    go();
  };

  // Hardware keyboards (web, tablets with keyboards) type straight into the grid.
  const keys = useRef({ type, backspace });
  keys.current = { type, backspace };
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (e: KeyboardEvent) => {
      if (/^[a-z]$/i.test(e.key)) keys.current.type(e.key.toUpperCase());
      else if (e.key === 'Backspace') keys.current.backspace();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const decoys = level <= 20 ? 2 : level <= 100 ? 3 : 4;
  const bank = useMemo(() => {
    const need = curCells.filter(([y, x]) => !locked.has(k(y, x))).map(([y, x]) => solution[y][x]!);
    let seed = level * 31 + current.num * 7 + (current.dir === 'down' ? 3 : 0);
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pool = 'EEAAIIOOUTNRSLDCMPBGHKWY';
    const extra = Array.from({ length: need.length ? decoys : 0 }, () => pool[Math.floor(rnd() * pool.length)]);
    const all = [...need, ...extra];
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    return all;
    // Recompute only when the word or its solved squares change.
  }, [current, locked.size]);
  // A bank tile counts as used while a matching letter sits in one of this word's open squares.
  const used = useMemo(() => {
    const typed = curCells.filter(([y, x]) => !locked.has(k(y, x)) && fill[y][x]).map(([y, x]) => fill[y][x]);
    return bank.map((l) => { const i = typed.indexOf(l); if (i < 0) return false; typed.splice(i, 1); return true; });
  }, [bank, fill]);
  const [bankOrder, setBankOrder] = useState(0);
  const shown = useMemo(() => {
    const idx = bank.map((_, i) => i);
    if (bankOrder) for (let i = idx.length - 1; i > 0; i--) { const j = (i * 7 + bankOrder * 3) % (i + 1); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return idx;
  }, [bank, bankOrder]);

  // Fit the grid to both the screen width and the space left between header and panel.
  const [areaH, setAreaH] = useState(0);
  // Crop empty rows/columns so the used part of the grid gets the whole play area.
  const used2 = solution.flatMap((row, r) => row.map((v, c) => (v ? [r, c] : null)).filter(Boolean)) as number[][];
  const r0 = Math.min(...used2.map((u) => u[0])), r1 = Math.max(...used2.map((u) => u[0]));
  const c0 = Math.min(...used2.map((u) => u[1])), c1 = Math.max(...used2.map((u) => u[1]));
  const rowsN = r1 - r0 + 1, colsN = c1 - c0 + 1;
  const gap = sc(3);
  const maxW = Math.min(width - 16, sc(520)), maxH = areaH ? areaH - 6 : 440;
  const cell = Math.floor(Math.min((maxW - 8 - gap * (colsN - 1)) / colsN, (maxH - 8 - gap * (rowsN - 1)) / rowsN, sc(84)));
  const gridW = cell * colsN + gap * (colsN - 1) + 8;
  const nudge = (r: number, c: number) => { const f = curCells.find(([y, x]) => !fill[y][x]); return !!f && f[0] === r && f[1] === c; };
  const numbers = new Map(entries.map((e) => [k(e.row, e.col), e.num]));
  const keyW = Math.min(sc(40), (Math.min(width, sc(520)) - 16 - 9 * sc(5)) / 10);
  const avail = Math.min(width, sc(520)) - sc(44);
  // Up to eight tiles share one row; more than that split into two even rows.
  const perRow = bank.length > 8 ? Math.ceil(bank.length / 2) : Math.max(bank.length, 1);
  const bankTile = Math.min(sc(bank.length > 8 ? 46 : 54), Math.floor((avail - (perRow - 1) * sc(6)) / perRow));

  const place = placeOf(level);
  const canGuess = guess !== 'right' && guess !== 'wrong' && !won;
  const pic = kind === 'picture' ? PICS[current.answer] : null;
  const ringed = new Set(secret?.cells.map(([y, x]) => k(y, x)));

  return (
    <View ref={rootRef} collapsable={false} style={{ flex: 1 }}>
      <View style={s.header}>
        <View style={s.side}><BackButton onPress={onBack} /></View>
        <View style={s.headMid}>
          <Text style={[s.level, { color: t.headerText }]} numberOfLines={1} adjustsFontSizeToFit>{daily ? 'Daily puzzle' : `Level ${level}`}</Text>
          <Text style={[s.diff, { color: t.headerText }]} numberOfLines={1}>{game.theme === 'journey' ? place.name : difficulty(level).label}, {solvedN} of {entries.length}</Text>
        </View>
        <View style={[s.side, { alignItems: 'flex-end' }]}><Stat art="coin" value={fmt(game.coins)} label={`${game.coins} coins`} /></View>
      </View>

      <View style={s.subRow}>
        {kind === 'theme' && canGuess ? (
          <Pressable onPress={() => setGuess(guess === 'open' ? 'idle' : 'open')} style={[s.chip, s.chipHot]} accessibilityRole="button">
            <Icon name="help-circle" size={17} color="#10302D" />
            <Text style={[s.chipText, { color: '#10302D' }]}>What's the topic? +{THEME_BONUS}</Text>
          </Pressable>
        ) : kind === 'theme' ? (
          <View style={s.chip}><Icon name="tag" size={15} color="#fff" /><Text style={s.chipText}>{THEME_NAMES[puzzle.theme!]}</Text></View>
        ) : secret ? (
          <Pressable onPress={() => canGuess && setGuess(guess === 'open' ? 'idle' : 'open')} style={s.slots} accessibilityRole="button" accessibilityLabel="Guess the secret word">
            {secret.cells.map(([y, x], i) => {
              const ch = guess === 'right' || won || locked.has(k(y, x)) ? secret.word[i] : '';
              return <View key={i} style={[s.slot, !!ch && s.slotOn]}><Text style={s.slotText}>{ch}</Text></View>;
            })}
            {canGuess && <View style={s.slotGo}><Text style={s.slotGoText}>+{SECRET_BONUS}</Text></View>}
          </Pressable>
        ) : kind === 'dash' ? (
          <View style={[s.chip, left > 0 && left <= 15 && { backgroundColor: '#E0371F' }]} accessibilityLabel={`${left} seconds left`}>
            <Icon name="timer-outline" size={17} color="#fff" />
            <Text style={[s.chipText, s.clock]}>{left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Take your time'}</Text>
            {left > 0 && <View style={s.clockTrack}><View style={[s.clockFill, { width: `${(left / puzzle.par) * 100}%` }]} /></View>}
          </View>
        ) : (
          <View style={s.chip}><Icon name={kind === 'grand' ? 'crown' : kind === 'picture' ? 'image' : 'grid'} size={15} color="#fff" /><Text style={s.chipText}>{KIND_NAMES[kind]}</Text></View>
        )}
        <Pressable onPress={() => updateGame({ input: game.input === 'keyboard' ? 'letters' : 'keyboard' })} hitSlop={8}
          style={s.chip} accessibilityRole="button" accessibilityLabel={game.input === 'keyboard' ? 'Use letter tiles' : 'Use full keyboard'}>
          <Icon name={game.input === 'keyboard' ? 'view-grid' : 'keyboard'} size={17} color="#fff" />
        </Pressable>
      </View>
      {guess === 'open' && (
        <FadeIn y={-8} duration={220} style={s.guessRow}>
          {secret ? secret.options.map((w) => (
            <Pressable key={w} onPress={() => pickSecret(w)} style={s.guessBtn} accessibilityRole="button"><Text style={s.guessText}>{w}</Text></Pressable>
          )) : puzzle.themeOptions.map((o) => (
            <Pressable key={o} onPress={() => pickTheme(o)} style={s.guessBtn} accessibilityRole="button"><Text style={s.guessText}>{THEME_NAMES[o]}</Text></Pressable>
          ))}
        </FadeIn>
      )}

      <View style={{ flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center' }} onLayout={(e) => setAreaH(e.nativeEvent.layout.height)}>
        {comboShow > 1 && !won && (
          <FadeIn y={-8} duration={250} style={s.comboPill}>
            <Art name="fire" size={18} />
            <Text style={s.comboText}>{comboShow} in a row, +{(comboShow - 1) * COMBO_BONUS}</Text>
            <View style={s.comboTrack}><Animated.View style={[s.comboFill, { width: comboAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></View>
          </FadeIn>
        )}
        <View ref={gridRef} collapsable={false} style={{ width: gridW, padding: 4, gap }}>
          {solution.map((row, r) => (r < r0 || r > r1 ? null : (
            <View key={r} style={{ flexDirection: 'row', gap }}>
              {row.map((sol, c) => {
                if (c < c0 || c > c1) return null;
                if (!sol) return <View key={c} style={{ width: cell, height: cell }} />;
                const isSel = sel[0] === r && sel[1] === c;
                const letter = fill[r][c], key = k(r, c), done = locked.has(key);
                const bad = letter && letter !== sol && entries.some((e) => inEntry(e, r, c) && fullEntry(e));
                const bg = isSel && !won ? t.selected : inCur(r, c) && !won ? t.word : done ? t.solved ?? t.cell : t.cell;
                const d = ((r + c) / (2 * size - 2)) * 0.6;
                return (
                  <Animated.View key={c} style={{
                    opacity: intro.interpolate({ inputRange: [d, d + 0.4], outputRange: [0, 1], extrapolate: 'clamp' }),
                    transform: [
                      { scale: intro.interpolate({ inputRange: [d, d + 0.4], outputRange: [0.4, 1], extrapolate: 'clamp' }) },
                      { translateY: wave.interpolate({ inputRange: [d, d + 0.18, d + 0.38], outputRange: [0, -cell * 0.28, 0], extrapolate: 'clamp' }) },
                    ],
                  }}>
                    <Pressable testID={`cell-${r}-${c}`} onPress={() => select(r, c)} accessibilityRole="button"
                      accessibilityLabel={`Row ${r - r0 + 1}, column ${c - c0 + 1}, ${letter || 'empty'}`}
                      style={[s.cell, { width: cell, height: cell, borderRadius: cell * 0.18, borderBottomWidth: Math.max(2, cell * 0.07), backgroundColor: bg },
                        stuck && nudge(r, c) && { borderWidth: 3, borderColor: t.wrong }]}>
                      {inCur(r, c) && !won && !flash.has(key) && <Glint key={`${current.dir}${current.num}`} index={curCells.findIndex(([y, x]) => y === r && x === c)} />}
                      {isSel && !won && <Ring size={cell} color={t.selected} />}
                      {flash.has(key) && <Sweep key={sweepId} index={flash.get(key)!} color={t.selected} />}
                      {ringed.has(key) && <View style={{ position: 'absolute', width: cell * 0.84, height: cell * 0.84, borderRadius: cell, borderWidth: 2, borderColor: '#FF5A3C', opacity: 0.75 }} />}
                      {numbers.has(key) && <Text style={[s.num, { color: t.number, fontSize: cell * 0.23, lineHeight: cell * 0.3 }]}>{numbers.get(key)}</Text>}
                      {letter ? <Letter key={letter} wait={inFlight.current.has(key)} bad={!!bad} ch={letter} size={cell} color={bad ? t.wrong : t.cellText} pulse={flash.has(key) ? flash.get(key)! : -1} sweepId={sweepId} /> : null}
                    </Pressable>
                  </Animated.View>
                );
              })}
            </View>
          )))}
        </View>
      </View>

      <View style={s.panel}>
        <View style={s.clueRow}>
          <Pressable onPress={() => step(-1)} hitSlop={10} style={s.arrow} accessibilityRole="button" accessibilityLabel="Previous clue"><Icon name="chevron-left" size={26} color="#28474A" /></Pressable>
          <FadeIn key={`${current.dir}${current.num}`} y={6} duration={260} style={s.clueMid}>
            {pic ? <Image source={pic} style={s.pic} resizeMode="contain" accessibilityLabel="Picture clue" />
              : <Text style={s.clue} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>{current.clue}</Text>}
            <Text style={s.dirText}>{current.num} {current.dir === 'across' ? 'across' : 'down'}, {current.answer.length} letters</Text>
          </FadeIn>
          <Pressable onPress={() => step(1)} hitSlop={10} style={s.arrow} accessibilityRole="button" accessibilityLabel="Next clue"><Icon name="chevron-right" size={26} color="#28474A" /></Pressable>
        </View>

        {game.input === 'keyboard' ? (
          <FadeIn y={10} duration={300} style={{ gap: sc(6), alignItems: 'center' }}>
            {ROWS.map((row, i) => (
              <View key={row} style={{ flexDirection: 'row', gap: sc(5) }}>
                {[...row].map((l) => (
                  <Pressable key={l} onPress={() => type(l)} style={({ pressed }) => [s.key, { width: keyW }, pressed && s.keyDown]}>
                    <Text style={s.keyText}>{l}</Text>
                  </Pressable>
                ))}
                {i === 2 && (
                  <Pressable onPress={backspace} accessibilityLabel="Delete" style={({ pressed }) => [s.key, s.back, { width: keyW * 1.5 }, pressed && { opacity: 0.8 }]}>
                    <Icon name="backspace" size={20} color="#fff" />
                  </Pressable>
                )}
              </View>
            ))}
          </FadeIn>
        ) : (
          <View key={`${current.dir}${current.num}`} style={[s.bank, { minHeight: bankTile, alignSelf: 'center', maxWidth: bank.length ? perRow * (bankTile + sc(6)) + sc(18) : undefined }]}>
            {shown.map((i, n) => (
              <FadeIn key={i} delay={n * 30} y={10} duration={320}>
                <Squish to={0.86} ref={(v: any) => { tileRefs.current[i] = v; }} testID={`bank-${n}`} onPress={() => !used[i] && typeFrom(i)} disabled={used[i]} accessibilityRole="button" accessibilityLabel={`Letter ${bank[i]}`}
                  style={[s.bankTile, { width: bankTile, height: bankTile, borderRadius: bankTile * 0.24 }, used[i] && s.bankUsed]}>
                  <Text style={[s.bankText, { fontSize: bankTile * 0.54, lineHeight: bankTile * 0.74 }, used[i] && { opacity: 0 }]}>{bank[i]}</Text>
                </Squish>
              </FadeIn>
            ))}
            {!bank.length && <Text style={s.solvedNote}>Solved. Pick another word</Text>}
          </View>
        )}

        <View style={s.powers}>
          {game.input !== 'keyboard' && <Power icon="shuffle-variant" onPress={() => setBankOrder((n) => n + 1)} label="Mix" />}
          <Power icon="eraser" cost={`${erasers}`} onPress={erase} label="Fix" disabled={!erasers} />
          <Power hot icon="lightbulb-on" cost={game.ink >= INK_HINT ? `${INK_HINT} pts` : `${HINT_COST}`} coin={game.ink < INK_HINT} onPress={hint} label="Hint" />
          <Power icon="skip-next" onPress={shuffleClue} label="Skip" />
          {game.input !== 'keyboard' && <Power icon="backspace" onPress={backspace} label="Delete" />}
        </View>
      </View>

      {flights.map((f) => <Fly key={f.id} f={f} onLand={() => land(f.id)} />)}
      {won && (
        <WinCard level={level} daily={daily} stars={stars} lines={lines} awards={newAwards}
          onNext={() => leaveWin(onNext)} onReplay={onReplay} onHome={() => leaveWin(onBack)} onMap={() => leaveWin(onMap)} />
      )}
      <Toast text={toast} />
    </View>
  );
}

const FLY_MS = 250;
type Flight = { id: number; ch: string; x: number; y: number; size: number; toX: number; toY: number; toSize: number };

/** A tray tile on its way to a square: a short arc, shrinking to fit. */
function Fly({ f, onLand }: { f: Flight; onLand: () => void }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(a, { toValue: 1, duration: FLY_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start(onLand); }, []);
  const half = (f.toSize - f.size) / 2, dx = f.toX - f.x + half, dy = f.toY - f.y + half;
  return (
    <Animated.View pointerEvents="none" style={[s.bankTile, { position: 'absolute', zIndex: 20, left: f.x, top: f.y, width: f.size, height: f.size, borderRadius: f.size * 0.24,
      opacity: a.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
      transform: [
        { translateX: a.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, dx * 0.5 + (dx > 0 ? -14 : 14), dx] }) },
        { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) },
        { scale: a.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1.15, f.toSize / f.size] }) },
      ] }]}>
      <Text style={[s.bankText, { fontSize: f.size * 0.54, lineHeight: f.size * 0.74 }]}>{f.ch}</Text>
    </Animated.View>
  );
}

/** A quick light that runs along a word when it is picked. */
function Glint({ index }: { index: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (calm()) return;
    const nd = Platform.OS !== 'web';
    Animated.sequence([Animated.delay(index * 35), Animated.timing(a, { toValue: 1, duration: 110, useNativeDriver: nd }), Animated.timing(a, { toValue: 0, duration: 340, useNativeDriver: nd })]).start();
  }, []);
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 5, backgroundColor: '#fff', opacity: a }]} />;
}

/** The chosen square's ring, springing out as the cursor arrives. */
function Ring({ size, color }: { size: number; color: string }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (!calm()) Animated.timing(a, { toValue: 1, duration: 420, easing: EASE, useNativeDriver: Platform.OS !== 'web' }).start(); }, []);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, borderRadius: size * 0.2, borderWidth: 3, borderColor: color,
    opacity: a.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.9, 0] }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.35] }) }] }} />;
}

/** Letters ease in when typed, and lift gently as the solve sweep passes over them. */
function Letter({ ch, size, color, pulse, sweepId, bad, wait }: { wait?: boolean; ch: string; size: number; color: string; pulse: number; sweepId: number; bad?: boolean }) {
  const a = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const nd = Platform.OS !== 'web';
  const pop = useRef(new Animated.Value(0.6)).current;
  const shake = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const delay = wait ? FLY_MS - 40 : 0;
    Animated.timing(a, { toValue: 1, duration: wait ? 40 : 120, delay, easing: EASE, useNativeDriver: nd }).start();
    Animated.spring(pop, { toValue: 1, delay, tension: 260, friction: 9, useNativeDriver: nd }).start();
  }, []);
  useEffect(() => {
    if (!bad) return;
    Animated.sequence([-4, 4, -3, 3, 0].map((v) => Animated.timing(shake, { toValue: v, duration: 50, useNativeDriver: nd }))).start();
  }, [bad]);
  useEffect(() => {
    if (pulse < 0) return;
    Animated.sequence([
      Animated.delay(pulse * 70),
      Animated.timing(lift, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: nd }),
      Animated.timing(lift, { toValue: 0, duration: 380, easing: Easing.inOut(Easing.quad), useNativeDriver: nd }),
    ]).start();
  }, [sweepId]);
  return (
    <Animated.Text style={[s.letter, { fontSize: size * 0.56, lineHeight: size * 0.8, color, opacity: a,
      transform: [
        { scale: Animated.add(pop, lift.interpolate({ inputRange: [0, 1], outputRange: [0, 0.12] })) },
        { translateX: shake },
        { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) },
      ] }]}>{ch}</Animated.Text>
  );
}

/** A wash of the theme's highlight that travels along a newly solved word. */
function Sweep({ index, color }: { index: number; color: string }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const nd = Platform.OS !== 'web';
    Animated.sequence([
      Animated.delay(index * 70),
      Animated.timing(a, { toValue: 1, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: nd }),
      Animated.timing(a, { toValue: 0, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: nd }),
    ]).start();
  }, []);
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 5, backgroundColor: color, opacity: a }]} />;
}

const inEntry = (e: Entry, r: number, c: number) => cellsOf(e).some(([y, x]) => y === r && x === c);

function Power({ icon, cost, coin, onPress, label, disabled, hot }: {
  icon: any; cost?: string; coin?: boolean; onPress: () => void; label: string; disabled?: boolean; hot?: boolean;
}) {
  return (
    <Squish to={0.88} onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
      style={[s.powerBox, disabled && { opacity: 0.4 }]}>
      <View style={[s.power, hot && s.powerHot]}>
        <Icon name={icon} size={hot ? 26 : 22} color={hot ? '#fff' : '#28474A'} />
        {!!cost && (
          <View style={s.powerCost}>
            {coin && <Art name="coin" size={12} />}
            <Text style={s.powerCostText}>{cost}</Text>
          </View>
        )}
      </View>
      <Text style={s.powerLabel}>{label}</Text>
    </Squish>
  );
}

const s = S.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 6, paddingBottom: 8 },
  side: { width: 100 },
  headMid: { flex: 1, alignItems: 'center' },
  level: { fontFamily: F.black, fontSize: 22, lineHeight: 27, textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 },
  diff: { fontFamily: F.bold, fontSize: 13, textShadowColor: 'rgba(0,0,0,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 5 },
  subRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 6, minHeight: 42 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, minWidth: 34, justifyContent: 'center', borderRadius: 17, paddingHorizontal: 12, backgroundColor: 'rgba(5,40,37,0.62)' },
  chipHot: { backgroundColor: '#FFC93C' },
  chipText: { fontFamily: F.heavy, fontSize: 14, color: '#fff' },
  clock: { fontVariant: ['tabular-nums'] },
  clockTrack: { width: 64, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'hidden' },
  clockFill: { height: 6, borderRadius: 3, backgroundColor: '#FFC93C' },
  slots: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 38, borderRadius: 14, paddingHorizontal: 5, backgroundColor: 'rgba(5,40,37,0.62)' },
  slot: { width: 26, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FF8A72' },
  slotOn: { backgroundColor: '#fff', borderColor: '#fff' },
  slotText: { fontFamily: F.black, fontSize: 16, lineHeight: 21, color: '#10302D' },
  slotGo: { height: 28, borderRadius: 9, paddingHorizontal: 8, marginLeft: 3, justifyContent: 'center', backgroundColor: '#FFC93C' },
  slotGoText: { fontFamily: F.black, fontSize: 13, color: '#10302D' },
  guessRow: { position: 'absolute', top: 106, left: 0, right: 0, zIndex: 10, flexDirection: 'row', gap: 8, justifyContent: 'center', paddingHorizontal: 12 },
  guessBtn: { backgroundColor: '#fff', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 4, borderBottomColor: '#B9D5CE' },
  guessText: { fontFamily: F.black, fontSize: 15, color: '#10302D' },
  comboPill: { position: 'absolute', zIndex: 5, ...(K > 1 ? { top: -40, right: 64 } : { top: 0, alignSelf: 'center' }), flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#D9381E', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5 },
  comboText: { fontFamily: F.heavy, color: '#fff', fontSize: 14 },
  comboTrack: { width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.25)', overflow: 'hidden' },
  comboFill: { height: 5, backgroundColor: '#FFC93C' },
  cell: { alignItems: 'center', justifyContent: 'center', borderBottomColor: 'rgba(6,48,43,0.22)',
    shadowColor: '#06302B', shadowOpacity: 0.22, shadowRadius: 4, shadowOffset: { width: 0, height: 2 } },
  num: { position: 'absolute', top: 1, left: 4, fontFamily: F.heavy },
  letter: { fontFamily: F.black },
  panel: { backgroundColor: '#fff', borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingTop: 12, paddingBottom: 8, paddingHorizontal: 10, gap: 12,
    shadowColor: '#06302B', shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: -4 }, elevation: 12 },
  clueRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', width: '100%', maxWidth: 560, minHeight: 66 },
  clueMid: { flex: 1, alignItems: 'center', gap: 2 },
  arrow: { width: 40, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E6F5F1' },
  clue: { fontFamily: F.black, fontSize: 19, lineHeight: 24, color: '#10302D', textAlign: 'center', paddingHorizontal: 8 },
  dirText: { fontFamily: F.bold, fontSize: 13, color: '#587370' },
  pic: { width: 78, height: 78, marginTop: -4 },
  bank: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 6, paddingHorizontal: 8 },
  bankTile: { backgroundColor: '#FFC93C', alignItems: 'center', justifyContent: 'center', borderBottomWidth: 5, borderBottomColor: '#D99400' },
  bankUsed: { backgroundColor: '#E6F0ED', borderBottomColor: '#E6F0ED' },
  bankText: { fontFamily: F.black, color: '#3D2600' },
  solvedNote: { fontFamily: F.bold, fontSize: 15, color: '#587370' },
  key: { height: 46, borderRadius: 10, backgroundColor: '#FFC93C', alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: '#D99400' },
  keyDown: { transform: [{ translateY: 2 }], borderBottomWidth: 1 },
  keyText: { fontFamily: F.black, fontSize: 20, color: '#3D2600' },
  back: { backgroundColor: '#28474A', borderBottomColor: '#10302D' },
  powers: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end', alignSelf: 'center', width: '100%', maxWidth: 460 },
  powerBox: { alignItems: 'center', minWidth: 56 },
  power: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E6F5F1' },
  powerHot: { width: 62, height: 54, borderRadius: 20, backgroundColor: '#FF5A3C', borderBottomWidth: 4, borderBottomColor: '#C93A20' },
  powerLabel: { fontFamily: F.bold, fontSize: 12.5, color: '#4F6B68', marginTop: 3 },
  powerCost: { position: 'absolute', top: -8, right: -10, flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: '#10302D', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 1 },
  powerCostText: { fontFamily: F.heavy, fontSize: 11.5, color: '#fff' },
});
