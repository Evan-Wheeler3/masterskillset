const b = document.getElementById('forget'), said = document.getElementById('said'); let sure = false;
b.addEventListener('click', async () => {
  if (!sure) { sure = true; b.textContent = 'Tap again to delete for good'; return; } b.disabled = true;
  try { const r = await fetch('/api/forget', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); if (!r.ok) throw r.status; const { today } = await r.json(); localStorage.removeItem('todays-ctp'); said.textContent = today ? 'Deleted. Today\u2019s throw stays used, without your name, and is removed after the day ends.' : 'Deleted.'; b.hidden = true; } catch { said.textContent = 'That did not work. Please try again.'; b.disabled = false; }
});
