'use strict';

function makeMusic(button) {
  const key = 'winter-waltz-muted';
  const url = 'assets/winter-waltz.mp3';
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let muted = false, opened = false, hidden = document.hidden, blocked = false;
  let useMedia = !AudioEngine || location.protocol === 'file:';
  let context, decoded, source, gain, player;
  let offset = 0, startedAt = 0, generation = 0, fade = 0, unlockTimer = 0;

  try { muted = localStorage.getItem(key) === '1'; } catch (_) { /* private browsing */ }

  function render() {
    const enabled = !muted && !blocked;
    const text = blocked ? '点击重试播放音乐' : muted ? '开启音乐' :
      opened ? '关闭音乐' : '拆信时播放音乐，点击可静音';
    button.setAttribute('aria-pressed', String(enabled));
    button.title = text;
    button.setAttribute('aria-label', text);
  }

  function stop(reset) {
    generation++;
    clearTimeout(unlockTimer);
    cancelAnimationFrame(fade);
    if (source) {
      offset = (offset + context.currentTime - startedAt) % source.buffer.duration;
      source.stop();
      source.disconnect();
      gain.disconnect();
      source = gain = null;
    }
    if (context && context.state === 'running') context.suspend().catch(() => {});
    if (player) {
      player.pause();
      if (reset && player.readyState) player.currentTime = 0;
    }
    if (reset) offset = 0;
  }

  function unavailable(ticket) {
    if (ticket !== generation) return;
    stop(false);
    blocked = true;
    render();
  }

  function playMedia(ticket) {
    if (ticket !== generation) return;
    useMedia = true;
    if (!player || player.error || (player.networkState === 2 && !player.readyState)) {
      if (player) {
        player.onerror = player.onstalled = null;
        player.removeAttribute('src');
        player.load();
      }
      player = new Audio(url);
      player.loop = true;
      player.setAttribute('playsinline', '');
    }
    player.volume = 0;
    const current = player;
    player.onerror = () => unavailable(ticket);
    player.onstalled = () => {
      if (!current.readyState) unavailable(ticket);
    };
    Promise.resolve(player.play()).then(() => {
      if (ticket !== generation) return;
      const start = performance.now();
      function step(now) {
        if (ticket !== generation) return;
        const t = Math.min(1, (now - start) / 600);
        current.volume = .22 * Math.max(0, t);
        if (t < 1) fade = requestAnimationFrame(step);
      }
      fade = requestAnimationFrame(step);
    }).catch(() => unavailable(ticket));
  }

  function buffer() {
    if (!decoded) {
      decoded = fetch(url).then(response => {
        if (!response.ok) throw new Error('Music unavailable');
        return response.arrayBuffer();
      }).then(bytes => new Promise((resolve, reject) =>
        context.decodeAudioData(bytes, resolve, reject)));
    }
    return decoded;
  }

  // Called directly inside the opening click, before any await or image decode.
  function start() {
    if (!opened || muted || blocked || hidden || source) return;
    const ticket = ++generation;
    try {
      if (useMedia) return playMedia(ticket);
      if (!context) context = new AudioEngine();
      const resumed = context.resume();
      // Some embedded browsers leave resume() pending when activation is denied.
      const timer = unlockTimer = setTimeout(() => {
        if (ticket === generation && context.state !== 'running') unavailable(ticket);
      }, 2400);
      Promise.all([resumed, buffer()]).then(([, data]) => {
        if (generation !== ticket) return;
        if (context.state !== 'running') return unavailable(ticket);
        const node = context.createBufferSource();
        gain = context.createGain();
        node.buffer = data;
        node.loop = true;
        node.connect(gain);
        gain.connect(context.destination);
        startedAt = context.currentTime;
        gain.gain.setValueAtTime(0, startedAt);
        gain.gain.linearRampToValueAtTime(.22, startedAt + .6);
        node.start(0, offset);
        source = node;
      }).catch(() => {
        if (generation === ticket) playMedia(ticket);
      }).finally(() => clearTimeout(timer));
    } catch (_) {
      try { playMedia(ticket); } catch (_) { unavailable(ticket); }
    }
  }

  button.addEventListener('click', () => {
    muted = blocked ? false : !muted;
    blocked = false;
    try { localStorage.setItem(key, muted ? '1' : '0'); } catch (_) {}
    render();
    if (muted) stop(false);
    else start();
  });

  render();
  return {
    prepare() {
      // Warm up the output device while the envelope is idle. Neither a music
      // request nor a source is created here. Only the tap calls resume().
      if (useMedia || !window.requestIdleCallback) return;
      requestIdleCallback(() => {
        if (muted || hidden || opened || context) return;
        try {
          context = new AudioEngine();
          context.suspend().catch(() => {});
        } catch (_) { context = null; }
      });
    },
    open() {
      if (opened) return;
      opened = true;
      render();
      start();
    },
    reset() {
      stop(true);
      opened = false;
      blocked = false;
      render();
    },
    pause(value) {
      if (hidden === value) return;
      hidden = value;
      if (value) stop(false);
      else start();
    }
  };
}
