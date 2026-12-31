// Room service for All Four. Two phones that know the same four-letter code each hold a web socket here, and what one
// sends goes to the other side of the room. Nothing is stored or logged. Address: /r/CODE/h for the host, /r/CODE/g for guests.
import { DurableObject } from 'cloudflare:workers';
const SITE = /^(https:\/\/evan-wheeler3\.github\.io|http:\/\/localhost:\d+)$/;
export default {
  async fetch(req, env) {
    const m = new URL(req.url).pathname.match(/^\/r\/([A-Z]{4})\/([hg])$/);
    if (!m) return new Response('All Four rooms', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Web socket only', { status: 426 });
    if (!SITE.test(req.headers.get('Origin') || '')) return new Response('Not allowed', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
  },
};
export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rate = new Map(); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'q')); }
  async fetch(req) {
    const side = req.url.endsWith('/h') ? 'h' : 'g', old = this.ctx.getWebSockets(side);
    if (old.length >= 8) { try { old[0].close(1000, 'replaced'); } catch { } }
    const [mine, yours] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(yours, [side]);
    return new Response(null, { status: 101, webSocket: mine });
  }
  webSocketMessage(ws, text) {
    if (typeof text !== 'string' || text.length > 12000) return;
    const s = Math.floor(Date.now() / 1000), r = this.rate.get(ws); if (!r || r.s !== s) this.rate.set(ws, { s, n: 1 }); else if (++r.n > 80) return;
    const to = this.ctx.getTags(ws)[0] === 'h' ? 'g' : 'h'; for (const o of this.ctx.getWebSockets(to)) try { o.send(text); } catch { }
  }
  webSocketClose(ws) { this.rate.delete(ws); try { ws.close(); } catch { } }
  webSocketError(ws) { this.rate.delete(ws); }
}
