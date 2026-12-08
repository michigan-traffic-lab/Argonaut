(() => {
  const root = document.getElementById('visual-player');
  if (!root) return;
  const $ = id => document.getElementById(`visual-${id}`);
  const scenarioBar = $('scenario-bar');
  const steps = [...root.querySelectorAll('[data-vstep]')];
  const video = $('video');

  let scenarios = [];
  let coneDetails = null;
  let currentScenario = null;
  let stage = 0;

  const titles = [
    'Visual query plan',
    'Sliding 5-second camera windows',
    'Event detection',
    'Grounded result'
  ];
  const descriptions = [
    'Selects the target camera scope and candidate actor classes.',
    'Divides the selected camera streams into 5-second windows with a 1-second stride.',
    'Evaluates each video window with a VLM to localize when the event occurs.',
    'Projects candidate 3D tracks onto matched frames to select participating actors.'
  ];

  const cameraName = name => name.replace('ring_', '').replaceAll('_', ' ');
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };

  function buildSlidingSvg(sc, showPositives) {
    const total = 15, span = 5, count = 11;
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 440 236');
    svg.setAttribute('class', 'sliding-window-svg');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Sliding 5-second windows with 1-second stride.');
    const addSvg = (tag, attrs, text) => {
      const node = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
      if (text !== undefined) node.textContent = text;
      svg.append(node);
    };
    const left = 48, width = 372, x = t => left + (t / total) * width;
    [0, 5, 10, total].forEach(t => {
      addSvg('line', { x1: x(t), y1: 22, x2: x(t), y2: 204, stroke: '#e2e8ef', 'stroke-width': 1 });
      addSvg('text', { x: x(t), y: 15, 'text-anchor': 'middle', fill: '#556575', 'font-size': 13 }, `${t} s`);
    });
    for (let w = 0; w < count; w++) {
      const y = 30 + w * 15.5;
      const isHighlight = showPositives && sc.highlightWindow === w;
      const isPositive = showPositives && Array.isArray(sc.activeWindows) && sc.activeWindows.includes(w);
      addSvg('text', {
        x: left - 10, y: y + 9.5, 'text-anchor': 'end',
        fill: isHighlight ? '#205a91' : isPositive ? '#2d6a4f' : '#6c7c8c',
        'font-size': 12.5, 'font-weight': (isHighlight || isPositive) ? 700 : 400
      }, `W${w}`);
      addSvg('rect', {
        x: x(w), y, width: (span / total) * width, height: isHighlight ? 12 : 9, rx: 2,
        fill: isHighlight ? '#205a91' : isPositive ? '#67a983' : '#d5e0ea'
      });
      if (isHighlight) {
        addSvg('text', {
          x: x(w + span / 2), y: y + 9.5, 'text-anchor': 'middle',
          fill: '#ffffff', 'font-size': 10.5, 'font-weight': 700
        }, `${w}–${w + span} s`);
      }
    }
    const footerText = !showPositives
      ? `Each bar spans ${span} s (${sc.scope.toLowerCase()})`
      : Array.isArray(sc.activeWindows)
        ? `Positive windows: ${sc.activeWindows.map(w => `W${w}`).join(', ')}`
        : 'Positive window detected';
    addSvg('text', { x: left, y: 226, fill: '#4f5e6d', 'font-size': 13 }, footerText);
    return svg;
  }

  function renderStage() {
    if (!currentScenario) return;
    video.pause();
    root.dataset.vstage = stage;
    steps.forEach((button, i) => {
      button.classList.toggle('done', i < stage);
      if (i === stage) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });

    $('heading').textContent = titles[stage];
    $('description').textContent = descriptions[stage];
    $('query').textContent = `“${currentScenario.query}”`;
    $('plan-scope').textContent = currentScenario.scope;
    $('plan-scope-reason').textContent = currentScenario.scopeRule;
    $('plan-actors').textContent = currentScenario.targetActors;

    $('detail').replaceChildren();
    $('plan').hidden = stage !== 0;
    $('cameras').hidden = !(stage === 1 && currentScenario.hasFullRingGrid);
    $('preview-box').hidden = !(stage === 1 && !currentScenario.hasFullRingGrid);
    $('footage').hidden = stage !== 2 && stage !== 3;

    if (stage === 1) {
      $('detail').append(buildSlidingSvg(currentScenario, false));
      if (currentScenario.hasFullRingGrid && coneDetails) {
        $('cameras').replaceChildren();
        coneDetails.window.cameras.forEach(camera => {
          const fig = el('figure', undefined, 'visual-camera');
          const img = el('img');
          img.src = `assets/visual-demo/${camera}.jpg`;
          img.alt = `${cameraName(camera)} camera frame`;
          const cap = el('figcaption');
          cap.append(el('span', cameraName(camera)));
          fig.append(img, cap);
          $('cameras').append(fig);
        });
      } else {
        $('preview-img').src = currentScenario.rawPoster || currentScenario.poster;
        $('preview-img').alt = `Unmodified camera preview for ${currentScenario.query}`;
      }
      $('media-title').textContent = currentScenario.hasFullRingGrid
        ? 'Ring cameras (raw)'
        : `Camera view · ${currentScenario.camera}`;
      $('caption').textContent = 'Raw ring-camera frames supplied to the VLM.';
    }

    if (stage === 2) {
      $('detail').append(buildSlidingSvg(currentScenario, true));
      const verdicts = el('div', undefined, 'camera-verdicts');
      currentScenario.positiveCameras.forEach(cam => {
        verdicts.append(el('span', `${cam}: YES`, 'verdict-yes'));
      });
      $('detail').append(verdicts);

      const rawSrc = currentScenario.rawVideo || currentScenario.video;
      const rawPoster = currentScenario.rawPoster || currentScenario.poster;
      if (video.dataset.source !== rawSrc) {
        video.dataset.source = rawSrc;
        video.poster = rawPoster;
        video.src = rawSrc;
        video.load();
      }
      $('media-title').textContent = `Raw camera clip · ${currentScenario.camera}`;
      $('caption').textContent = 'Raw 5-second video window evaluated by the VLM for event detection.';
    }

    if (stage === 3) {
      if (video.dataset.source !== currentScenario.video) {
        video.dataset.source = currentScenario.video;
        video.poster = currentScenario.poster;
        video.src = currentScenario.video;
        video.load();
      }
      $('media-title').textContent = `Grounded output · ${currentScenario.camera}`;
      $('caption').textContent = 'Matched 3D actor tracks highlighted in green.';
    }
  }

  function selectScenario(idOrIndex) {
    const idx = typeof idOrIndex === 'number'
      ? idOrIndex
      : Math.max(0, scenarios.findIndex(s => s.id === idOrIndex));
    currentScenario = scenarios[idx];
    [...scenarioBar.querySelectorAll('button')].forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === idx));
    });
    renderStage();
  }

  steps.forEach((button, i) => button.addEventListener('click', () => {
    stage = i;
    renderStage();
  }));

  window.addEventListener('argonaut:select-scenario', ev => {
    if (ev.detail && ev.detail.pathway === 'visual') {
      stage = 0;
      selectScenario(ev.detail.id);
    }
  });

  document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); });
  new IntersectionObserver(entries => { if (!entries[0].isIntersecting) video.pause(); }, { threshold: 0.05 }).observe(root);

  Promise.all([
    fetch('assets/scenarios.json').then(r => { if (!r.ok) throw Error(); return r.json(); }),
    fetch('assets/visual-demo/walkthrough.json').then(r => { if (!r.ok) throw Error(); return r.json(); })
  ])
    .then(([scData, wtData]) => {
      scenarios = scData.visual;
      coneDetails = wtData;
      scenarioBar.replaceChildren();
      scenarios.forEach((sc, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = sc.short;
        btn.setAttribute('aria-pressed', String(i === 0));
        btn.addEventListener('click', () => selectScenario(i));
        scenarioBar.append(btn);
      });
      selectScenario(0);
      root.dataset.ready = 'true';
      $('status').textContent = '';
    })
    .catch(() => {
      $('status').textContent = 'Failed to load visual walkthrough.';
    });
})();
