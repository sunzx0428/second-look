// Measures how many warning signs survive signing and reading.
// Avatar signs each text, then three IRIS 5 models read the same video. All jobs run at once.
// Finished work is kept in eval/, so a second run costs nothing.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { client } from '../public/api.js';
import { check } from '../public/rules.js';
process.loadEnvFile(new URL('../.env', import.meta.url));
const api = client(process.env.SIGN_SPEAK_API_KEY);
const at = (n) => new URL(`../eval/${n}`, import.meta.url);
const MODELS = ['iris.5.gaze', 'iris.5.view', 'iris.5.glance'];
// Invented texts. Their wording is close to the phrases in rules.js, so this measures how well the
// words survive signing and reading, not how well the rules cover new wording.
const ITEMS = [
  { id: 'crypto', text: 'I can double your money in one month. There is no risk. Send me 500 dollars in Bitcoin.', want: ['guarantee', 'payfirst'] },
  { id: 'grant', text: 'You won a government grant. Pay the delivery fee first. Only two spots are left.', want: ['payfirst', 'hurry'] },
  { id: 'club', text: 'This is only for Deaf people. Bring three friends and you earn 100 dollars for each person.', want: ['trustus', 'recruit'] },
  { id: 'bank', text: 'Keep this secret. Send me your bank account number and your password today.', want: ['secret', 'identity'] },
  { id: 'dinner', text: 'We will have dinner at the Deaf club on Friday. Bring food to share. See you there.', want: [] },
  { id: 'saving', text: 'I opened a savings account at my bank. The interest is low but I feel good about it.', want: [] },
];
await mkdir(at(''), { recursive: true });
const saved = JSON.parse(await readFile(at('results.json'), 'utf8').catch(() => '{}'));
const run = promisify(execFile);
const tryAgain = async (fn, n = 3) => { for (;;) try { return await fn(); } catch (e) { if (!--n || (e.status && e.status < 500)) throw e; } };

async function video(it) {
  const small = at(`${it.id}.mp4`);
  const old = await readFile(small).catch(() => null);
  if (old) return old;
  let raw = fileURLToPath(new URL('../public/sample/pitch.mp4', import.meta.url));
  if (it.text) {
    const g = await api.sign(it.text);
    raw = fileURLToPath(at(`${it.id}.raw.mp4`));
    await writeFile(raw, Buffer.from(await tryAgain(async () => {
      const res = await fetch(g.output.url);
      if (!res.ok) throw new Error(`download failed (${res.status})`);
      return res.arrayBuffer();
    })));
  }
  await run('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', fileURLToPath(small)]);
  return readFile(small);
}
const all = [{ id: 'pitch', want: ['trustus', 'guarantee', 'payfirst', 'hurry', 'secret'] }, ...ITEMS];
const failed = [];
await Promise.all(all.map(async (it) => {
  if (MODELS.every((m) => saved[`${it.id}/${m}`])) return;
  const bytes = await video(it).catch((e) => { failed.push(`${it.id}: ${e.message}`); });
  if (!bytes) return;
  await Promise.all(MODELS.map(async (model) => {
    const k = `${it.id}/${model}`;
    if (saved[k]) return;
    try {
      const [r] = await tryAgain(() => api.translate(new File([bytes], 'v.mp4', { type: 'video/mp4' }), { models: [model] }));
      saved[k] = { confidence: r.confidence, segments: r.segments.map(({ start, end, text }) => ({ start, end, text })) };
    } catch (e) { failed.push(`${k}: ${e.message}`); }
  }));
}));
await writeFile(at('results.json'), JSON.stringify(saved, null, 1));

const tally = {};
for (const it of all) {
  console.log(`\n${it.id}: ${it.text ?? '(sample script)'}\n  want: ${it.want.join(', ') || 'nothing'}`);
  const sets = {};
  for (const m of MODELS) {
    const r = saved[`${it.id}/${m}`];
    if (!r) continue;
    sets[m] = new Set(check(r.segments).map((h) => h.rule));
    console.log(`  ${m.slice(7).padEnd(6)} ${r.confidence?.toFixed(2)} [${[...sets[m]].join(', ')}] ${r.segments.map((s) => s.text).join(' ')}`);
  }
  if (Object.keys(sets).length < MODELS.length) continue;
  const mix = { ...sets, 'gaze+view': new Set([...sets['iris.5.gaze'], ...sets['iris.5.view']]), 'gaze+glance': new Set([...sets['iris.5.gaze'], ...sets['iris.5.glance']]), 'all three': new Set(MODELS.flatMap((m) => [...sets[m]])) };
  for (const [n, s] of Object.entries(mix)) {
    const t = (tally[n] ??= { found: 0, of: 0, extra: 0 });
    t.of += it.want.length;
    t.found += it.want.filter((w) => s.has(w)).length;
    t.extra += [...s].filter((x) => !it.want.includes(x)).length;
  }
}
console.log();
console.table(tally);
if (failed.length) console.log('FAILED', failed);
