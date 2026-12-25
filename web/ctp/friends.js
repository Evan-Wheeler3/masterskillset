// Friends: groups that see each other's scores every day. Joined by link, and kept by the server in site/groups.js
const $ = id => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
async function call(path, body) { const r = await fetch(`api/${path}`, { signal: AbortSignal.timeout(12000), ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }), d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(d.error || r.status), { status: r.status }); return d; }
const said = e => e.message === 'full' ? 'That group is full, or you are in 10 groups already.' : e.message === 'enough' ? 'You are in 10 groups already.' : e.message === 'no group' || e.message === 'code' ? 'That group is no longer there.' : e.status === 422 || e.message === 'name' ? 'Please pick a different name.' : e.status === 429 ? 'Too many tries. Wait a minute and try again.' : 'That did not work. Please try again.';
// o: day, name() is the player's own name, row(r) draws one score, named() is called when they have just picked a name
export function friends(o) {
  let groups = null, bad = false, week = false; const say = t => { $('palsSaid').textContent = t; };
  async function send(g, b) { const url = `${location.origin}/?g=${g.code}`, text = `Join ${g.name} on Daily CTP. One hole, one throw, every day.`; try { if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ text, url }); } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(`${text} ${url}`); b.textContent = 'Link copied'; } catch { b.textContent = url; } }
  function draw() {
    $('beginMe').hidden = !!o.name(); $('beginLead').textContent = groups?.length ? 'Start another group' : 'Play with friends'; $('beginText').hidden = !!groups?.length;
    $('span').hidden = !groups?.length; $('spanDay').setAttribute('aria-pressed', !week); $('spanWeek').setAttribute('aria-pressed', week); $('points').hidden = !week || !groups?.length;
    $('groups').replaceChildren(...(groups || []).map(g => {
      const s = el('section', 'crew'), list = el('ol', 'list'), acts = el('div', 'crewActs'), ask = el('button', 'dark', 'Invite friends'), go = el('button', 'alt', 'Leave'); list.append(...(week ? g.week.map(o.week) : g.rows.map(o.row))); let sure = false;
      ask.addEventListener('click', () => send(g, ask)); go.addEventListener('click', async () => { if (!sure) { sure = true; go.textContent = 'Tap again to leave'; return; } go.disabled = true; try { ({ groups } = await call('group/leave', { day: o.day, code: g.code })); draw(); } catch (e) { say(said(e)); go.disabled = false; } });
      acts.append(ask, go); s.append(el('h3', '', g.name)); if (week && g.last) s.append(el('p', 'won', `Last week: ${g.last.names.slice(0, 3).join(' and ')} won with ${g.last.points} points`)); s.append(list, acts); return s;
    })); if (!groups) say(bad ? 'Your groups can\u2019t be reached right now.' : 'Loading your groups');
  }
  for (const [id, v] of [['spanDay', false], ['spanWeek', true]]) $(id).addEventListener('click', () => { week = v; draw(); });
  async function load() { try { ({ groups } = await call(`groups?day=${o.day}`)); bad = false; say(''); } catch { bad = true; } draw(); }
  const mine = id => { const v = $(id).value.trim(); if (!o.name() && !v) { $(id).focus(); return null; } return { day: o.day, ...(!o.name() && { name: v }) }; };
  $('begin').addEventListener('submit', async e => {
    e.preventDefault(); const b = mine('beginMe'), title = $('beginName').value.trim(); if (!b) return; if (!title) return $('beginName').focus(); $('beginGo').disabled = true; say('');
    try { ({ groups } = await call('group/start', { ...b, title })); $('beginName').value = ''; $('beginName').blur(); if (b.name) o.named(); draw(); say('Group started. Now invite your friends.'); } catch (e) { say(said(e)); } $('beginGo').disabled = false;
  });
  // Someone opened an invitation
  async function invited(code) {
    let g; try { g = await call(`group?code=${encodeURIComponent(code)}`); } catch (e) { if (e.status !== 404 && e.status !== 400) return; g = null; }
    if (g?.in) return; $('inviteTitle').textContent = g ? `Join ${g.name}?` : 'This invitation has ended'; $('inviteText').textContent = g ? `${g.players} ${g.players === 1 ? 'player' : 'players'} so far. You will see each other\u2019s name and score every day.` : 'The group is no longer there. You can still play today\u2019s hole.'; $('inviteForm').hidden = !g; $('inviteMe').hidden = !!o.name(); $('inviteNo').textContent = g ? 'Not now' : 'OK'; $('inviteSaid').textContent = ''; $('invite').hidden = false;
    $('inviteForm').onsubmit = async e => { e.preventDefault(); const b = mine('inviteMe'); if (!b) return; $('inviteYes').disabled = true; try { ({ groups } = await call('group/join', { ...b, code })); if (b.name) o.named(); $('inviteMe').blur(); $('invite').hidden = true; draw(); o.joined?.(); } catch (e) { $('inviteSaid').textContent = said(e); } $('inviteYes').disabled = false; };
  }
  $('inviteNo').addEventListener('click', () => { $('invite').hidden = true; }); return { load, draw, invited };
}
