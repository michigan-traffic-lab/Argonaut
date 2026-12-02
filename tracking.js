(() => {
  const root = document.getElementById('tracking-player');
  if (!root) return;
  const $ = id => document.getElementById(`tracking-${id}`);
  const videos = [...root.querySelectorAll('video')];
  let ready = false, playing = false, generation = 0;

  const format = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const duration = () => Math.min(...videos.map(v => v.duration || 8));

  function display() {
    $('progress').value = videos[0].currentTime;
    $('clock').textContent = `${format(videos[0].currentTime)} / ${format(duration())}`;
  }
  function pause() {
    generation++;
    playing = false;
    videos.forEach(v => v.pause());
    $('play').textContent = '▶ Play comparison';
    display();
  }
  function seek(t) {
    videos.forEach(v => { v.currentTime = Math.min(t, duration() - 0.01); });
    display();
  }
  async function play() {
    if (!ready) return;
    if (videos[0].ended || videos[0].currentTime >= duration() - 0.1) seek(0);
    videos.slice(1).forEach(v => { v.currentTime = videos[0].currentTime; });
    const token = ++generation;
    playing = true;
    $('play').textContent = 'Ⅱ Pause comparison';
    try {
      await Promise.all(videos.map(v => v.play()));
      if (token !== generation && !playing) videos.forEach(v => v.pause());
    } catch {
      if (token === generation) pause();
    }
  }
  function loaded() {
    if (ready || !videos.every(v => v.readyState >= 1)) return;
    ready = true;
    $('progress').max = duration();
    $('play').disabled = false;
    $('progress').disabled = false;
    display();
    $('status').textContent = '';
  }

  videos.forEach(v => {
    v.addEventListener('loadedmetadata', loaded);
    v.addEventListener('error', () => {
      pause();
      $('status').textContent = 'Video failed to load.';
    });
  });
  $('play').addEventListener('click', () => { if (playing) pause(); else play(); });
  $('progress').addEventListener('input', () => { const t = Number($('progress').value); pause(); seek(t); });
  videos[0].addEventListener('timeupdate', () => {
    if (playing) {
      videos.slice(1).forEach(v => {
        if (Math.abs(v.currentTime - videos[0].currentTime) > 0.12) v.currentTime = videos[0].currentTime;
      });
    }
    display();
  });
  videos[0].addEventListener('ended', () => { pause(); $('play').textContent = '↺ Replay'; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });
  new IntersectionObserver(entries => { if (!entries[0].isIntersecting && playing) pause(); }, { threshold: 0.05 }).observe(root);

  root.querySelectorAll('[data-tracking-view]').forEach(button => button.addEventListener('click', () => {
    const view = button.dataset.trackingView;
    $('camera-pair').hidden = view === 'bev';
    $('bev-pair').hidden = view === 'camera';
    root.querySelectorAll('[data-tracking-view]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
  }));
  loaded();
})();
