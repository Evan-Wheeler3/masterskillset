// Records a replay as a short video to send: the game's own picture, with the score written over it
const W = 720, H = 1280, BIG = '"Barlow Condensed", "Arial Narrow", sans-serif', KINDS = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm'];
export const kind = () => self.MediaRecorder && HTMLCanvasElement.prototype.captureStream ? KINDS.find(k => MediaRecorder.isTypeSupported(k)) : undefined;
// from: the game's canvas. date: shown at the top. voice: the sound, if there is any
export function reel(from, date, voice) {
  const type = kind(); if (!type) return null; const c = document.createElement('canvas'), k = c.getContext('2d', { alpha: false }), parts = []; c.width = W; c.height = H; let rec;
  const shade = (y0, y1, a) => { const s = k.createLinearGradient(0, y0, 0, y1); s.addColorStop(0, a); s.addColorStop(1, a.replace(/[\d.]+\)$/, '0)')); k.fillStyle = s; k.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); };
  const word = (t, x, y, size, color, align = 'left', edge = 0) => { k.font = `700 ${size}px ${BIG}`; k.textAlign = align; if (edge) { k.lineJoin = 'round'; k.strokeStyle = '#0a1d14'; k.lineWidth = edge; k.strokeText(t, x, y + edge * .5); k.strokeText(t, x, y); } k.fillStyle = color; k.fillText(t, x, y); };
  // Called right after each picture is drawn. o: feet left to the pin, then the result
  const frame = o => {
    const s = Math.max(W / from.width, H / from.height), w = from.width * s, h = from.height * s; k.drawImage(from, (W - w) / 2, (H - h) / 2, w, h); shade(0, 230, 'rgb(12 52 92 / .75)'); word('Daily CTP', 40, 92, 68, '#fff'); word(date, W - 40, 88, 44, '#ffd23f', 'right');
    shade(H, H - (o.zone ? 460 : 260), 'rgb(6 36 22 / .8)'); if (o.zone) { word(o.zone, W / 2, H - 196, o.zone.length > 8 ? 124 : 160, o.color, 'center', 11); word(o.how, W / 2, H - 116, 58, '#fff', 'center'); } else word(`${o.feet} ft to the pin`, W / 2, H - 116, 58, '#fff', 'center'); word('dailyctp.com', W / 2, H - 44, 38, '#ffd23f', 'center');
  };
  const start = () => { try { const s = c.captureStream(30); if (voice) s.addTrack(voice); rec = new MediaRecorder(s, { mimeType: type, videoBitsPerSecond: 5e6 }); rec.ondataavailable = e => e.data.size && parts.push(e.data); rec.start(1000); } catch (e) { console.warn(e); rec = null; } };
  const stop = () => new Promise(yes => { if (!rec || rec.state === 'inactive') return yes(null); rec.onstop = () => { const t = type.split(';')[0]; yes(parts.length ? new File(parts, `daily-ctp.${t.split('/')[1]}`, { type: t }) : null); }; rec.stop(); rec.stream.getVideoTracks().forEach(t => t.stop()); });
  return { frame, start, stop };
}
