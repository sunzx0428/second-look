// Makes the real sample: an avatar signs the pitch, IRIS 5 reads the video back,
// and an avatar signs each question. Uses API credit.
// Run:  SIGN_SPEAK_API_KEY=... npm run sample     (or put the key in .env)
import { writeFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { client } from '../public/api.js';
import { SCRIPT } from '../public/sample.js';
import { RULES, check, onlyInSecond } from '../public/rules.js';

try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch { /* no .env */ }
const key = process.env.SIGN_SPEAK_API_KEY;
if (!key) { console.error('Set SIGN_SPEAK_API_KEY first.'); process.exit(1); }
const api = client(key);
const dir = new URL('../public/sample/', import.meta.url);
await mkdir(dir, { recursive: true });
await mkdir(new URL('../eval/', import.meta.url), { recursive: true });

// Remember which text made which file, so a second run only makes what is missing or changed.
const madeFile = new URL('../sample-made.json', import.meta.url);
const made = JSON.parse(await readFile(madeFile, 'utf8').catch(() => '{}'));

const run = promisify(execFile);
const shrink = (from, to) => run('ffmpeg', ['-v', 'error', '-y', '-i', fileURLToPath(from), '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', fileURLToPath(to)]);

async function download(url) {
  for (let left = 4; ; left--) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`download failed (${res.status})`);
      return Buffer.from(await res.arrayBuffer());
    } catch (e) { if (!left) throw e; }
  }
}

async function signTo(name, text) {
  const file = new URL(name, dir);
  if (made[name] === text) {
    const old = await readFile(file).catch(() => null);
    if (old) return old;
  }
  const g = await api.sign(text);
  const bytes = await download(g.output.url);
  // The avatar files are about 2 MB a second. Shrink them for the web (needs ffmpeg).
  const raw = new URL(`../eval/${name}.raw.mp4`, import.meta.url);
  await writeFile(raw, bytes);
  await shrink(raw, file);
  made[name] = text;
  writeFileSync(madeFile, JSON.stringify(made, null, 1)); // in one go, because several videos finish at once
  console.log('made', name, `${g.output.duration_sec ?? '?'}s`);
  return readFile(file);
}

const needed = [...new Set(check(SCRIPT).map((h) => h.rule))];
const [pitch, ...asks] = await Promise.all([
  signTo('pitch.mp4', SCRIPT.map((s) => s.text).join(' ')),
  ...RULES.map((r) => signTo(`ask-${r.id}.mp4`, r.question)),
]);
const mp4 = (bytes) => new File([bytes], 'v.mp4', { type: 'video/mp4' });
// Read the pitch as the app does, and read every signed question back to see that it kept its meaning.
const [[read, other], ...backs] = await Promise.all([
  api.translate(mp4(pitch)),
  ...asks.map((b) => api.translate(mp4(b), { models: ['iris.5.view'] })),
]);
await writeFile(new URL('sample.json', dir), JSON.stringify({
  models: [read.model, other?.model],
  made: new Date().toLocaleDateString('en-CA'),
  video: 'sample/pitch.mp4',
  segments: read.segments,
  other: other?.segments ?? [],
  questions: Object.fromEntries(RULES.map(({ id }) => [id, `sample/ask-${id}.mp4`])),
}, null, 1));

console.log('\nIRIS 5 read:');
for (const s of read.segments) console.log(` ${s.start.toFixed(1)}s  ${s.text}`);
const got = new Set([...check(read.segments), ...onlyInSecond(read.segments, other?.segments ?? [])].map((h) => h.rule));
console.log('\nQuestions, signed and read back. Do not publish one that changed its meaning: delete its file and run again.');
RULES.forEach((r, i) => console.log(` ${r.id}: ${r.question}\n   -> ${backs[i][0].text}`));
console.log('\nIn the script :', needed.join(', '));
console.log('Still found   :', [...got].join(', ') || 'none');
console.log('Lost          :', needed.filter((id) => !got.has(id)).join(', ') || 'none');
