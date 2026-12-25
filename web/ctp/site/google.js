// Sign in with Google. Only an id number is asked for, never an email, name or picture, and it is kept scrambled.
// Off until two secrets are set on the Worker: GOOGLE_ID and GOOGLE_SECRET
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''), sha = async s => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), fresh = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const JAR = 'ctpg', jar = (url, v, age) => `${JAR}=${v}; Path=/api/google; Max-Age=${age}; HttpOnly; SameSite=Lax${url.protocol === 'https:' ? '; Secure' : ''}`;
export const ready = (env, url) => !!(env.GOOGLE_ID && env.GOOGLE_SECRET) && ['dailyctp.com', 'localhost'].includes(url.hostname), clear = url => jar(url, '', 0);
const back = url => `${url.origin}/api/google/back`;
// Where to send the browser. The cookie ties the answer to the browser that asked, and remembers what for
export async function leave(env, url, how) {
  const state = fresh(), proof = fresh(), q = new URLSearchParams({ client_id: env.GOOGLE_ID, response_type: 'code', scope: 'openid', redirect_uri: back(url), state, nonce: await sha(state), code_challenge: await sha(proof), code_challenge_method: 'S256', prompt: 'select_account' });
  return { to: `https://accounts.google.com/o/oauth2/v2/auth?${q}`, cookie: jar(url, `${state}.${proof}.${how}`, 600) };
}
// Who Google says it is, or null. The answer comes straight from Google over a connection only the holder of the secret can use
export async function answer(req, env, url) {
  const m = (req.headers.get('cookie') || '').match(/(?:^|;\s*)ctpg=([\w-]{43})\.([\w-]{43})\.(enter|mine|link)(?:;|$)/), code = url.searchParams.get('code'); if (!m || !code || url.searchParams.get('state') !== m[1]) return null;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', signal: AbortSignal.timeout(10000), headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: env.GOOGLE_ID, client_secret: env.GOOGLE_SECRET, redirect_uri: back(url), grant_type: 'authorization_code', code_verifier: m[2] }) });
  if (!r.ok) { console.error(JSON.stringify({ google: r.status, error: (await r.json().catch(() => ({}))).error })); return null; }
  const t = (await r.json()).id_token, c = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0))));
  if (!['https://accounts.google.com', 'accounts.google.com'].includes(c.iss) || c.aud !== env.GOOGLE_ID || !(c.exp * 1000 > Date.now()) || c.nonce !== await sha(m[1]) || typeof c.sub !== 'string' || !c.sub) return null;
  return { id: await sha(`google ${c.sub}`), how: m[3] };
}
