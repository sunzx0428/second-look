// Thin client for the Sign-Speak REST API (https://docs.sign-speak.com).
// Works in the browser with a publishable key (s8k_pk_...) and in Node with a secret key.
const BASE = 'https://api.sign-speak.com/v1';
const sleep = (ms, signal) => new Promise((ok, no) => {
  if (signal?.aborted) return no(signal.reason);
  const t = setTimeout(ok, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); no(signal.reason); }, { once: true });
});

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message || `Sign-Speak answered with an error (${status}).`);
    this.status = status;
    this.code = body?.error?.code;
    this.requestId = body?.request_id;
  }
}

export function client(key, { fetch: f = globalThis.fetch.bind(globalThis), pollMs = 2000 } = {}) {
  async function call(method, path, { json, form, signal, headers = {} } = {}) {
    for (let attempt = 0; ; attempt++) {
      const res = await f(BASE + path, {
        method,
        signal,
        // X-API-Key, not Authorization: the API allows headers with a wildcard, and in the
        // browser standard a wildcard does not cover Authorization.
        headers: { 'X-API-Key': key, ...(json ? { 'Content-Type': 'application/json' } : {}), ...headers },
        body: json ? JSON.stringify(json) : form,
      });
      if (res.ok) return res.status === 204 ? null : res.json().catch(() => null);
      const err = new ApiError(res.status, await res.json().catch(() => null));
      const again = (res.status === 429 && err.code === 'rate_limited') || (res.status >= 500 && method === 'GET');
      if (!again || attempt >= 3) throw err;
      await sleep((Number(res.headers.get('Retry-After')) || 2 ** attempt) * 1000, signal);
    }
  }

  async function wait(path, done, signal, onStatus) {
    for (;;) {
      const r = await call('GET', path, { signal });
      onStatus?.(r.status);
      if (done.includes(r.status)) return r;
      if (['failed', 'rejected', 'canceled'].includes(r.status)) {
        throw new ApiError(422, { error: r.error || { message: `The job was ${r.status}.` } });
      }
      await sleep(pollMs, signal);
    }
  }

  const create = (path, json, signal) =>
    call('POST', path, { json, signal, headers: { 'Idempotency-Key': crypto.randomUUID() } });

  return {
    /**
     * Video in, one reading per model out, in the same order. One upload serves all models.
     * A model that fails is left out; it is an error only when all of them fail.
     * The upload is deleted at the end, whatever happened.
     */
    async translate(file, { models = ['iris.5.view', 'iris.5.gaze'], signal, onStep = () => {} } = {}) {
      onStep('upload');
      const form = new FormData();
      form.append('purpose', 'input'); // must come before the file
      form.append('file', file, file.name || 'video.mp4');
      const up = await call('POST', '/files', { form, signal });
      try {
        await wait(`/files/${up.id}`, ['ready'], signal);
        onStep('read');
        const all = await Promise.allSettled(models.map(async (model) => {
          const job = await create('/sign/translations', { model, input: { file_id: up.id } }, signal);
          return wait(`/sign/translations/${job.id}`, ['completed'], signal);
        }));
        const good = all.filter((r) => r.status === 'fulfilled').map((r) => r.value);
        if (!good.length) throw all[0].reason;
        return good;
      } finally {
        await call('DELETE', `/files/${up.id}`).catch(() => {});
      }
    },
    /** English in, signing avatar video out. */
    async sign(text, { model = 'slg.3.md', avatar = 'default-female', signal } = {}) {
      const job = await create('/sign/generations', { model, avatar, input: { text } }, signal);
      return wait(`/sign/generations/${job.id}`, ['completed'], signal);
    },
  };
}
