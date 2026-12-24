// The daily reminder: asks this browser for a place to send it, and tells the server which hour
const post = async b => { const r = await fetch('api/remind', { signal: AbortSignal.timeout(12000), method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }); if (!r.ok) throw Error(r.status); };
export const can = 'serviceWorker' in navigator && 'PushManager' in self && 'Notification' in self && self === self.top, apple = /iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
export const needsHome = !can && apple && !navigator.standalone;   // iPhones only allow it for games added to the Home Screen
const mine = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
export const isOn = async () => { try { return can && Notification.permission === 'granted' && !!await mine(); } catch { return false; } };
export async function on(hour) {
  if (await Notification.requestPermission() !== 'granted') throw Error('denied'); let s = await mine();
  if (!s) { const { key } = await (await fetch('api/remind')).json(); await navigator.serviceWorker.register('push.js'); s = await (await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); }
  await post({ endpoint: s.endpoint, hour, zone: Intl.DateTimeFormat().resolvedOptions().timeZone });
}
export async function off() { const s = await mine(); if (!s) return; await post({ endpoint: s.endpoint, off: true }); await s.unsubscribe(); }
