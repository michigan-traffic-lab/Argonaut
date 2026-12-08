(() => {
  const player = document.querySelector('#demo-player');
  if (!player) return;

  const status = player.querySelector('#demo-status');
  const scenarioBar = document.querySelector('#symbolic-scenario-bar');
  const video = player.querySelector('#demo-video');
  const fullBev = player.querySelector('#bev-full-video');
  const maskedBev = player.querySelector('#bev-masked-video');
  const comparePlay = player.querySelector('#compare-play');
  const compareProgress = player.querySelector('#compare-progress');
  const compareClock = player.querySelector('#compare-clock');
  const reviewCard = player.querySelector('#bev-review-card');
  const reviewVerdict = player.querySelector('#review-verdict');
  const videos = [video, fullBev, maskedBev];
  const stageButtons = [...player.querySelectorAll('[data-step]')];
  const bevStageBtn = player.querySelector('[data-step="1"]');
  const bevLegend = player.querySelector('#bev-legend');
  const panels = [...player.querySelectorAll('[data-panel]')];

  let scenarios = [];
  let currentScenario = null;
  let currentStage = 0;
  let comparePlaying = false;

  const bevDur = () => (currentScenario && currentScenario.bevDuration) || 5.0;

  function pauseMedia() {
    videos.forEach(v => v.pause());
    comparePlaying = false;
    if (comparePlay) comparePlay.textContent = '▶ Play both';
  }

  function renderScenarioContent() {
    if (!currentScenario) return;
    player.querySelector('#symbolic-query-text').textContent = `“${currentScenario.query}”`;
    if (bevStageBtn) {
      bevStageBtn.disabled = !currentScenario.hasBevPair;
      bevStageBtn.textContent = currentScenario.hasBevPair
        ? '02 · BEV verification'
        : '02 · BEV verification (not required)';
    }
    if (bevLegend) {
      bevLegend.replaceChildren();
      (currentScenario.bevLegend || []).forEach(([swatch, text]) => {
        const item = document.createElement('span');
        const dot = document.createElement('i');
        dot.className = swatch;
        item.append(dot, document.createTextNode(text));
        bevLegend.append(item);
      });
    }

    const decomp = player.querySelector('#symbolic-decomposition');
    decomp.replaceChildren();
    currentScenario.planRows.forEach(([k, v]) => {
      const row = document.createElement('div');
      row.className = 'plan-row';
      const label = document.createElement('span');
      label.textContent = k;
      const val = document.createElement('code');
      val.textContent = v;
      row.append(label, val);
      decomp.append(row);
    });

    player.querySelector('#symbolic-exec-summary').textContent = currentScenario.execSummary;
    player.querySelector('#symbolic-bev-note').textContent = currentScenario.bevNote;

    if (currentScenario.bevRejected) {
      player.querySelector('#symbolic-result-mode').textContent = 'Rejected (0 actors)';
    } else if (currentScenario.hasBevPair) {
      player.querySelector('#symbolic-result-mode').textContent = 'Accepted';
    } else {
      player.querySelector('#symbolic-result-mode').textContent = 'Not required';
    }
    player.querySelector('#symbolic-result-camera').textContent = currentScenario.camera;

    if (reviewCard) reviewCard.hidden = !currentScenario.hasBevPair;

    if (currentScenario.hasBevPair) {
      const dur = bevDur();
      compareProgress.max = dur;
      compareProgress.value = 0;
      compareClock.textContent = `0.0 / ${dur.toFixed(1)} s`;
      player.querySelector('#review-text').textContent = currentScenario.bevResponse;
      reviewVerdict.textContent = currentScenario.bevVerdict;
      reviewVerdict.classList.toggle('rejected', Boolean(currentScenario.bevRejected));

      if (fullBev.dataset.src !== currentScenario.bevFull) {
        fullBev.dataset.src = currentScenario.bevFull;
        fullBev.src = currentScenario.bevFull;
        fullBev.poster = currentScenario.bevFullPoster;
        maskedBev.src = currentScenario.bevMasked;
        maskedBev.poster = currentScenario.bevMaskedPoster;
        fullBev.load();
        maskedBev.load();
      }
    }

    if (video.dataset.currentSrc !== currentScenario.video) {
      video.dataset.currentSrc = currentScenario.video;
      video.poster = currentScenario.poster;
      video.src = currentScenario.video;
      video.load();
    }
  }

  function selectStage(index) {
    if (index === 1 && (!currentScenario || !currentScenario.hasBevPair)) index = 0;
    pauseMedia();
    currentStage = index;
    player.dataset.stage = index;
    panels.forEach((panel, i) => { panel.hidden = i !== index; });
    stageButtons.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });

    const isBevStage = index === 1;
    player.querySelector('.media-heading').hidden = isBevStage;
    player.querySelector('#bev-comparison').hidden = !isBevStage;
    player.querySelector('.video-viewport').hidden = isBevStage;
    if (currentScenario) {
      player.querySelector('#media-title').textContent = isBevStage
        ? ''
        : currentScenario.bevRejected
          ? `Front camera · ${currentScenario.camera}`
          : `Grounded output · ${currentScenario.camera}`;
      player.querySelector('#media-caption').textContent = !isBevStage
        ? (currentScenario.bevRejected
            ? 'Candidate match rejected by BEV verification (no actors returned).'
            : `Matched 3D actor tracks in the ${currentScenario.camera} view.`)
        : '';
    }
  }

  function selectScenario(idOrIndex) {
    pauseMedia();
    const idx = typeof idOrIndex === 'number'
      ? idOrIndex
      : Math.max(0, scenarios.findIndex(s => s.id === idOrIndex));
    currentScenario = scenarios[idx];
    [...scenarioBar.querySelectorAll('button')].forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === idx));
    });
    renderScenarioContent();
    selectStage(currentScenario.hasBevPair ? currentStage : 0);
  }

  stageButtons.forEach((button, index) => button.addEventListener('click', () => {
    if (!button.disabled) selectStage(index);
  }));

  window.addEventListener('argonaut:select-scenario', ev => {
    if (ev.detail && ev.detail.pathway === 'symbolic') {
      selectScenario(ev.detail.id);
      selectStage(0);
    }
  });

  if (comparePlay) {
    comparePlay.addEventListener('click', () => {
      if (!currentScenario || !currentScenario.hasBevPair) return;
      if (comparePlaying) { pauseMedia(); return; }
      const dur = bevDur();
      if (fullBev.ended || fullBev.currentTime >= dur - 0.1) {
        fullBev.currentTime = 0;
        maskedBev.currentTime = 0;
      }
      comparePlaying = true;
      comparePlay.textContent = 'Ⅱ Pause both';
      Promise.all([fullBev.play(), maskedBev.play()]).catch(() => pauseMedia());
    });
  }

  if (compareProgress) {
    compareProgress.addEventListener('input', () => {
      pauseMedia();
      fullBev.currentTime = Number(compareProgress.value);
      maskedBev.currentTime = Number(compareProgress.value);
    });
  }

  fullBev.addEventListener('timeupdate', () => {
    const dur = bevDur();
    compareProgress.value = fullBev.currentTime;
    compareClock.textContent = `${fullBev.currentTime.toFixed(1)} / ${dur.toFixed(1)} s`;
    if (comparePlaying && maskedBev.readyState >= 2 && Math.abs(maskedBev.currentTime - fullBev.currentTime) > 0.15) {
      maskedBev.currentTime = fullBev.currentTime;
    }
  });
  fullBev.addEventListener('ended', pauseMedia);

  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseMedia(); });
  new IntersectionObserver(entries => { if (!entries[0].isIntersecting) pauseMedia(); }).observe(player);

  fetch('assets/scenarios.json')
    .then(r => { if (!r.ok) throw Error(); return r.json(); })
    .then(scData => {
      scenarios = scData.symbolic;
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
      selectStage(0);
      status.textContent = '';
      player.dataset.ready = 'true';
    })
    .catch(() => {
      status.textContent = 'Failed to load symbolic walkthrough.';
    });
})();
