// Accounts by passkey: the phone keeps the key and proves who it is by face, finger or screen lock. The server side is in site/worker.js
const un = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), to = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
export const able = () => !!self.PublicKeyCredential && self.isSecureContext && self === self.top;
async function post(path, body = {}) { const r = await fetch(`api/${/^(out|google)$/.test(path) ? '' : 'passkey/'}${path}`, { signal: AbortSignal.timeout(12000), method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (!r.ok) throw Object.assign(Error((await r.json().catch(() => ({}))).error || r.status), { status: r.status }); return r.json(); }
const list = l => (l || []).map(c => ({ ...c, id: un(c.id) }));
export async function create() {
  const o = await post('new'), c = await navigator.credentials.create({ publicKey: { ...o, challenge: un(o.challenge), user: { ...o.user, id: un(o.user.id) }, excludeCredentials: list(o.excludeCredentials) } }), r = c.response;
  await post('save', { id: c.id, rawId: to(c.rawId), type: c.type, clientExtensionResults: {}, response: { clientDataJSON: to(r.clientDataJSON), attestationObject: to(r.attestationObject), transports: r.getTransports?.() || [] } });
}
export async function enter(mine) {
  const o = await post('ask'), c = await navigator.credentials.get({ publicKey: { ...o, challenge: un(o.challenge), allowCredentials: list(o.allowCredentials) } }), r = c.response;
  await post('enter', { mine, id: c.id, rawId: to(c.rawId), type: c.type, clientExtensionResults: {}, response: { clientDataJSON: to(r.clientDataJSON), authenticatorData: to(r.authenticatorData), signature: to(r.signature), userHandle: r.userHandle ? to(r.userHandle) : undefined } });
}
export const out = () => post('out');
// Apps like Instagram open links in a window of their own, where Google does not allow signing in
export const boxed = () => /Instagram|FBAN|FBAV|FB_IAB|Snapchat|TikTok|musical_ly|BytedanceWebview|LinkedInApp/i.test(navigator.userAgent);
export async function google(how) { location.assign((await post('google', { how })).to); }
