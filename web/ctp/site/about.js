const b = document.getElementById('forget'), said = document.getElementById('said'); let sure = false;
b.addEventListener('click', async () => {
  if (!sure) { sure = true; b.textContent = 'Tap again to delete for good'; return; } b.disabled = true;
  try { const r = await fetch('/api/forget', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); if (!r.ok) throw r.status; localStorage.removeItem('todays-ctp'); said.textContent = 'Deleted.'; b.hidden = true; } catch { said.textContent = 'That did not work. Please try again.'; b.disabled = false; }
});
