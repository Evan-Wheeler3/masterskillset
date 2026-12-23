const b = document.getElementById('own'), said = document.getElementById('said'), key = location.hash.slice(1);
if (!key) { b.hidden = true; said.textContent = 'This page needs the full private link.'; }
b.addEventListener('click', async () => {
  b.disabled = true; try { const r = await fetch('/api/owner', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key }) }); if (r.status === 403) { said.textContent = 'This link has already been used.'; return; } if (!r.ok) throw r.status; b.hidden = true; history.replaceState(null, '', location.pathname); said.textContent = 'Done. Go back to the game and open your result to see Throw again.'; } catch { said.textContent = 'That did not work. Please try again.'; b.disabled = false; }
});
