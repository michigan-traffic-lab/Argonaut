(() => {
  const root = document.getElementById('query-planning');
  if (!root) return;
  const $ = id => document.getElementById(`routing-${id}`);
  const listEl = $('query-list');
  let allItems = [];
  let activeIdx = 0;

  function select(index) {
    const item = allItems[index];
    if (!item) return;
    activeIdx = index;
    listEl.querySelectorAll('button').forEach((btn, i) => {
      btn.setAttribute('aria-pressed', String(i === index));
    });
    const isVisual = item.route === 'visual';
    $('selected-query').textContent = `“${item.query}”`;
    const modality = $('modality');
    modality.textContent = isVisual ? 'Visual appearance' : 'Spatial-temporal & map';
    modality.dataset.route = item.route;

    const cuesEl = $('cues');
    cuesEl.replaceChildren();
    (item.cues || []).forEach(text => {
      const chip = document.createElement('span');
      chip.className = 'evidence-cue';
      chip.textContent = text;
      cuesEl.append(chip);
    });
    $('evidence').textContent = item.evidence;

    $('referred').textContent = item.referredActor;
    const hasRelated = Boolean(item.relatedActor);
    $('related').textContent = hasRelated ? item.relatedActor : 'None';
    $('related-box').classList.toggle('is-empty', !hasRelated);

    $('path').textContent = isVisual ? 'Visual reasoning' : 'Symbolic matching';
    root.querySelectorAll('[data-routing-destination]').forEach(node => {
      node.classList.toggle('selected', node.dataset.routingDestination === item.route);
    });
    const jump = $('jump');
    if (jump) {
      jump.href = isVisual ? '#visual-walkthrough' : '#walkthrough';
      jump.textContent = isVisual
        ? 'Open full Visual Reasoning walkthrough ↓'
        : 'Open full Symbolic Matching walkthrough ↓';
    }
  }

  const jumpBtn = $('jump');
  if (jumpBtn) {
    jumpBtn.addEventListener('click', () => {
      const item = allItems[activeIdx];
      if (!item) return;
      window.dispatchEvent(new CustomEvent('argonaut:select-scenario', {
        detail: { pathway: item.route, id: item.id }
      }));
    });
  }

  fetch('assets/scenarios.json')
    .then(r => { if (!r.ok) throw Error(); return r.json(); })
    .then(data => {
      allItems = [
        ...data.symbolic.map(s => ({ ...s, route: 'symbolic' })),
        ...data.visual.map(v => ({ ...v, route: 'visual' }))
      ];
      listEl.replaceChildren();
      allItems.forEach((item, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = item.query;
        btn.dataset.routeTag = item.route;
        btn.setAttribute('aria-pressed', String(i === 0));
        btn.addEventListener('click', () => select(i));
        listEl.append(btn);
      });
      select(0);
      root.dataset.ready = 'true';
    })
    .catch(() => {
      $('status').textContent = 'Failed to load query examples.';
    });
})();
