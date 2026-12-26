// Uploads an AAB to a Play track with release notes, in 8 MB resumable chunks
// (a single-shot POST of a large bundle drops on this connection).
//   node store/play-upload.mjs <aab> production store/whats-new/<version>.json
// With --listing it also replaces the text and pictures from LISTING.md, android/, ipad/ and play/.
// Notes go to every language the listing has; English where the file has no such language.
import { createSign } from 'crypto';
import { readFileSync, readdirSync, statSync } from 'fs';
import { homedir } from 'os';

const LISTING = process.argv.includes('--listing');
const [aab, track = 'production', notesFile] = process.argv.slice(2).filter((a) => a !== '--listing');
const news = JSON.parse(readFileSync(notesFile, 'utf8'));
const PKG = 'com.abhay.wordcross';
const API = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PKG}`;
const UP = `https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${PKG}`;
const key = JSON.parse(readFileSync(`${homedir()}/.byre-secrets/play-publisher.json`, 'utf8'));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const body = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: key.token_uri, iat: now, exp: now + 3600 })}`;
const sig = createSign('RSA-SHA256').update(body).sign(key.private_key, 'base64url');
const tok = (await (await fetch(key.token_uri, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${body}.${sig}` })).json()).access_token;
const auth = { authorization: `Bearer ${tok}` };
const json = { ...auth, 'content-type': 'application/json' };
const call = async (method, url, data) => {
  const r = await fetch(url, { method, headers: json, body: data });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} -> ${r.status} ${t.slice(0, 400)}`);
  return t ? JSON.parse(t) : {};
};

const edit = await call('POST', `${API}/edits`, '{}');
const E = `${API}/edits/${edit.id}`;
try {
  const size = statSync(aab).size;
  const start = await fetch(`${UP}/edits/${edit.id}/bundles?uploadType=resumable`, {
    method: 'POST',
    headers: { ...auth, 'x-upload-content-type': 'application/octet-stream', 'x-upload-content-length': String(size) },
  });
  if (!start.ok) throw new Error(`resumable start ${start.status} ${await start.text()}`);
  const session = start.headers.get('location');
  const buf = readFileSync(aab);
  const CHUNK = 8 * 1024 * 1024;
  let bundle;
  for (let off = 0; off < size; off += CHUNK) {
    const end = Math.min(off + CHUNK, size);
    const r = await fetch(session, { method: 'PUT', headers: { 'content-range': `bytes ${off}-${end - 1}/${size}` }, body: buf.subarray(off, end) });
    if (r.status === 200 || r.status === 201) bundle = await r.json();
    else if (r.status !== 308) throw new Error(`chunk ${off} -> ${r.status} ${await r.text()}`);
    process.stdout.write(`\ruploaded ${Math.round((end / size) * 100)}%`);
  }
  console.log(`\nbundle versionCode ${bundle.versionCode}`);
  const langs = (await call('GET', `${E}/listings`)).listings.map((l) => l.language);
  const releaseNotes = langs.map((language) => ({ language, text: news[language.slice(0, 2)] || news.en }));
  console.log('notes for', langs.join(' '));
  await call('PUT', `${E}/tracks/${track}`, JSON.stringify({
    track,
    releases: [{ versionCodes: [String(bundle.versionCode)], status: 'completed', releaseNotes }],
  }));
  if (LISTING) {
    const here = import.meta.dirname, md = readFileSync(`${here}/LISTING.md`, 'utf8');
    const part = (h) => md.split(`\n## ${h}`)[1].replace(/^.*\n+/, '').split('\n## ')[0].trim();
    const dir = (d) => readdirSync(`${here}/${d}`).filter((f) => f.endsWith('.png')).sort().map((f) => `${here}/${d}/${f}`);
    const old = await call('GET', `${E}/listings/en-US`);
    await call('PUT', `${E}/listings/en-US`, JSON.stringify({ ...old, shortDescription: part('Short description'), fullDescription: part('Full description') }));
    for (const [type, files] of [['phoneScreenshots', dir('android')], ['sevenInchScreenshots', dir('ipad')], ['tenInchScreenshots', dir('ipad')], ['featureGraphic', [`${here}/play/feature-graphic.png`]], ['icon', [`${here}/play/icon-512.png`]]]) {
      await call('DELETE', `${E}/listings/en-US/${type}`);
      for (const f of files) {
        const r = await fetch(`${UP}/edits/${edit.id}/listings/en-US/${type}?uploadType=media`, { method: 'POST', headers: { ...auth, 'content-type': 'image/png' }, body: readFileSync(f) });
        if (!r.ok) throw new Error(`${type} ${f} -> ${r.status} ${(await r.text()).slice(0, 300)}`);
      }
      console.log(type, files.length);
    }
  }
  const done = await call('POST', `${E}:commit?changesNotSentForReview=${process.env.NOT_SENT === '1'}`);
  console.log(`committed edit ${done.id} to ${track}`);
} catch (e) {
  await fetch(E, { method: 'DELETE', headers: json });
  console.error(`FAILED (edit discarded): ${e.message}`);
  process.exit(1);
}
