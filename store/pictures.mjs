// Store pictures from real captures.  node store/pictures.mjs <rawDir>   (needs Google Chrome and playwright-core)
// rawDir/<iphone|android|ipad>/<screen>.png -> store/{iphone,android,ipad}/NN-name.png + store/play/feature-graphic.png
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const RAW = process.argv[2], ROOT = join(import.meta.dirname, '..');
const { chromium } = createRequire(join(RAW, '../pw/x.js'))('playwright-core');
const uri = (p, t) => `data:${t};base64,${readFileSync(p).toString('base64')}`;
const FONT = `@font-face{font-family:Bri;font-weight:800;src:url(${uri(join(ROOT, 'node_modules/@expo-google-fonts/bricolage-grotesque/800ExtraBold/BricolageGrotesque_800ExtraBold.ttf'), 'font/ttf')})}
@font-face{font-family:Bri;font-weight:600;src:url(${uri(join(ROOT, 'node_modules/@expo-google-fonts/bricolage-grotesque/600SemiBold/BricolageGrotesque_600SemiBold.ttf'), 'font/ttf')})}`;
const photo = (n) => uri(join(ROOT, `assets/places/${n}.webp`), 'image/webp');
const DEV = { iphone: [1320, 2868, 440, 58], android: [1080, 2160, 412, 40], ipad: [2064, 2752, 1032, 26] };
const INK = '#10302D', TEAL = '#0B7F6F', SUN = '#FFC93C', CORAL = '#E8452A', MINT = '#D2F3EA';
// [file, capture, headline, line under it, ground, text colour, tilt]
const PICS = [
  ['01-journey', 'home', 'Crosswords that<br>travel the world', '45 real places to discover', TEAL, '#fff', 0],
  ['02-clear', 'play', 'Every word<br>clears the view', 'Solve the grid, reveal the photo', SUN, INK, 0],
  ['03-postcard', 'win', 'Finish a place,<br>earn its postcard', 'Ten levels, one stamp, one chest', CORAL, '#fff', -3],
  ['04-pictures', 'picture', 'Clues you<br>can see', 'Six kinds of level to play', MINT, INK, 0],
  ['05-map', 'journey', 'Collect<br>every stop', 'Santorini, Lisbon, Kyoto and more', TEAL, '#fff', 3],
  ['06-secret', 'secret', 'Find the<br>secret word', 'Hidden in the ringed squares', SUN, INK, 0],
  ['07-themes', 'themes', 'Pick the mood', 'Eight themes. Plays offline, no sign-up', MINT, INK, 0],
];
const b = await chromium.launch({ channel: 'chrome' });
const ready = (p) => p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
const phone = (src, w, vw, bar, pad, css, status = true) => {
  const s = w / vw, r = (pad ? 24 : 52) * s;
  return `<div style="position:absolute;width:${w}px;${css}"><div style="border-radius:${r + 10 * s}px;padding:${10 * s}px;background:#0a1413;box-shadow:0 ${36 * s}px ${80 * s}px rgba(4,40,36,.38)">
  <div style="position:relative;border-radius:${r}px;overflow:hidden"><img src="${src}" style="width:100%;display:block">
  <div style="visibility:${status ? "visible" : "hidden"};position:absolute;top:0;left:0;right:0;height:${bar * s}px;display:flex;align-items:center;justify-content:space-between;padding:0 ${(pad ? 24 : 32) * s}px;font:600 ${(pad ? 12 : 15.5) * s}px Bri;color:#fff"><span>9:41</span><i style="width:${25 * s}px;height:${12 * s}px;border-radius:${4 * s}px;border:${1.5 * s}px solid #fff;padding:${1.5 * s}px"><u style="display:block;height:100%;background:#fff;border-radius:${1.5 * s}px"></u></i></div></div></div></div>`;
};
await Promise.all(Object.entries(DEV).map(async ([dev, [W, H, vw, bar]]) => {
  const pad = dev === 'ipad', p = await b.newPage({ viewport: { width: W, height: H } });
  mkdirSync(join(ROOT, 'store', dev), { recursive: true });
  const head = pad ? W * 0.083 : W * 0.112, w = W * (pad ? 0.74 : 0.84);
  for (const [file, shot, h, sub, bg, fg, tilt] of PICS) {
    await p.setContent(`<!doctype html><style>${FONT}*{margin:0;box-sizing:border-box}</style><body style="width:${W}px;height:${H}px;overflow:hidden;position:relative;background:${bg}">
    <div style="position:absolute;top:${W * (pad ? 0.055 : 0.085)}px;left:0;right:0;text-align:center;color:${fg}"><div style="font:800 ${head}px/1.02 Bri;letter-spacing:-.03em">${h}</div><div style="font:600 ${head * 0.39}px/1.3 Bri;margin-top:${head * 0.24}px">${sub}</div></div>
    ${phone(uri(join(RAW, dev, `${shot}.png`), 'image/png'), w, vw, bar, pad, `left:${(W - w) / 2}px;top:${W * (pad ? 0.33 : 0.5)}px;transform:rotate(${tilt}deg)`, shot !== 'win')}</body>`);
    await ready(p); await p.screenshot({ path: join(ROOT, 'store', dev, `${file}.png`) });
  }
}));
const p = await b.newPage({ viewport: { width: 1024, height: 500 } });
const T = (l, x, y, c, e, f) => `<div style="position:absolute;left:${x}px;top:${y}px;width:84px;height:84px;border-radius:21px;background:${c};border-bottom:9px solid ${e};box-shadow:0 10px 18px rgba(4,34,32,.35);font:800 52px/76px Bri;text-align:center;color:${f}">${l}</div>`;
const tiles = [...'WORD'].map((l, i) => T(l, 150 + i * 91, 122, l === 'O' ? SUN : '#fff', l === 'O' ? '#D99400' : '#B9D5CE', INK)).join('') + [...'CROSS'].map((l, i) => T(l, 59 + i * 91, 213, '#FF5A3C', '#C93A20', '#fff')).join('');
await p.setContent(`<!doctype html><style>${FONT}*{margin:0}</style><body style="width:1024px;height:500px;overflow:hidden;position:relative;background:url(${photo('santorini')}) center 62%/cover"><div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(4,50,46,.72),rgba(4,50,46,.18) 62%,transparent)"></div>${tiles}<div style="position:absolute;left:60px;top:326px;font:600 31px Bri;color:#fff">Crosswords that travel the world</div></body>`);
await ready(p); await p.screenshot({ path: join(ROOT, 'store/play/feature-graphic.png') });
await b.close();
