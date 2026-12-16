'use strict';

// A short, unvoiced puff. Broad resonances shift down as the breath runs
// out. Synthesize one quiet mono buffer, without recording or fetching audio.
const breathRate = 24000;
function candleBreath() {
  const rate = breathRate;
  const pcm = new Float32Array(Math.round(rate*.59));
  let seed = 1223, energy = 0;
  function noise() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed/2147483648;
  }
  // A broad band-pass biquad at a gradually changing centre frequency.
  function band(q) {
    let a, b, c, x1=0, x2=0, y1=0, y2=0;
    return (x,hz,i) => {
      if (!(i%24)) {
        const w=2*Math.PI*hz/rate, k=Math.sin(w)/(2*q);
        a=k/(1+k);
        b=2*Math.cos(w)/(1+k);
        c=(k-1)/(k+1);
      }
      const y=a*(x-x2)+b*y1+c*y2;
      x2=x1; x1=x; y2=y1; y1=y;
      return y;
    };
  }
  const air=band(1.25), edge=band(.85), low=band(1.05);
  let wobble=0, smooth=0;
  for(let i=0;i<pcm.length;i++) {
    const t=i/rate;
    wobble += (noise()-wobble)*.008;
    const force=(1-Math.exp(-Math.pow(t/.082,2)))*Math.exp(-Math.pow((t-.103)/.235,2));
    const x=noise();
    const p=air(x,350+185*force+80*wobble,i);
    const s=edge(x,1310+950*force,i);
    const v=low(x,265+85*force,i);
    smooth += (p + .41*v + (.105+.06*force)*s - smooth)*.48;
    const tail=Math.min(1,(pcm.length-1-i)/(rate*.09));
    const sample=smooth*force*tail*(1+wobble*1.1);
    pcm[i]=sample;
    energy+=sample*sample;
  }
  const scale=.0105/Math.sqrt(energy/pcm.length);
  for (let i=0;i<pcm.length;i++) pcm[i]*=scale;
  return pcm;
}

function makeMusic(button) {
  const key = 'winter-waltz-muted';
  const url = 'assets/winter-waltz.mp3';
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let muted = false, opened = false, hidden = document.hidden, blocked = false;
  let useMedia = !AudioEngine || location.protocol === 'file:';
  let context, decoded, source, gain, player;
  let breath, puff, breathPlayer, puffDeadline;
  let offset = 0, startedAt = 0, generation = 0, fade = 0, unlockTimer = 0;

  try { muted = localStorage.getItem(key) === '1'; } catch (_) { /* private browsing */ }

  function render() {
    const enabled = !muted && !blocked;
    const text = blocked ? '点击重试播放声音' : muted ? '开启音乐和音效' :
      opened ? '关闭音乐和音效' : '拆信时播放音乐和音效，点击可静音';
    button.setAttribute('aria-pressed', String(enabled));
    button.title = text;
    button.setAttribute('aria-label', text);
  }

  function stop(reset) {
    generation++;
    clearTimeout(unlockTimer);
    clearTimeout(puffDeadline);
    cancelAnimationFrame(fade);
    if (breathPlayer) {
      breathPlayer.pause();
      if (breathPlayer.readyState) breathPlayer.currentTime=0;
    }
    if (puff) {
      puff.onended = null;
      puff.stop();
      puff.disconnect();
      puff = null;
    }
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

  function prepareBreath() {
    if (!breath) {
      const pcm=candleBreath();
      breath=context.createBuffer(1,pcm.length,breathRate);
      breath.getChannelData(0).set(pcm);
    }
  }
  // Some WebViews lack AudioContext and reject blob/data audio. Only the
  // fallback needs a file. Warm it on the first tap, before the wish.
  function warmBreathMedia() {
    if (!breathPlayer) {
      breathPlayer = new Audio('assets/candle-breath.wav');
      breathPlayer.preload = 'auto';
      breathPlayer.setAttribute('playsinline','');
      breathPlayer.onplaying = () => clearTimeout(puffDeadline);
    }
  }
  function playBreathMedia() {
    try {
      warmBreathMedia();
      // Avoid a late puff over the text if the connection stalls.
      puffDeadline=setTimeout(()=>breathPlayer.pause(),245);
      Promise.resolve(breathPlayer.play()).catch(()=>clearTimeout(puffDeadline));
    } catch (_) { /* The card also works with sound disabled. */ }
  }
  function blow() {
    if (!opened || muted || hidden || blocked || puff) return;
    if (!AudioEngine) return playBreathMedia();
    const ticket=generation, tap=performance.now();
    function play() {
      if (ticket!==generation || muted || hidden || blocked || context.state!=='running' ||
          performance.now()-tap>155) return;
      const node=context.createBufferSource();
      node.buffer=breath;
      node.connect(context.destination);
      node.onended=()=>{
        node.disconnect();
        if (puff===node) puff=null;
      };
      node.start();
      puff=node;
    }
    try {
      // A local file may be playing its music with an HTML audio element.
      if (!context) context=new AudioEngine();
      prepareBreath();
      if (context.state==='running') play();
      else context.resume().then(play).catch(()=>{});
    } catch (_) { playBreathMedia(); }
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
    if (!AudioEngine) {
      try { warmBreathMedia(); } catch (_) {}
    }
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
      try { prepareBreath(); } catch (_) {}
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
    blow,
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
