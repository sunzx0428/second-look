// Shows which models this key can use and what has been used. Never prints the key.
process.loadEnvFile(new URL('../.env', import.meta.url));
const get = async (p) => {
  const r = await fetch('https://api.sign-speak.com/v1' + p, { headers: { Authorization: `Bearer ${process.env.SIGN_SPEAK_API_KEY}` } });
  return [r.status, await r.json().catch(() => null)];
};
const [[ms, models], [us, usage], [as, avatars]] = await Promise.all([get('/models'), get('/usage?start_time=' + (Math.floor(Date.now() / 1000) - 14 * 86400)), get('/avatars')]);
console.log('models', ms, models?.data?.map((m) => `${m.id}(${m.status ?? ''})`).join(' ') ?? models);
console.log('avatars', as, avatars?.data?.map((a) => a.id).join(' ') ?? avatars);
console.log('usage', us, JSON.stringify(usage).slice(0, 1500));
