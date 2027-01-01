import test from 'node:test';
import assert from 'node:assert/strict';
import { client } from '../public/api.js';

const reply = (status, body, headers = {}) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
function fake(routes) {
  const calls = [];
  const f = async (url, opt) => {
    const id = `${opt.method} ${url.replace('https://api.sign-speak.com/v1', '')}`;
    calls.push({ id, opt });
    const q = routes[id];
    assert.ok(q?.length, `unexpected call ${id}`);
    return q.length > 1 ? q.shift() : q[0].clone();
  };
  return { f, calls };
}

test('translate: uploads, waits, reads, then deletes the upload', async () => {
  const { f, calls } = fake({
    'POST /files': [reply(201, { id: 'file_1', status: 'processing' })],
    'GET /files/file_1': [reply(200, { status: 'processing' }), reply(200, { status: 'ready' })],
    'POST /sign/translations': [reply(202, { id: 'slrtx_1', status: 'queued' })],
    'GET /sign/translations/slrtx_1': [reply(200, { status: 'in_progress' }), reply(200, { status: 'completed', segments: [{ start: 0, end: 1, text: 'Hi' }] })],
    'DELETE /files/file_1': [reply(200, {})],
  });
  const [r] = await client('s8k_pk_x', { fetch: f, pollMs: 1 }).translate(new File(['x'], 'a.mp4'), { models: ['iris.5.gaze'] });
  assert.equal(r.segments[0].text, 'Hi');
  assert.equal(calls.at(-1).id, 'DELETE /files/file_1');
  assert.deepEqual([...calls[0].opt.body.keys()], ['purpose', 'file']);
  const post = calls.find((c) => c.id === 'POST /sign/translations').opt;
  assert.deepEqual(JSON.parse(post.body), { model: 'iris.5.gaze', input: { file_id: 'file_1' } });
  assert.ok(post.headers['Idempotency-Key']);
});

test('translate: deletes the upload when reading fails', async () => {
  const { f, calls } = fake({
    'POST /files': [reply(201, { id: 'file_1' })],
    'GET /files/file_1': [reply(200, { status: 'ready' })],
    'POST /sign/translations': [reply(202, { id: 't' })],
    'GET /sign/translations/t': [reply(200, { status: 'failed', error: { message: 'No signer' } })],
    'DELETE /files/file_1': [reply(200, {})],
  });
  await assert.rejects(client('k', { fetch: f, pollMs: 1 }).translate(new File(['x'], 'a.mp4')), /No signer/);
  assert.equal(calls.at(-1).id, 'DELETE /files/file_1');
});

test('translate: keeps the reading that worked when the other model fails', async () => {
  const { f, calls } = fake({
    'POST /files': [reply(201, { id: 'file_1' })],
    'GET /files/file_1': [reply(200, { status: 'ready' })],
    'POST /sign/translations': [reply(202, { id: 'a' }), reply(202, { id: 'b' })],
    'GET /sign/translations/a': [reply(200, { status: 'failed', error: { message: 'x' } })],
    'GET /sign/translations/b': [reply(200, { status: 'completed', segments: [], model: 'ok' })],
    'DELETE /files/file_1': [reply(200, {})],
  });
  const r = await client('k', { fetch: f, pollMs: 1 }).translate(new File(['x'], 'a.mp4'));
  assert.deepEqual(r.map((x) => x.model), ['ok']);
  assert.equal(calls.filter((c) => c.id === 'POST /files').length, 1);
});

test('translate: says so when the upload could not be deleted, and tries again first', async () => {
  const { f, calls } = fake({
    'POST /files': [reply(201, { id: 'file_1' })],
    'GET /files/file_1': [reply(200, { status: 'ready' })],
    'POST /sign/translations': [reply(202, { id: 'a' })],
    'GET /sign/translations/a': [reply(200, { status: 'completed', segments: [] })],
    'DELETE /files/file_1': [reply(500, {}, { 'Retry-After': '0.001' }), reply(400, {})],
  });
  const steps = [];
  await client('k', { fetch: f, pollMs: 1 }).translate(new File(['x'], 'a.mp4'), { models: ['m'], onStep: (s) => steps.push(s) });
  assert.equal(calls.filter((c) => c.id.startsWith('DELETE')).length, 2);
  assert.equal(steps.at(-1), 'kept');
});

test('a job that never ends stops waiting, and the other reading is kept', async () => {
  const { f } = fake({
    'POST /files': [reply(201, { id: 'file_1' })],
    'GET /files/file_1': [reply(200, { status: 'ready' })],
    'POST /sign/translations': [reply(202, { id: 'a' }), reply(202, { id: 'b' })],
    'GET /sign/translations/a': [reply(200, { status: 'queued' })],
    'GET /sign/translations/b': [reply(200, { status: 'completed', model: 'ok' })],
    'DELETE /files/file_1': [reply(200, {})],
  });
  const r = await client('k', { fetch: f, pollMs: 1, maxWaitMs: 30 }).translate(new File(['x'], 'a.mp4'));
  assert.deepEqual(r.map((x) => x.model), ['ok']);
});

test('stopping after one reading is done does not return a result', async () => {
  const stop = new AbortController();
  const { f, calls } = fake({
    'POST /files': [reply(201, { id: 'file_1' })],
    'GET /files/file_1': [reply(200, { status: 'ready' })],
    'POST /sign/translations': [reply(202, { id: 'a' }), reply(202, { id: 'b' })],
    'GET /sign/translations/a': [reply(200, { status: 'completed', segments: [] })],
    'GET /sign/translations/b': [reply(200, { status: 'queued' })],
    'DELETE /files/file_1': [reply(200, {})],
  });
  setTimeout(() => stop.abort(), 20);
  await assert.rejects(client('k', { fetch: f, pollMs: 2 }).translate(new File(['x'], 'a.mp4'), { signal: stop.signal }));
  assert.equal(calls.at(-1).id, 'DELETE /files/file_1');
});

test('sign: returns the finished video', async () => {
  const { f } = fake({
    'POST /sign/generations': [reply(202, { id: 'g' })],
    'GET /sign/generations/g': [reply(200, { status: 'completed', output: { url: 'https://x/v.mp4' } })],
  });
  assert.equal((await client('k', { fetch: f, pollMs: 1 }).sign('Hi')).output.url, 'https://x/v.mp4');
});

test('out of credit is reported, not retried', async () => {
  const { f, calls } = fake({ 'POST /sign/generations': [reply(402, { error: { code: 'insufficient_credits', message: 'No credit' } })] });
  await assert.rejects(client('k', { fetch: f }).sign('Hi'), (e) => e.status === 402 && e.code === 'insufficient_credits');
  assert.equal(calls.length, 1);
});

test('a delete that hangs is given up, and the result still comes', async () => {
  const { f } = fake({
    'POST /files': [reply(201, { id: 'file_1' })],
    'GET /files/file_1': [reply(200, { status: 'ready' })],
    'POST /sign/translations': [reply(201, { id: 'a' })],
    'GET /sign/translations/a': [reply(200, { status: 'completed', segments: [] })],
  });
  const hang = (url, opt) => (opt.method === 'DELETE' ? new Promise((_, no) => opt.signal.addEventListener('abort', () => no(opt.signal.reason))) : f(url, opt));
  const steps = [];
  const r = await client('s8k_pk_x', { fetch: hang, pollMs: 1, deleteMs: 20 }).translate(new Blob(['v']), { models: ['m'], onStep: (s) => steps.push(s) });
  assert.equal(r.length, 1);
  assert.equal(steps.at(-1), 'kept');
});

test('when both readings fail, a key problem is the one reported', async () => {
  const { f } = fake({
    'POST /files': [reply(201, { id: 'file_1' })],
    'GET /files/file_1': [reply(200, { status: 'ready' })],
    'POST /sign/translations': [reply(422, {}), reply(402, {})],
    'DELETE /files/file_1': [reply(200, {})],
  });
  await assert.rejects(client('s8k_pk_x', { fetch: f, pollMs: 1 }).translate(new Blob(['v']), {}), (e) => e.status === 402);
});
