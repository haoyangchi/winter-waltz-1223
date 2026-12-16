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

// The seal releases, the stiff flap bends, then the card slides on paper.
// Short impulses excite the body of the sheet, while soft filtered friction
// follows the changing speed of the card. Synthesize entirely on the device.
function paperSound() {
  const rate = 24000;
  const out = new Float32Array(45240);
  let seed = 231216;
  function rand() {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  }
  function resonance(freq, q) {
    const a = 2*Math.PI*freq/rate, k = Math.sin(a)/(2*q);
    const b = k/(1+k), c = 2*Math.cos(a)/(1+k), d = (k-1)/(1+k);
    let x1=0, x2=0, y1=0, y2=0;
    return x => {
      const y = b*(x-x2) + c*y1 + d*y2;
      x2=x1; x1=x; y2=y1; y1=y;
      return y;
    };
  }
  function touch(at, length, strength, tone, grain) {
    const low=resonance(255*tone,4.4), mid=resonance(586*tone,2.6);
    const edge=resonance(1680*tone,1.4), air=resonance(3840*tone,1.2);
    const start=Math.floor(at*rate), n=Math.floor(length*rate);
    let particle=0, scratch=0, depth=0;
    for(let i=0;i<n;i++) {
      const u=i/n;
      if(rand()<grain) particle=.4+rand()*1.4;
      particle*=.951;
      depth+=(rand()-.5-depth)*.018;
      const x=(rand()-.5)*(.65+particle*.57+depth*1.95);
      scratch+=(x-scratch)*.83;
      const a=Math.sin(Math.PI*u);
      const envelope=length>.1 ? a*a : (1-Math.exp(-u*52))*(1-u)**4;
      const s=low(x)*1.1+mid(x)*.82+edge(scratch)*.33+air(scratch)*.196;
      out[start+i]+=strength*s*envelope;
    }
  }
  // A fingertip, the light release of the seal, the dry flex at the fold.
  touch(.006,.167,.146,.91,.025);
  touch(.143,.090,.43,.71,.15);
  touch(.136,.052,.19,1.25,.14);
  touch(.165,.091,.24,.66,.095);
  touch(.194,.070,.20,1.13,.078);
  touch(.232,.057,.13,.83,.08);
  touch(.290,.442,.228,1.13,.017);
  touch(.386,.074,.27,1.24,.07);
  touch(.452,.079,.25,1.08,.07);
  touch(.479,.067,.26,.91,.055);
  touch(.508,.094,.32,.7,.096);
  touch(.564,.063,.24,1.36,.045);
  touch(.608,.246,.185,.84,.012);
  touch(.720,.091,.19,.88,.045);
  // The long slide has a few quiet catches as the edges pass one another.
  touch(.751,.618,.248,1.14,.024);
  touch(.881,.186,.18,1.56,.028);
  touch(1.003,.754,.39,.83,.035);
  touch(1.087,.383,.23,1.39,.023);
  touch(1.367,.349,.211,1.17,.028);
  touch(1.538,.267,.118,.91,.012);
  touch(1.640,.082,.13,1.16,.056);
  touch(1.670,.088,.153,.72,.073);
  // The seal makes a rounded dry tap against the card.
  for (let n=0; n<2400; n++) {
    const t=n/rate;
    const z=(1-Math.exp(-t*1300))*Math.exp(-t*76);
    out[n+3370]+=z*(.095*Math.sin(t*(1700-2600*t))+.037*Math.sin(3660*t)+.034*Math.sin(5330*t));
  }
  // A little early room reflection. Keep the tail clear of the first note.
  for(let i=out.length-1;i>600;i--)
    out[i]+=.13*out[i-119]-.091*out[i-263]+.065*out[i-549];
  let energy=0;
  for(const x of out) energy+=x*x;
  const gain=.0128/Math.sqrt(energy/out.length);
  for(let i=0;i<out.length;i++) out[i]*=gain;
  return out;
}

function makeMusic(button) {
  const key = 'winter-waltz-muted';
  const url = 'assets/winter-waltz.mp3';
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let muted = false, opened = false, hidden = document.hidden, blocked = false;
  let useMedia = !AudioEngine || (location.protocol === 'file:' && !url.startsWith('data:'));
  let phase = 'closed', paperAt = 0, heldAt = 0, paperLength = 0;
  let paper, sheet, flap, pageTimer, loadingSong = false;
  const paperFile = 'assets/paper-open.wav';
  const paperSeconds = 1.885;
  const fadeSeconds = .8;
  let context, decoded, source, gain, player;
  let breath, puff, breathPlayer, puffDeadline;
  let offset = 0, startedAt = 0, generation = 0, fade = 0, unlockTimer = 0;

  try { muted = localStorage.getItem(key) === '1'; } catch (_) { /* private browsing */ }

  function render() {
    const enabled = !muted && !blocked;
    const text = blocked ? '点击重试播放声音' : muted ? '开启音乐和音效' :
      opened ? '关闭音乐和音效' : '拆信时先听纸声，再播放音乐，点击可静音';
    button.setAttribute('aria-pressed', String(enabled));
    button.title = text;
    button.setAttribute('aria-label', text);
  }

  function stop(reset) {
    generation++;
    loadingSong = false;
    stopPaper();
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
    if (phase === 'paper') afterPaper(generation);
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

  function current(ticket) {
    return ticket === generation && opened && !muted && !hidden && !blocked;
  }

  function media(file) {
    const sound = new Audio(file);
    sound.preload = 'auto';
    sound.setAttribute('playsinline', '');
    return sound;
  }
  function prepareFlap() {
    if (!flap || flap.error) flap = media(paperFile);
    if (flap.readyState >= 2) return;
    const clip = flap;
    return new Promise(resolve => {
      const done = () => {
        clip.removeEventListener('loadeddata',done);
        clip.removeEventListener('error',done);
        resolve();
      };
      clip.addEventListener('loadeddata',done);
      clip.addEventListener('error',done);
    });
  }
  function prepareMedia() {
    if (!player || player.error) {
      player = media(url);
      player.loop = true;
    }
  }
  function playMedia(ticket) {
    if (!current(ticket)) return;
    useMedia = true;
    try {
      prepareMedia();
      const song = player;
      song.volume = 0;
      song.onerror = () => unavailable(ticket);
      song.onstalled = () => {
        if (!song.readyState) unavailable(ticket);
      };
      Promise.resolve(song.play()).then(() => {
        if (!current(ticket)) return;
        const start = performance.now();
        function step(now) {
          if (!current(ticket)) return;
          const t = Math.min(1, (now - start) / (1000 * fadeSeconds));
          song.volume = .22 * Math.max(0, t);
          if (t < 1) fade = requestAnimationFrame(step);
        }
        fade = requestAnimationFrame(step);
      }).catch(() => unavailable(ticket));
    } catch (_) { unavailable(ticket); }
  }

  // Prepare the loop in parallel with the opening. Decoding never starts a
  // sound source. A rejected fetch is handled even before the first tap.
  function buffer() {
    if (!decoded) {
      decoded = fetch(url, {priority:'low'}).then(response => {
        if (!response.ok) throw new Error('Music unavailable');
        return response.arrayBuffer();
      }).then(bytes => new Promise((resolve, reject) =>
        context.decodeAudioData(bytes, resolve, reject))).catch(() => null);
    }
    return decoded;
  }
  function song(ticket) {
    if (!current(ticket) || loadingSong || source || phase !== 'music') return;
    loadingSong = true;
    if (useMedia) return playMedia(ticket);
    buffer().then(data => {
      if (!current(ticket)) return;
      if (!data) return playMedia(ticket);
      const node = context.createBufferSource();
      gain = context.createGain();
      node.buffer = data;
      node.loop = true;
      node.connect(gain);
      gain.connect(context.destination);
      startedAt = context.currentTime;
      gain.gain.setValueAtTime(0, startedAt);
      gain.gain.linearRampToValueAtTime(.22, startedAt + fadeSeconds);
      node.start(0, offset);
      source = node;
    }).catch(() => playMedia(ticket));
  }

  function prepareSheet() {
    if (sheet) return;
    const samples = paperSound();
    const b = context.createBuffer(1, samples.length, 24000);
    b.getChannelData(0).set(samples);
    sheet = b;
  }
  function stopPaper() {
    clearTimeout(pageTimer);
    if (paper) {
      paper.onended = null;
      paper.stop();
      paper.disconnect();
      paper = null;
    }
    if (flap) {
      flap.onended = flap.onerror = flap.onplaying = null;
      flap.pause();
    }
  }
  function age() { return Math.max(0, (performance.now() - paperAt) / 1000); }
  function afterPaper(ticket) {
    if (!current(ticket) || phase !== 'paper') return;
    stopPaper();
    phase = 'music';
    song(ticket);
  }
  function paperMedia(ticket, from) {
    const finish = () => afterPaper(ticket);
    const remaining = (paperLength - from) * 1000;
    const failed = () => {
      if (!current(ticket) || phase !== 'paper') return;
      stopPaper();
      // Cancel an outstanding play before it can arrive over the music.
      if (flap && !flap.readyState) {
        const stale = flap;
        flap = null;
        stale.removeAttribute('src');
        stale.load();
      }
      pageTimer = setTimeout(finish, Math.max(0, (paperLength-age())*1000));
    };
    try {
      if (!flap) flap = media(paperFile);
      if (flap.readyState || from > .05) flap.currentTime = from;
      flap.onended = finish;
      flap.onerror = failed;
      // If fetching the fallback stalls, never play a late rustle while
      // the recipient is already wishing. Keep the card fully usable.
      pageTimer = setTimeout(failed, Math.min(remaining, 450));
      flap.onplaying = () => {
        clearTimeout(pageTimer);
        // Let the media element deliver its actual end. Some WebViews
        // advance playback more slowly than wall time while rendering.
        pageTimer = setTimeout(finish, remaining + (paperLength === paperSeconds ? 1250 : 0));
        if (!AudioEngine) warmBreathMedia();
        prepareMedia();
      };
      Promise.resolve(flap.play()).catch(failed);
    } catch (_) { failed(); }
  }
  function sync(ticket, initial = false) {
    if (!current(ticket) || phase === 'waiting') return;
    // A buffer queued while resume() is in flight starts at the first
    // available audio frame. Only a real resume should seek past the seal.
    if (!useMedia && (!context || (!initial && context.state !== 'running'))) return;
    if (phase === 'music') return song(ticket);
    if (phase !== 'paper' || paper || (flap && !flap.paused)) return;
    const from = initial ? 0 : age();
    if (from >= paperLength - .018) return afterPaper(ticket);
    if (useMedia) return paperMedia(ticket, from);
    try {
      prepareSheet();
      const node = context.createBufferSource();
      node.buffer = sheet;
      node.connect(context.destination);
      node.onended = () => {
        node.disconnect();
        if (paper !== node) return;
        paper = null;
        afterPaper(ticket);
      };
      node.start(0, from, paperLength - from);
      paper = node;
    } catch (_) { paperMedia(ticket, from); }
  }

  // Unlock sound on the actual tap. The art can take longer to arrive, so
  // start the paper only when card.js enters the visible opening state.
  function start() {
    if (!opened || muted || blocked || hidden || source) return;
    const ticket = ++generation;
    if (!useMedia) {
      try {
        if (!context) context = new AudioEngine();
        const resumed = context.resume();
        const timer = unlockTimer = setTimeout(() => {
          if (current(ticket) && context.state !== 'running') unavailable(ticket);
        }, 2400);
        const ready = Promise.resolve(resumed).then(() => {
          clearTimeout(timer);
          if (!current(ticket)) return;
          if (context.state !== 'running') return unavailable(ticket);
          sync(ticket);
        }).catch(() => unavailable(ticket));
        buffer();
        try { prepareSheet(); prepareBreath(); } catch (_) {}
        return ready;
      } catch (_) { useMedia = true; }
    }
    try {
      if (phase === 'waiting') return prepareFlap();
      sync(ticket);
    } catch (_) { unavailable(ticket); }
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
      if (muted || hidden || opened) return;
      if (useMedia) {
        try { if (!flap) flap = media(paperFile); } catch (_) {}
        return;
      }
      if (!window.requestIdleCallback) return;
      requestIdleCallback(() => {
        if (muted || hidden || opened || useMedia) return;
        try {
          if (!context) {
            context = new AudioEngine();
            context.suspend().catch(() => {});
          }
          prepareSheet();
        } catch (_) {}
      });
    },
    prefetch() {
      if (muted || hidden || opened || navigator.connection?.saveData) return;
      try {
        if (useMedia) {
          if (flap && flap.readyState >= 2) prepareMedia();
          return;
        }
        if (!context) {
          context = new AudioEngine();
          context.suspend().catch(() => {});
        }
        buffer();
      } catch (_) {}
    },
    open() {
      if (opened) return;
      opened = true;
      phase = 'waiting';
      render();
      const ready = start();
      // Start the animation with an awake output when possible. This runs
      // alongside image decoding. A blocked device must never hold the letter.
      if (ready) return Promise.race([ready, new Promise(resolve => setTimeout(resolve, useMedia ? 650 : 135))]);
    },
    unseal(full) {
      if (phase !== 'waiting') return;
      phase = 'paper';
      // Reduced motion uses only the seal sound, ending in its quiet gap.
      paperLength = full ? paperSeconds : .278;
      paperAt = performance.now();
      heldAt = 0;
      sync(generation, true);
    },
    reset() {
      stop(true);
      phase = 'closed';
      opened = false;
      blocked = false;
      render();
    },
    pause(value) {
      if (hidden === value) return;
      hidden = value;
      if (value) {
        if (phase === 'paper') heldAt = age();
        stop(false);
      } else {
        if (phase === 'paper') paperAt = performance.now() - 1000 * heldAt;
        start();
      }
    }
  };
}
