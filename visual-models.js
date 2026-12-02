(() => {
  const svg = document.getElementById('model-chart');
  const legend = document.getElementById('model-legend');
  if (!svg || !legend) return;

  const ns = 'http://www.w3.org/2000/svg';
  const metrics = [
    ['temporal', 'HOTA-Temporal'],
    ['track', 'HOTA-Track'],
    ['timestamp', 'Timestamp BA'],
    ['log', 'Log BA']
  ];
  const add = (tag, attrs, text) => {
    const el = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    if (text !== undefined) el.textContent = text;
    svg.append(el);
    return el;
  };

  fetch('assets/visual-model-results.json')
    .then(r => { if (!r.ok) throw Error(); return r.json(); })
    .then(data => {
      const models = data.models;
      legend.replaceChildren();
      models.forEach(m => {
        const item = document.createElement('div');
        item.className = 'model-legend-item';
        const swatch = document.createElement('span');
        swatch.className = 'model-swatch';
        swatch.style.background = m.color;
        const logo = document.createElement('img');
        const brand = m.name.startsWith('Gemini') ? 'gemini-sparkle.svg'
          : m.name.startsWith('Claude') ? 'claude.svg'
          : m.name.startsWith('GPT') ? 'openai-blossom.svg' : 'qwen.png';
        logo.src = `assets/brands/${brand}`;
        logo.alt = '';
        logo.width = 20;
        logo.height = 20;
        const nameSpan = document.createElement('span');
        nameSpan.textContent = m.name;
        item.append(swatch, logo, nameSpan);
        legend.append(item);
      });

      const panels = [
        { left: 60, right: 450, min: 25, max: 50, step: 5, title: 'Actor grounding · HOTA', metrics: metrics.slice(0, 2) },
        { left: 550, right: 940, min: 65, max: 80, step: 5, title: 'Event retrieval · balanced accuracy', metrics: metrics.slice(2) }
      ];
      for (const panel of panels) {
        const y = value => 330 - (value - panel.min) / (panel.max - panel.min) * 250;
        add('text', { x: panel.left, y: 26, fill: '#2c3e50', 'font-size': 17, 'font-weight': 600 }, panel.title);
        add('text', { x: panel.left, y: 50, fill: '#5b6b7b', 'font-size': 14 }, `Axis: ${panel.min}–${panel.max}`);
        for (let tick = panel.min; tick <= panel.max; tick += panel.step) {
          add('line', { x1: panel.left, y1: y(tick), x2: panel.right, y2: y(tick), stroke: '#e1e7ee', 'stroke-width': 1 });
          add('text', { x: panel.left - 12, y: y(tick) + 5, 'text-anchor': 'end', fill: '#5b6b7b', 'font-size': 14 }, tick);
        }
        add('line', { x1: panel.left, y1: 80, x2: panel.left, y2: 330, stroke: '#a9b9c7', 'stroke-width': 1 });
        panel.metrics.forEach(([key, name], g) => {
          const base = panel.left + 20 + g * 195;
          models.forEach((model, i) => {
            const value = model[key];
            const barY = y(value);
            const bar = add('rect', {
              x: base + i * 30, y: barY, width: 24, height: 330 - barY, rx: 2,
              fill: model.color, role: 'img',
              'aria-label': `${model.name}, ${name}: ${value.toFixed(2)}`
            });
            const title = document.createElementNS(ns, 'title');
            title.textContent = `${model.name} · ${name}: ${value.toFixed(2)}`;
            bar.append(title);
          });
          add('text', { x: base + 72, y: 372, 'text-anchor': 'middle', fill: '#2c3e50', 'font-size': 16, 'font-weight': 600 }, `${name} ↑`);
        });
      }
    })
    .catch(() => {
      const error = document.createElement('p');
      error.setAttribute('role', 'alert');
      error.textContent = 'The chart could not load.';
      legend.after(error);
    });
})();
