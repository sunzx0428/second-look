import test from 'node:test';
import assert from 'node:assert/strict';
import { check, onlyInSecond, RULES } from '../public/rules.js';

const line = (...texts) => texts.map((text, i) => ({ start: i * 4, end: i * 4 + 4, text }));
const ids = (...t) => [...new Set(check(line(...t)).map((h) => h.rule))].sort();

const PITCHES = {
  guarantee: ['Your profit is guaranteed.', 'There is no risk.', 'You can’t lose.', 'You get 1.2% per day.', 'It pays 10 percent weekly.', 'We double your money.'],
  hurry: ['The offer ends tonight.', 'Join now.', 'Only five spots are left.', 'This is your last chance.'],
  payfirst: ['Send me $200 to start.', 'Pay with gift cards.', 'You pay a processing fee.', 'Send the fee first.', 'Pay 50 dollars.'],
  trustus: ["I'm Deaf too.", 'Trust me.', 'This is only for Deaf people.', 'Hundreds of Deaf people joined.'],
  secret: ["Don't tell your family.", 'Keep this secret.', 'Do not tell anyone.'],
  identity: ['Give me your Social Security number.', 'I need a photo of your ID.', 'Tell me your password.'],
  recruit: ['Bring five friends.', 'You earn $50 for each person.', 'Invite your friends.'],
};
for (const [id, texts] of Object.entries(PITCHES)) {
  for (const t of texts) test(`${id}: ${t}`, () => assert.ok(ids(t).includes(id), JSON.stringify(ids(t))));
}

const ORDINARY = [
  'Hi, how are you? Nice to meet you.',
  'The Deaf club meets on Friday at seven.',
  'I bought a new car last week.',
  'Investments can go up or down, and you may lose money.',
  'The return is not guaranteed.',
  'Never send gift cards to a stranger.',
  'Do not give your password.',
  'We never ask you to pay a processing fee.',
  'My daughter starts school in September.',
];
for (const t of ORDINARY) test(`quiet on: ${t}`, () => assert.deepEqual(ids(t), []));

test('finds a phrase cut across two captions and marks both lines', () => {
  const [hit] = check(line('Today the offer ends', 'tonight so be ready.'));
  assert.equal(hit.rule, 'hurry');
  assert.deepEqual(hit.marks.map((m) => m.line), [0, 1]);
  assert.deepEqual([hit.start, hit.end], [0, 8]);
});
test('marks point at the exact words', () => {
  const segs = line('Welcome.', 'I promise you can’t lose with us.');
  const [hit] = check(segs);
  const m = hit.marks[0];
  assert.equal(segs[m.line].text.slice(m.from, m.to), 'can’t lose');
});
test('a warning in one sentence does not hide a claim in the next', () => {
  assert.deepEqual(ids('This is not a joke. Profit is guaranteed.'), ['guarantee']);
});
test('"do not miss" does not hide the claim after it', () => {
  assert.ok(ids('Do not miss this guaranteed profit.').includes('guarantee'));
  assert.ok(ids("Don't worry your profit is guaranteed.").includes('guarantee'));
});
test('second reading adds only the kinds the first one missed', () => {
  const a = line('The profit is guaranteed.');
  const b = line('The profit is guaranteed.', 'The offer ends tonight.');
  assert.deepEqual(onlyInSecond(a, b).map((h) => h.rule), ['hurry']);
});
test('empty input', () => { assert.deepEqual(check([]), []); assert.deepEqual(check(line('')), []); });
test('every rule can be explained', () => {
  for (const r of RULES) { assert.ok(r.title && r.why && r.question.length < 120); assert.match(r.source, /^https:\/\//); }
});
