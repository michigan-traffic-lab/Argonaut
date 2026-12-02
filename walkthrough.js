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
  const reviewVerdict = player.querySelector('#review-verdict');
  const videos = [video, fullBev, maskedBev];
  const stageButtons = [...player.querySelectorAll('[data-step]')];
  const bevStageBtn = player.querySelector('[data-step="2"]');
  const bevStopKey = player.querySelector('#bev-stop-key');
  const panels = [...player.querySelectorAll('[data-panel]')];

  let scenarios = [];
  let walkthroughMeta = null;
  let currentScenario = null;
  let currentStage = 0;
  let comparePlaying = false;

  const bevDur = () => (currentScenario && currentScenario.bevDuration) || (walkthroughMeta && walkthroughMeta.clip_duration) || 5.1;

  function pauseMedia() {
    videos.forEach(v => v.pause());
    comparePlaying = false;
    if (comparePlay) comparePlay.textContent = '▶ Play both';
  }

  function renderScenarioContent() {
    if (!currentScenario) return;
    player.querySelector('#symbolic-query-text').textContent = `“${currentScenario.query}”`;
    player.querySelector('#symbolic-plan-mode').hidden = true;
    if (bevStageBtn) {
      bevStageBtn.textContent = currentScenario.hasBevPair
        ? '03 · BEV verification'
        : '03 · BEV verification (not used)';
    }
    if (bevStopKey) bevStopKey.hidden = !currentScenario.hasStopSign;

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
      player.querySelector('#symbolic-result-mode').textContent = 'Not used';
    }
    player.querySelector('#symbolic-result-camera').textContent = currentScenario.camera;

    const timeline = player.querySelector('#symbolic-timeline-wrap');
    timeline.hidden = currentScenario.id !== 'jaywalking';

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
    pauseMedia();
    currentStage = index;
    const hasMedia = (index === 2 && currentScenario && currentScenario.hasBevPair) || index === 3;
    player.dataset.stage = index;
    player.classList.toggle('no-media', !hasMedia);
    player.querySelector('.demo-media').hidden = !hasMedia;
    panels.forEach((panel, i) => { panel.hidden = i !== index; });
    stageButtons.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });

    player.querySelector('#bev-comparison').hidden = !(index === 2 && currentScenario && currentScenario.hasBevPair);
    player.querySelector('.video-viewport').hidden = index !== 3;
    if (currentScenario) {
      player.querySelector('#media-title').textContent = index === 2
        ? 'Full BEV → Masked BEV'
        : currentScenario.bevRejected
          ? `Front camera · ${currentScenario.camera}`
          : `Grounded output · ${currentScenario.camera}`;
      player.querySelector('#media-caption').textContent = index === 3
        ? (currentScenario.bevRejected
            ? 'Unannotated scene after BEV rejection (0 actors returned).'
            : `Matched 3D tracks in ${currentScenario.camera}.`)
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
    selectStage(currentStage);
  }

  stageButtons.forEach((button, index) => button.addEventListener('click', () => selectStage(index)));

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

  video.addEventListener('timeupdate', () => {
    if (!walkthroughMeta) return;
    const playhead = player.querySelector('#event-playhead');
    if (playhead) playhead.style.left = `${Math.min(100, video.currentTime / walkthroughMeta.clip_duration * 100)}%`;
  });

  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseMedia(); });
  new IntersectionObserver(entries => { if (!entries[0].isIntersecting) pauseMedia(); }).observe(player);

  Promise.all([
    fetch('assets/scenarios.json').then(r => { if (!r.ok) throw Error(); return r.json(); }),
    fetch('assets/demo/walkthrough.json').then(r => { if (!r.ok) throw Error(); return r.json(); })
  ])
    .then(([scData, wtData]) => {
      scenarios = scData.symbolic;
      walkthroughMeta = wtData;
      player.querySelector('#match-duration').textContent = `${(wtData.match_end - wtData.match_start).toFixed(2)} s`;
      player.querySelector('#match-samples').textContent = wtData.matched_timestamps;
      player.querySelector('#clip-end-label').textContent = `${wtData.clip_duration.toFixed(1)} s`;
      const interval = player.querySelector('.event-interval');
      interval.style.left = `${wtData.match_start / wtData.clip_duration * 100}%`;
      interval.style.width = `${(wtData.match_end - wtData.match_start) / wtData.clip_duration * 100}%`;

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
      status.textContent = 'Symbolic walkthrough could not load.';
    });
})();
