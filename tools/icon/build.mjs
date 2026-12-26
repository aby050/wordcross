// Draws the WordCross logo (a letter tile that is also a postcard) and writes every icon size.
// Run: node tools/icon/build.mjs   (needs Google Chrome)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const tmp = mkdtempSync(join(tmpdir(), 'wc-icon-'));
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const W = 'M262 356 L380 690 L512 452 L644 690 L762 356';
const defs = `<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#21C9AE"/><stop offset="1" stop-color="#06705F"/></linearGradient>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF4F33"/><stop offset=".75" stop-color="#FFB64D"/></linearGradient>
  <clipPath id="pic"><rect x="172" y="152" width="680" height="680" rx="128"/></clipPath>
  <filter id="drop" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="34" stdDeviation="30" flood-color="#033A33" flood-opacity=".5"/></filter>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="14" stdDeviation="9" flood-color="#043B35" flood-opacity=".38"/></filter>
</defs>`;
const tile = `<g transform="rotate(-8 512 512)">
  <g filter="url(#drop)"><rect x="112" y="166" width="800" height="800" rx="188" fill="#A5CEC4"/><rect x="112" y="92" width="800" height="800" rx="188" fill="#fff"/></g>
  <g clip-path="url(#pic)">
    <rect x="172" y="152" width="680" height="680" fill="url(#sky)"/>
    <circle cx="512" cy="378" r="142" fill="#FFF0B0"/>
    <path d="M120 660 L300 520 L406 620 L512 470 L640 620 L740 540 L900 680 V900 H120Z" fill="#0E9B86"/>
    <path d="M120 762 Q330 668 540 752 T900 716 V900 H120Z" fill="#075A4E"/>
  </g>
  <path d="${W}" filter="url(#soft)" fill="none" stroke="#fff" stroke-width="124" stroke-linejoin="round" stroke-linecap="round"/>
</g>`;
const at = (k, body) => `<g transform="translate(512 512) scale(${k}) translate(-512 -520)">${body}</g>`;
const art = {
  icon: `<rect width="1024" height="1024" fill="url(#bg)"/>${at(0.94, tile)}`,
  mark: at(0.94, tile),
  adaptive: at(0.62, tile), // Android crops to the middle two thirds
  mono: at(0.78, `<path d="${W}" fill="none" stroke="#fff" stroke-width="124" stroke-linejoin="round" stroke-linecap="round"/>`),
};
const out = [
  ['icon', 1024, 'assets/icon.png'], ['adaptive', 1024, 'assets/adaptive-icon.png'], ['mono', 1024, 'assets/adaptive-mono.png'],
  ['mark', 1024, 'assets/splash-icon.png'], ['icon', 64, 'assets/favicon.png'], ['icon', 512, 'store/play/icon-512.png'],
];
for (const [name, px, file] of out) {
  const html = join(tmp, `${name}.html`);
  writeFileSync(html, `<style>*{margin:0}</style><svg style="display:block" width="${px}" height="${px}" viewBox="0 0 1024 1024">${defs}${art[name]}</svg>`);
  execFileSync(chrome, ['--headless=new', `--user-data-dir=${tmp}/p`, '--hide-scrollbars', '--default-background-color=00000000', `--window-size=${px},${px}`,
    `--screenshot=${join(root, file)}`, `file://${html}`], { stdio: 'ignore' });
}
