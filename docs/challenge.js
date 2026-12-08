(() => {
  const root = document.getElementById('challenge-bars');
  if (!root) return;
  const buttons = [...document.querySelectorAll('[data-metric]')];
  let rows;

  function render(metric) {
    const ordered = [...rows].sort((a, b) => b[metric] - a[metric]);
    root.replaceChildren();
    for (const row of ordered) {
      const line = document.createElement('div');
      line.className = 'challenge-bar-row' + (row.method === 'Argonaut' ? ' ours' : '');
      const label = document.createElement('span');
      label.className = 'challenge-method';
      label.textContent = row.method;
      const track = document.createElement('div');
      track.className = 'challenge-bar-track';
      track.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('div');
      fill.className = 'challenge-bar-fill';
      fill.style.width = `${row[metric]}%`;
      track.append(fill);
      const value = document.createElement('span');
      value.className = 'challenge-bar-value';
      value.textContent = row[metric].toFixed(2);
      line.append(label, track, value);
      root.append(line);
    }
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.metric === metric)));
    const name = buttons.find(b => b.dataset.metric === metric).textContent;
    root.setAttribute('aria-label', `Reported ${name} comparison`);
    const st = document.getElementById('challenge-chart-status');
    if (st) st.textContent = '';
  }

  buttons.forEach(b => b.addEventListener('click', () => { if (rows) render(b.dataset.metric); }));
  fetch('assets/challenge-results.json')
    .then(r => { if (!r.ok) throw Error(); return r.json(); })
    .then(data => { rows = data.rows; render('log'); })
    .catch(() => {
      const st = document.getElementById('challenge-chart-status');
      if (st) st.textContent = 'Failed to load leaderboard data.';
    });
})();
