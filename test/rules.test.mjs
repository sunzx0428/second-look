import test from 'node:test';
import assert from 'node:assert/strict';
import { check, onlyInSecond, RULES, splitLong, tidy } from '../public/rules.js';

const line = (...texts) => texts.map((text, i) => ({ start: i * 4, end: i * 4 + 4, text }));
const ids = (...t) => [...new Set(check(line(...t)).map((h) => h.rule))].sort();

const PITCHES = {
  guarantee: ['Your profit is guaranteed.', 'There is no risk.', 'You can’t lose.', 'You get 1.2% per day.', 'It pays 10 percent weekly.', 'We double your money.'],
  hurry: ['The offer ends tonight.', 'Join now.', 'Only five spots are left.', 'This is your last chance.', 'Send me the money now.', 'Only six spots are left.', 'The deal closes tomorrow.', 'Ends tonight.'],
  payfirst: ['Send me $200 to start.', 'Pay with gift cards.', 'You pay a processing fee.', 'Send the fee first.', 'Pay 50 dollars.', 'Send me two hundred dollars to start.', 'Pay me first.', 'Send the money first.', 'Send me 500 to start.', 'Pay the taxes to receive your prize.'],
  trustus: ["I'm Deaf too.", 'Trust me.', 'This is only for Deaf people.', 'Hundreds of Deaf people joined.', 'I am Deaf just like you.', 'It is not a scam trust me.'],
  secret: ["Don't tell your family.", 'Keep this secret.', 'Do not tell anyone.', 'Tell no one.', 'Do not post about this or ask your bank about it.', 'Keep this to yourself.', "Don't tell your hearing family.", "Don't share this with your husband."],
  identity: ['Give me your Social Security number.', 'I need a photo of your ID.', 'Tell me your password.', 'What is your bank account?'],
  recruit: ['Bring five friends.', 'You earn $50 for each person.', 'Invite your friends and earn more.', 'Bring your friends and you get a bonus.', 'Bring in six new members.', 'We will pay you $300 for each person.'],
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
  'Never send $50 by Venmo.',
  "Don't share someone's password.",
  'Nothing is guaranteed.',
  'Never share your password.',
  'Do not tell anyone your Social Security number.',
  "Don't show your ID to strangers.",
  "Don't ask the waiter yet.",
  'Bring your family and invite your friends to the Deaf club dinner. It is $10 per person.',
  'Send me 2 photos from the party.',
  'Did you pay your taxes?',
  'I opened a bank account today.',
  'I get Social Security every month.',
  '20 Deaf people came to the workshop.',
  'The library closes tonight.',
  'School ends this week.',
  'Join us tonight at the club.',
  'Invite a friend to the Deaf club dinner.',
  'You pay $10 per person for the dinner.',
  'Many Deaf people use ASL.',
  'Never keep it a secret.',
  'Talk to a lawyer or ask your bank.',
  'If someone asks you to pay a fee, stop.',
  'Be careful with videos that promise no risk.',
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
test('a missing comma does not hide the claim after a reassurance', () => {
  assert.ok(ids('There is no risk send me $500.').includes('payfirst'));
  assert.deepEqual(ids("Don't tell anyone send me $500."), ['payfirst', 'secret']);
  assert.ok(ids('You have nothing to lose join now.').includes('hurry'));
  assert.ok(ids("You won't regret it join now.").includes('hurry'));
  assert.ok(ids('No experience needed double your money.').includes('guarantee'));
  assert.deepEqual(ids('Do not tell anyone and send $500.'), ['payfirst', 'secret']);
});
test('extra spaces and empty captions hide nothing', () => {
  assert.deepEqual(ids('The offer ends ', '', ' tonight.'), ['hurry']);
  assert.deepEqual(ids('There is no  risk.'), ['guarantee']);
  assert.deepEqual(ids('This is risk  free.'), ['guarantee']);
  assert.deepEqual(ids('Send me two ', 'hundred dollars.'), ['payfirst']);
});
test('empty input', () => { assert.deepEqual(check([]), []); assert.deepEqual(check(line('')), []); });
test('every rule can be explained', () => {
  for (const r of RULES) { assert.ok(r.title && r.why && r.question.length < 120); assert.match(r.source, /^https:\/\//); }
});

test('one long line is cut into sentences with estimated times', () => {
  // Shape of a real IRIS 5 answer: 19 seconds of signing in one line.
  const long = { start: 6, end: 25, text: "You put in money and you get 10 percent every week. First, pay the registration fee. The offer ends tonight. Don't tell your bank." };
  const lines = [{ start: 0, end: 5, text: 'Hi. I am Deaf too.' }, long];
  const got = splitLong(lines);
  assert.equal(got.length, 5);
  assert.equal(got[0].about, undefined); // short lines keep their real time
  assert.equal(got[1].start, 6);
  assert.equal(got.at(-1).end, 25);
  for (let i = 2; i < got.length; i++) assert.ok(got[i].start === got[i - 1].end && got[i].start > got[i - 1].start);
  assert.equal(got.slice(1).map((s) => s.text).join(' '), long.text);
  const hits = check(got);
  assert.deepEqual(new Set(hits.map((h) => h.rule)), new Set(check(lines).map((h) => h.rule))); // cutting loses no sign
  assert.ok(hits.every((h) => Boolean(h.about) === h.start >= 6)); // only the cut line is an estimate
  assert.ok(new Set(hits.map((h) => h.start)).size >= 4);
});

test('a long line without sentence ends, or with a bad time, stays whole', () => {
  for (const s of [{ start: 0, end: 20, text: 'send $1.5 now and wait' }, { start: 0, end: 20, text: '' }, { text: 'One. Two.' }]) assert.deepEqual(splitLong([s]), [s]);
});

test('dots inside names and list numbers do not end a sentence', () => {
  const cut = (text) => splitLong([{ start: 0, end: 20, text }]).map((s) => s.text);
  assert.deepEqual(cut('Pay Mr. Smith today. Wire to the U.S. Bank account.'), ['Pay Mr. Smith today.', 'Wire to the U.S. Bank account.']);
  assert.deepEqual(cut('1. Pay the fee. 2. Wait for profit.'), ['1. Pay the fee.', '2. Wait for profit.']);
  assert.deepEqual(cut('You get 500. So do I. Send it now.'), ['You get 500.', 'So do I.', 'Send it now.']);
});

test('ordinary money talk found in review is not flagged', () => {
  for (const t of ['Many Deaf people joined our free budgeting class.', 'You do not need to pay a fee.', "You don't need to pay a fee.", 'Pay $10.50 per person for dinner.']) assert.deepEqual(ids(t), [], t);
  assert.deepEqual(ids("You don't need to worry, pay a fee."), ['payfirst']);
  for (const t of ['Many Deaf people joined our free trading class.', 'Many Deaf people joined our free bitcoin class.', 'Many Deaf people joined our forex workshop.', 'Many Deaf people joined our budgeting class about stocks.',
    'Thousands of Deaf people made $1,000 last week.', 'Many Deaf people use this $50 app.', 'Many Deaf people joined our meeting.', 'Hundreds of Deaf people joined our free class and earned $5,000 in a week.']) assert.ok(ids(t).includes('trustus'), t);
  for (const t of ["Send me $500.00, and I'll release your prize.", 'Send $500, then wait.', 'Send 500.50 dollars, then wait.', 'Send 500.50, and I will release your prize.', 'Pay 500.50.', 'Send me 10.5 ETH to release your prize.']) assert.deepEqual(ids(t), ['payfirst'], t);
  assert.equal(check(line('Pay $1,000.50 now.')).find((h) => h.rule === 'payfirst').words, 'Pay $1,000.50');
});

test('odd answers from the API are made safe', () => {
  assert.deepEqual(tidy([{ start: '6', end: '16', text: ' Pay first. ' }]), [{ start: 6, end: 16, text: 'Pay first.' }]);
  assert.deepEqual(tidy([{ start: 0, end: 2, text: null }, { start: 1, end: 2, text: '  ' }, null]), []);
  assert.deepEqual(tidy([{ start: 1, end: 3, text: 'Hi.' }, { text: 'Trust me.' }]), [{ start: 1, end: 3, text: 'Hi.' }, { start: 3, end: 3, text: 'Trust me.', about: true }]);
  assert.deepEqual(tidy(undefined), []);
  assert.deepEqual(tidy([{ start: 10, end: 12, text: 'B.' }, { start: 2, end: 4, text: 'A.' }]).map((s) => s.text), ['A.', 'B.']);
});
