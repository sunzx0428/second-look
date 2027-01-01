import { check, onlyInSecond, ruleById, splitLong } from './rules.js';
import { client } from './api.js';
import { SCRIPT } from './sample.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};
const LEAD = 1.5; // seconds to start early when a time is an estimate (they were up to 1.3 s off in our samples)
const when = (x) => (x.about ? 'about ' : '') + clock(x.start);
const from = (x) => Math.max(0, x.start - (x.about ? LEAD : 0));
// Two estimates can be off in opposite directions, so give them room.
const sameMoment = (a, b) => {
  const room = a.about || b.about ? 2 * LEAD : 0;
  return a.start < b.end + room && a.end > b.start - room;
};
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

let segments = [];
let hits = [];
let second = []; // the other model's reading
let refused = []; // {rule, start, end}: signs in the second reading that the viewer ruled out
let baked = {}; // rule id -> ASL question video. Made ahead and read back, because signing can change the meaning.
let job = null; // AbortController of the running check
let waiting = null; // the chosen video, kept while a key is missing or refused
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
  if (waiting) run(waiting);
});

// The real sample, made by scripts/make-sample.mjs.
const sampleReady = fetch('sample/sample.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
  .then((s) => { baked = s?.questions || {}; return s; });

// ---- start
$('file').addEventListener('change', () => {
  const file = $('file').files[0];
  if (!file) return;
  waiting = file;
  $('file').value = ''; // so that choosing the same video again still counts as a change
  if (!getKey()) { $('keyform').hidden = false; $('key').focus(); return; }
  run(file);
});
$('cancel').addEventListener('click', () => job?.abort());
$('sample').addEventListener('click', loadSample);

function fail(text) { $('error').textContent = text; }
function say(text) { $('say').textContent = text; } // for screen readers; always in the page, or changes are not read out
function busy(text) { $('statustext').textContent = text; $('status').hidden = !text; say(text); }

const KEPT = 'We could not delete your video from Sign-Speak. It is removed there 30 days after upload.';
const STEPS = { upload: 'Sending your video…', read: 'Reading the signing. A short video takes about a minute…' };

async function run(file) {
  job?.abort();
  const mine = (job = new AbortController());
  let kept = false;
  fail('');
  $('video').pause();
  $('result').hidden = true;
  try {
    const r = await client(getKey()).translate(file, { signal: mine.signal, onStep: (s) => { if (s === 'kept') kept = true; else if (mine === job) busy(STEPS[s]); } });
    if (mine !== job || mine.signal.aborted) return;
    const [a, b] = r.filter((x) => x.segments?.length);
    if (!a) throw new Error('No signing was found in this video. Try one where the hands and face are easy to see.');
    waiting = null;
    busy('');
    show({ segments: a.segments, other: b?.segments, src: file, note: kept ? KEPT : '' });
  } catch (e) {
    if (mine !== job) return;
    if (mine.signal.aborted) return fail(kept ? KEPT : '');
    fail(explain(e) + (kept ? ` ${KEPT}` : ''));
    if (e.status === 401 || e.status === 403) { saveKey(''); $('keyform').hidden = false; $('key').focus(); }
  } finally {
    if (mine === job) { job = null; busy(''); }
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
  waiting = null;
  busy('');
  fail('');
  const real = await sampleReady;
  show(real
    ? { segments: real.segments, other: real.other, src: real.video, note: `Sample. The offer is invented and the signer is a Sign-Speak avatar. IRIS 5 read this video on ${real.made}.` }
    : { segments: SCRIPT, src: null, note: 'Sample. The offer is invented. These lines are a written script, not the result of reading a video.' });
}

// ---- show
function show({ segments: s, other = [], src, note }) {
  segments = splitLong(s).map(({ start, end, text, about }) => ({ start, end, text, about }));
  second = splitLong(other);
  refused = [];
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = src instanceof Blob ? URL.createObjectURL(src) : null;
  const v = $('video');
  v.pause();
  v.hidden = !src;
  if (src) v.src = objectUrl || src; else { v.removeAttribute('src'); v.load(); }
  $('note').textContent = note;
  $('note').hidden = !note;
  $('result').hidden = false;
  $('asks').replaceChildren();
  render();
  $('headline').focus({ preventScroll: true });
  $('result').scrollIntoView({ behavior: motion() });
}

const motion = () => (matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth');

function seek(t, line) {
  const v = $('video');
  if (!v.hidden) {
    v.scrollIntoView({ block: 'nearest', behavior: motion() }); // signing has to be seen
    v.currentTime = t;
    v.play().catch(() => {});
    return;
  }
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
    ...onlyInSecond(segments, second).filter((h) => !refused.some((x) => x.rule === h.rule && sameMoment(h, x))).map((h) => ({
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

  drawTrack();

  $('found').replaceChildren(...kinds.map((id) => {
    const r = ruleById(id);
    const other = hits.find((h) => h.rule === id).other;
    const no = el('button', { type: 'button', className: 'btn small', textContent: 'This was not signed', onclick: () => { refused.push({ rule: id, start: -Infinity, end: Infinity }); render(); $('headline').focus(); } });
    return el('li', {},
      el('h3', { textContent: r.title }),
      el('p', { textContent: r.why }),
      ...(other ? [el('p', { className: 'other', textContent: 'We read the video twice. Only the second reading shows this, so watch this moment yourself.' })] : []),
      el('a', { href: r.source, rel: 'noopener', target: '_blank', textContent: 'Where this advice comes from' }),
      el('div', { className: 'at' }, ...hits.filter((h) => h.rule === id).map((h) =>
        el('button', { type: 'button', onclick: () => seek(from(h), h.marks[0].line) }, `${when(h)}  `, el('mark', { textContent: h.words }))),
        ...(other ? [no] : [])));
  }));

  $('lines').replaceChildren(...segments.map(lineRow));
  renderAsks(kinds);
}

function drawTrack() {
  const length = $('video').duration; // NaN until the video is loaded
  const total = Math.max(Number.isFinite(length) ? length : 0, ...segments.map((s) => s.end), ...hits.map((h) => h.end), 1);
  // Signs in the same moment go in rows, so none hides another.
  const rows = [];
  const placed = [...hits].sort((x, y) => x.start - y.start).map((h) => {
    let row = rows.findIndex((end) => end <= h.start);
    if (row < 0) row = rows.length;
    rows[row] = h.end;
    return [h, row];
  });
  $('track').style.height = `${Math.max(52, rows.length * 28)}px`;
  $('track').replaceChildren(...placed.map(([h, row]) => {
    const name = ruleById(h.rule).title;
    const b = el('button', { type: 'button', title: name, onclick: () => seek(from(h), h.marks[0].line) });
    b.setAttribute('aria-label', `${name}, at ${when(h)}`);
    b.style.left = `min(${(h.start / total) * 100}%, 100% - 14px)`;
    b.style.width = `${((h.end - h.start) / total) * 100}%`;
    b.style.top = `${(row / rows.length) * 100}%`;
    b.style.height = `${100 / rows.length}%`;
    return b;
  }));
  $('track').hidden = !hits.length;
}
$('video').addEventListener('loadedmetadata', drawTrack);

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
  const time = el('button', { type: 'button', className: 'time', textContent: when(s), onclick: () => seek(from(s), i) });
  time.setAttribute('aria-label', `Go to ${when(s)}`);
  const fix = el('button', { type: 'button', className: 'btn small', textContent: 'Fix' });
  fix.setAttribute('aria-label', `Fix the line at ${when(s)}`);
  const li = el('li', {}, time, p, fix);
  fix.onclick = () => {
    const box = el('textarea', { value: s.text, rows: 2 });
    box.setAttribute('aria-label', `Line at ${when(s)}`);
    const save = el('button', { type: 'button', className: 'btn small', textContent: 'Save' });
    save.onclick = () => {
      const was = check(segments);
      segments[i].text = box.value.trim();
      const here = (h) => h.marks.some((m) => m.line === i);
      const now = new Set(check(segments).filter(here).map((h) => h.rule));
      // A sign the viewer just corrected must not come back from the second reading of the same moment.
      for (const h of was) if (here(h) && !now.has(h.rule)) refused.push({ rule: h.rule, start: h.start, end: h.end, about: h.about });
      render();
      say(`Saved. ${$('headline').textContent}`);
      $('lines').children[i].querySelector('.small').focus();
    };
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
  if (!baked[id]) return li; // no checked video: show the English only
  const b = el('button', { type: 'button', className: 'btn small asl', textContent: 'Show in ASL' });
  b.setAttribute('aria-label', `Show in ASL: ${r.question}`);
  b.onclick = () => {
    const v = el('video', { src: baked[id], controls: true, playsInline: true, muted: true, autoplay: true });
    v.setAttribute('aria-label', `In ASL: ${r.question}`);
    b.replaceWith(v);
    v.focus();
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
