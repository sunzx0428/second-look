import { check, onlyInSecond, ruleById } from './rules.js';
import { client } from './api.js';
import { SCRIPT } from './sample.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

let segments = [];
let hits = [];
let second = []; // the other model's reading
let refused = new Set(); // kinds the viewer said were not signed
let baked = {}; // rule id -> pre-made ASL question video, so signing the questions costs no credit
let job = null; // AbortController of the running check
let objectUrl = null;

// ---- key: from #k=... (the judges' link) or the form. Kept for this tab only.
const fromLink = new URLSearchParams(location.hash.slice(1)).get('k');
if (fromLink) {
  saveKey(fromLink);
  history.replaceState(null, '', location.pathname + location.search);
}
function getKey() { try { return sessionStorage.getItem('key') || ''; } catch { return getKey.mem || ''; } }
function saveKey(k) { getKey.mem = k; try { sessionStorage.setItem('key', k); } catch { /* storage blocked */ } }

$('keyform').addEventListener('submit', (e) => {
  e.preventDefault();
  const k = $('key').value.trim();
  if (!k.startsWith('s8k_pk_')) return fail('Use a publishable key. It starts with s8k_pk_. Never paste a secret key into a web page.');
  saveKey(k);
  $('key').value = '';
  $('keyform').hidden = true;
  fail('');
  if ($('file').files[0]) run($('file').files[0]);
});

// The real sample, made by scripts/make-sample.mjs.
const sampleReady = fetch('sample/sample.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
  .then((s) => { baked = s?.questions || {}; return s; });

// ---- start
$('file').addEventListener('change', () => {
  const file = $('file').files[0];
  if (!file) return;
  if (!getKey()) { $('keyform').hidden = false; $('key').focus(); return; }
  run(file);
});
$('cancel').addEventListener('click', () => job?.abort());
$('sample').addEventListener('click', loadSample);

function fail(text) { $('error').textContent = text; $('error').hidden = !text; }
function busy(text) { $('statustext').textContent = text; $('status').hidden = !text; }

const STEPS = { upload: 'Sending your video…', read: 'Reading the signing. A short video takes about a minute…' };

async function run(file) {
  job?.abort();
  const mine = (job = new AbortController());
  fail('');
  $('result').hidden = true;
  try {
    const r = await client(getKey()).translate(file, { signal: mine.signal, onStep: (s) => mine === job && busy(STEPS[s]) });
    if (mine !== job) return;
    const [a, b] = r.filter((x) => x.segments?.length);
    if (!a) throw new Error('No signing was found in this video. Try one where the hands and face are easy to see.');
    show({ segments: a.segments, other: b?.segments, src: file, note: '' });
  } catch (e) {
    if (mine !== job || mine.signal.aborted) return;
    if (e.status === 401 || e.status === 403) $('keyform').hidden = false;
    fail(explain(e));
  } finally {
    if (mine === job) { job = null; busy(''); $('file').value = ''; }
  }
}

function explain(e) {
  if (e.status === 401 || e.status === 403) return 'This key does not work. Paste another publishable key.';
  if (e.status === 402 || e.code === 'quota_exceeded') return 'This key has no credit left. You can still see the sample.';
  if (e.status === 413) return 'This video is too large. Try a shorter one.';
  if (e instanceof TypeError) return 'Could not reach Sign-Speak. Check your connection and try again.';
  return e.message;
}

async function loadSample() {
  job?.abort();
  job = null;
  busy('');
  fail('');
  const real = await sampleReady;
  show(real
    ? { segments: real.segments, other: real.other, src: real.video, note: `Sample. The offer is invented and the signer is a Sign-Speak avatar. IRIS 5 read this video on ${real.made}.` }
    : { segments: SCRIPT, src: null, note: 'Sample. The offer is invented. These lines are a written script, not the result of reading a video.' });
}

// ---- show
function show({ segments: s, other = [], src, note }) {
  segments = s.map(({ start, end, text }) => ({ start, end, text }));
  second = other;
  refused = new Set();
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = src instanceof Blob ? URL.createObjectURL(src) : null;
  const v = $('video');
  v.hidden = !src;
  if (src) v.src = objectUrl || src; else v.removeAttribute('src');
  $('note').textContent = note;
  $('note').hidden = !note;
  $('result').hidden = false;
  $('asks').replaceChildren();
  render();
  $('result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}

function seek(t, line) {
  const v = $('video');
  if (!v.hidden) { v.currentTime = t; v.play().catch(() => {}); return; }
  $('lines').children[line]?.scrollIntoView({ block: 'center' });
  light(line);
}
function light(i) { [...$('lines').children].forEach((li, n) => li.classList.toggle('on', n === i)); }
$('video').addEventListener('timeupdate', () => {
  const t = $('video').currentTime;
  light(segments.findIndex((s) => t >= s.start && t < s.end));
});

function render() {
  hits = [
    ...check(segments),
    ...onlyInSecond(segments, second).filter((h) => !refused.has(h.rule)).map((h) => ({
      ...h,
      other: true,
      marks: [{ line: Math.max(0, segments.findLastIndex((s) => s.start <= h.start)), from: 0, to: 0 }], // where to jump, nothing to highlight
    })),
  ];
  const kinds = [...new Set(hits.map((h) => h.rule))];
  $('headline').textContent = kinds.length
    ? `Stop and ask. ${kinds.length} warning sign${kinds.length > 1 ? 's' : ''} found.`
    : 'No warning signs found in the words.';
  $('sub').textContent = kinds.length
    ? 'This does not prove it is a scam. Get answers before you send money.'
    : 'This does not mean it is safe. Check the lines below, and ask someone you trust before you pay.';

  const total = Math.max(segments.at(-1)?.end || 1, 1);
  $('track').replaceChildren(...hits.map((h) => {
    const b = el('button', { type: 'button', title: ruleById(h.rule).title, onclick: () => seek(h.start, h.marks[0].line) });
    b.setAttribute('aria-label', `${ruleById(h.rule).title}, at ${clock(h.start)}`);
    b.style.left = `${(h.start / total) * 100}%`;
    b.style.width = `${((h.end - h.start) / total) * 100}%`;
    return b;
  }));
  $('track').hidden = !hits.length;

  $('found').replaceChildren(...kinds.map((id) => {
    const r = ruleById(id);
    const other = hits.find((h) => h.rule === id).other;
    const no = el('button', { type: 'button', className: 'btn small', textContent: 'This was not signed', onclick: () => { refused.add(id); render(); $('headline').focus(); } });
    return el('li', {},
      el('h3', { textContent: r.title }),
      el('p', { textContent: r.why }),
      ...(other ? [el('p', { className: 'other', textContent: 'We read the video twice. Only the second reading shows this, so watch this moment yourself.' })] : []),
      el('a', { href: r.source, rel: 'noopener', target: '_blank', textContent: 'Where this advice comes from' }),
      el('div', { className: 'at' }, ...hits.filter((h) => h.rule === id).map((h) =>
        el('button', { type: 'button', onclick: () => seek(h.start, h.marks[0].line) }, `${clock(h.start)}  `, el('mark', { textContent: h.words }))),
        ...(other ? [no] : [])));
  }));

  $('lines').replaceChildren(...segments.map(lineRow));
  renderAsks(kinds);
}

function lineRow(s, i) {
  const spans = hits.flatMap((h) => h.marks.filter((m) => m.line === i)).sort((a, b) => a.from - b.from);
  const p = el('p');
  let at = 0;
  for (const m of spans) {
    if (m.to <= at || m.from === m.to) continue;
    const from = Math.max(m.from, at);
    p.append(s.text.slice(at, from), el('mark', { textContent: s.text.slice(from, m.to) }));
    at = m.to;
  }
  p.append(s.text.slice(at));
  const time = el('button', { type: 'button', className: 'time', textContent: clock(s.start), onclick: () => seek(s.start, i) });
  time.setAttribute('aria-label', `Go to ${clock(s.start)}`);
  const fix = el('button', { type: 'button', className: 'btn small', textContent: 'Fix' });
  fix.setAttribute('aria-label', `Fix the line at ${clock(s.start)}`);
  const li = el('li', {}, time, p, fix);
  fix.onclick = () => {
    const box = el('textarea', { value: s.text, rows: 2 });
    box.setAttribute('aria-label', `Line at ${clock(s.start)}`);
    const save = el('button', { type: 'button', className: 'btn small', textContent: 'Save' });
    save.onclick = () => { segments[i].text = box.value.trim(); render(); $('lines').children[i].querySelector('.small').focus(); };
    p.replaceWith(box);
    fix.replaceWith(save);
    box.focus();
  };
  return li;
}

function renderAsks(kinds) {
  $('asksec').hidden = !kinds.length;
  // Keep rows that are already there, so a video someone made is not lost when a line is fixed.
  const old = new Map([...$('asks').children].map((li) => [li.dataset.id, li]));
  $('asks').replaceChildren(...kinds.map((id) => old.get(id) || askRow(id)));
}

function askRow(id) {
  const r = ruleById(id);
  const li = el('li', {}, el('h3', { textContent: r.question }));
  li.dataset.id = id;
  const play = (src) => {
    const v = el('video', { src, controls: true, playsInline: true, muted: true, autoplay: true });
    v.setAttribute('aria-label', `In ASL: ${r.question}`);
    li.append(v);
  };
  if (!baked[id] && !getKey()) return li; // nothing to sign with: show the English only
  const b = el('button', { type: 'button', className: 'btn small asl', textContent: 'Show in ASL' });
  b.onclick = async () => {
    if (baked[id]) { b.remove(); return play(baked[id]); }
    b.disabled = true;
    b.textContent = 'Making the ASL video…';
    try {
      const g = await client(getKey()).sign(r.question);
      b.remove();
      play(g.output.url);
    } catch (e) {
      b.disabled = false;
      b.textContent = 'Try again';
      fail(explain(e));
    }
  };
  li.append(b);
  return li;
}

$('copy').addEventListener('click', async () => {
  const text = [...new Set(hits.map((h) => h.rule))].map((id) => ruleById(id).question).join('\n');
  try {
    await navigator.clipboard.writeText(text);
    $('copy').textContent = 'Copied';
  } catch {
    $('copy').textContent = 'Could not copy. Select the text above.';
  }
  setTimeout(() => { $('copy').textContent = 'Copy the questions'; }, 2500);
});
