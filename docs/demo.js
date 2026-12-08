(() => {
  const stage = document.querySelector('#demo-stage');
  if (!stage) return;
  const cloud = stage.querySelector('.demo-cloud');
  const chipsEl = stage.querySelector('#demo-chips');
  const run = stage.querySelector('.demo-run');
  const queryText = stage.querySelector('#demo-query-text');
  const panel = stage.querySelector('#demo-panel');
  const rail = [...stage.querySelectorAll('.demo-rail li')];
  const skipBtn = stage.querySelector('#demo-skip');
  const backBtn = stage.querySelector('#demo-back');
  const shuffleBtn = stage.querySelector('#demo-shuffle');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LOGS = 150;
  const ROUTES = {
    symbolic: { name: 'Symbolic matching', sub: '3D tracks + HD map', color: '#7fc25a' },
    visual: { name: 'Visual reasoning', sub: 'Ring-camera video', color: '#f0a265' },
  };

  let queries = [];
  let shown = [];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // A random draw of queries, split between the pathways in proportion to the pool.
  function sample() {
    const n = window.matchMedia('(max-width: 700px)').matches ? 6 : 10;
    const vis = shuffle(queries.filter(q => q.route === 'visual' && !shown.includes(q)));
    const sym = shuffle(queries.filter(q => q.route === 'symbolic' && !shown.includes(q)));
    const share = queries.filter(q => q.route === 'visual').length / queries.length;
    const nv = Math.min(vis.length, Math.round(n * share));
    let pick = [...vis.slice(0, nv), ...sym.slice(0, n - nv)];
    if (pick.length < n) pick = pick.concat(shuffle(queries.filter(q => !pick.includes(q))).slice(0, n - pick.length));
    return shuffle(pick);
  }
  let token = 0;          // invalidates pending timers when the user restarts or skips
  let current = null;
  let runHits = new Set();  // which log tiles light up in the search step for the current run

  const wait = (ms, t) => new Promise((resolve, reject) => {
    if (reduce) ms = Math.min(ms, 250);
    const id = setTimeout(() => (t === token ? resolve() : reject(new Error('cancelled'))), ms);
    if (t !== token) { clearTimeout(id); reject(new Error('cancelled')); }
  });
  const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // The active step's bar fills once, left to right, over that step's duration (ms).
  function setRail(i, ms = 300) {
    rail.forEach((li, k) => {
      li.style.setProperty('--d', k === i ? `${reduce ? 0 : ms}ms` : '0.3s');
      li.classList.toggle('is-done', k < i);
      li.classList.toggle('is-active', k === i);
    });
    setViewing(Math.min(i, rail.length - 1));
  }
  function setViewing(i) {
    rail.forEach((li, k) => {
      li.classList.toggle('is-viewing', k === i);
      const b = li.querySelector('button');
      if (k === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
  }

  function buildChips(list = shown) {
    shown = list;
    chipsEl.innerHTML = '';
    list.forEach((q, k) => {
      const b = el('button', 'demo-chip');
      b.type = 'button';
      b.textContent = q.query;
      const r = (a, z) => (a + Math.random() * (z - a)).toFixed(1);
      b.style.setProperty('--dx', `${r(-9, 9)}px`);
      b.style.setProperty('--dy', `${r(-11, -4)}px`);
      b.style.setProperty('--dur', `${r(3.8, 6.5)}s`);
      b.style.setProperty('--delay', `${r(-6, 0)}s`);
      b.style.setProperty('--in-delay', `${(k * 0.05).toFixed(2)}s`);
      b.addEventListener('click', () => start(q));
      chipsEl.append(b);
    });
  }

  async function typeQuery(text, t) {
    queryText.textContent = '';
    const caret = el('span', 'demo-caret');
    queryText.after(caret);
    try {
      const step = reduce ? 0 : Math.max(10, Math.min(28, 900 / text.length));
      for (let i = 1; i <= text.length; i++) {
        if (t !== token) return;
        queryText.textContent = text.slice(0, i);
        if (step) await new Promise(r => setTimeout(r, step));
      }
      queryText.textContent = text;
    } finally { caret.remove(); }
  }

  function showRouting(q) {
    panel.innerHTML = '';
    const r = q.route;
    const other = r === 'symbolic' ? 'visual' : 'symbolic';
    const nodeX = { symbolic: 190, visual: 570 };
    const curve = x => `M380 64 C380 118 ${x} 100 ${x} 152`;
    const node = (k, cls) => `
      <g class="node ${k} ${cls}" transform="translate(${nodeX[k] - 135} 152)">
        <rect width="270" height="66" rx="12"></rect>
        <text x="135" y="29">${ROUTES[k].name}</text>
        <text class="sub" x="135" y="50">${ROUTES[k].sub}</text>
      </g>`;
    const wrap = el('div', 'demo-step demo-route');
    wrap.innerHTML = `
      <svg viewBox="0 0 760 230" role="img" aria-label="Query routed to ${ROUTES[r].name}">
        <path class="path" d="${curve(nodeX.symbolic)}"></path>
        <path class="path" d="${curve(nodeX.visual)}"></path>
        <path class="flow" d="${curve(nodeX[r])}" stroke="${ROUTES[r].color}"></path>
        <g class="node planner" transform="translate(270 6)">
          <rect width="220" height="58" rx="29"></rect>
          <text x="110" y="35">LLM query planner</text>
        </g>
        ${node(r, 'win')}${node(other, 'dim')}
      </svg>
      <p class="demo-evidence">Routed to <b class="${r}-c">${ROUTES[r].name}</b>: ${esc(q.evidence)}</p>`;
    panel.append(wrap);
    requestAnimationFrame(() => wrap.classList.add('is-chosen'));
  }

  async function showSearch(q, t, instant = false) {
    panel.innerHTML = '';
    const wrap = el('div', 'demo-step demo-search');
    const grid = el('div', 'demo-logs');
    grid.setAttribute('aria-hidden', 'true');
    const cells = Array.from({ length: LOGS }, () => grid.appendChild(el('div', 'demo-log')));
    const how = q.route === 'symbolic'
      ? 'Evaluating composed atomic functions over 3D tracks and HD maps'
      : 'Evaluating 5-second sliding camera windows with a VLM';
    const meta = el('div', 'demo-scan-meta', `<span>Logs scanned</span><strong id="demo-count">0 / ${LOGS}</strong><div class="how ${q.route}">${how}</div>`);
    wrap.append(grid, meta);
    panel.append(wrap);
    const count = meta.querySelector('#demo-count');
    const hits = runHits;
    const total = reduce || instant ? 1 : 2200;
    const t0 = performance.now();
    await new Promise((resolve, reject) => {
      const tick = now => {
        if (t !== token) return reject(new Error('cancelled'));
        const p = Math.min(1, (now - t0) / total);
        const upto = Math.floor(p * LOGS);
        for (let i = 0; i < upto; i++) {
          cells[i].classList.add(hits.has(i) ? 'hit' : 'seen');
        }
        count.textContent = `${upto} / ${LOGS}`;
        p < 1 ? requestAnimationFrame(tick) : resolve();
      };
      requestAnimationFrame(tick);
    });
  }

  function showResult(q) {
    panel.innerHTML = '';
    const multi = q.matches.length > 1;
    const wrap = el('div', `demo-step demo-result${multi ? '' : ' single'}`);
    const left = el('div');
    const player = el('div', 'demo-player');
    const video = el('video');
    Object.assign(video, { muted: true, loop: true, playsInline: true, autoplay: true, controls: true });
    video.setAttribute('aria-label', `Retrieved scenario for: ${q.query}`);
    const badge = el('div', 'demo-badge');
    player.append(video, badge);
    const cap = el('p', 'demo-result-caption');
    left.append(player, cap);
    wrap.append(left);

    const thumbs = [];
    const select = i => {
      const m = q.matches[i];
      video.poster = m.poster;
      video.src = m.video;
      video.play().catch(() => {});
      badge.innerHTML = `<span class="r-${q.route}">${ROUTES[q.route].name}</span><span>${esc(m.camera)}</span>${multi ? `<span>Match ${i + 1} of ${q.matches.length}</span>` : ''}`;
      cap.innerHTML = `Retrieved match for <strong>“${esc(q.query)}”</strong>.` + (q.noBoxes ? '' : ` Green boxes highlight the matched 3D actor tracks in the ${esc(m.camera)} view.`);
      thumbs.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    };
    if (multi) {
      const side = el('div', 'demo-thumbs');
      side.append(el('h4', null, `${q.matches.length} matched logs`));
      q.matches.forEach((m, i) => {
        const b = el('button', 'demo-thumb');
        b.type = 'button';
        b.style.animationDelay = `${0.2 + i * 0.12}s`;
        b.innerHTML = `<img src="${m.poster}" alt=""><span>Match ${i + 1} · ${esc(m.camera)}</span>`;
        b.addEventListener('click', () => select(i));
        thumbs.push(b);
        side.append(b);
      });
      wrap.append(side);
    }
    panel.append(wrap);
    const again = el('div', 'demo-again');
    const btn = el('button', null, '↺ Try another query');
    btn.type = 'button';
    btn.addEventListener('click', reset);
    again.append(btn);
    panel.append(again);
    select(0);
  }

  async function start(q) {
    const t = ++token;
    current = q;
    runHits = new Set();
    while (runHits.size < q.matches.length) runHits.add(Math.floor(LOGS * (0.15 + 0.75 * Math.random())));
    cloud.classList.add('is-leaving');
    await new Promise(r => setTimeout(r, reduce ? 0 : 380));
    if (t !== token) return;
    cloud.hidden = true;
    run.hidden = false;
    skipBtn.hidden = false;
    panel.innerHTML = '';
    rail.forEach(li => { li.style.setProperty('--d', '0s'); li.classList.remove('is-done', 'is-active'); });
    void run.offsetWidth;
    const typeMs = Math.max(10, Math.min(28, 900 / q.query.length)) * q.query.length;
    const routeMs = Math.round(2300 + q.evidence.length * 14);
    setRail(0, typeMs + routeMs);
    try {
      await typeQuery(q.query, t);
      if (t !== token) return;
      showRouting(q);
      await wait(routeMs, t);
      setRail(1, 2700);
      await showSearch(q, t);
      await wait(500, t);
    } catch (e) {
      return;
    }
    finish(q);
  }

  function finish(q) {
    setRail(rail.length);
    skipBtn.hidden = true;
    queryText.textContent = q.query;
    showResult(q);
  }

  function reset() {
    token++;
    current = null;
    panel.querySelectorAll('video').forEach(v => v.pause());
    panel.innerHTML = '';
    run.hidden = true;
    cloud.hidden = false;
    cloud.classList.remove('is-leaving');
    buildChips();
    chipsEl.querySelector('button')?.focus({ preventScroll: true });
  }

  shuffleBtn.addEventListener('click', () => {
    const old = [...chipsEl.children];
    old.forEach((c, k) => { c.style.transitionDelay = `${k * 15}ms`; c.classList.add('is-out'); });
    setTimeout(() => buildChips(sample()), reduce ? 0 : 320 + old.length * 15);
  });
  // Clicking a step stops the auto-play and shows that step in full.
  function goTo(i) {
    if (!current) return;
    token++;
    panel.querySelectorAll('video').forEach(v => v.pause());
    queryText.textContent = current.query;
    skipBtn.hidden = true;
    rail.forEach(li => { li.style.setProperty('--d', '0.3s'); li.classList.add('is-done'); li.classList.remove('is-active'); });
    setViewing(i);
    if (i === 0) showRouting(current);
    else if (i === 1) showSearch(current, token, true).catch(() => {});
    else showResult(current);
  }
  rail.forEach((li, i) => li.querySelector('button').addEventListener('click', () => goTo(i)));
  skipBtn.addEventListener('click', () => { if (!current) return; token++; finish(current); });
  backBtn.addEventListener('click', reset);

  fetch('assets/demo-queries.json')
    .then(r => r.json())
    .then(data => { queries = data; buildChips(sample()); })
    .catch(() => { chipsEl.textContent = 'Failed to load demo queries.'; });
})();
