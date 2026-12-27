// Signs candidate wordings and reads them back, to choose questions that keep their meaning.
import { readFile, writeFile } from 'node:fs/promises';
import { client } from '../public/api.js';
import { check, onlyInSecond } from '../public/rules.js';
process.loadEnvFile(new URL('../.env', import.meta.url));
const api = client(process.env.SIGN_SPEAK_API_KEY);
const C = {
  guarantee: ['Can I lose money?', 'Can I lose money? Please explain how you make the profit.'],
  hurry: ['I need time to think. Can I answer next week?', 'Can I join next week?'],
  payfirst: ['Why do I have to pay first?', 'Why do I have to pay first? What is the name of your company?'],
  trustus: ['What is the name of your company? I want to check it.', 'Do you have a license? Please show me.'],
  secret: ['I want to ask my family first. Is that okay?', 'Why is this a secret?'],
  identity: ['Why do you need my bank information?', 'Why do you need my private information?'],
  recruit: ['Where does the money come from?', 'What do you sell? Where does the money come from?'],
};
const again = async (f, n = 4) => { for (;;) try { return await f(); } catch (e) { if (!--n) return { error: e.message }; } };
const out = {};
const mp4 = (b) => new File([b], 'v.mp4', { type: 'video/mp4' });
const pitch = await readFile(new URL('../public/sample/pitch.mp4', import.meta.url));
const [reads] = await Promise.all([
  Promise.all([1, 2, 3, 4].map(() => again(() => api.translate(mp4(pitch))))),
  ...Object.entries(C).flatMap(([id, list]) => list.map(async (text) => {
    const r = await again(async () => {
      const g = await api.sign(text);
      const b = await (await fetch(g.output.url)).arrayBuffer();
      return (await api.translate(mp4(b))).map((x) => x.text);
    });
    out[`${id}: ${text}`] = r;
  })),
]);
for (const k of Object.keys(out).sort()) console.log(k, '\n   ->', out[k]);
const want = ['trustus', 'guarantee', 'payfirst', 'hurry', 'secret'];
reads.forEach((r, i) => {
  if (r.error) return console.log('read', i + 1, r.error);
  const kinds = (s) => [...new Set(check(s).map((h) => h.rule))];
  const a = r[0].segments, b = r[1]?.segments ?? [];
  const both = new Set([...kinds(a), ...onlyInSecond(a, b).map((h) => h.rule)]);
  console.log(`read ${i + 1}: view ${kinds(a).length}/5, gaze ${kinds(b).length}/5, together ${want.filter((w) => both.has(w)).length}/5`, 'missed:', want.filter((w) => !both.has(w)).join() || 'none');
});
await writeFile(new URL('../eval/questions.json', import.meta.url), JSON.stringify(out, null, 1));
