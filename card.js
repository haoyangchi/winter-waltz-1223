'use strict';

(() => {
  const byId = id => document.getElementById(id);
  const main = byId('letter');
  const cover = byId('open'), wish = byId('wish');
  const notice = byId('notice'), retry = byId('retry');
  const viewer = byId('viewer'), original = byId('original');
  const music = makeMusic(byId('music'));
  const effects = makeEffects(byId('sparks'));
  preparePaper();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const wechat = /MicroMessenger/i.test(navigator.userAgent);
  let state = 'loading', openingRequested = false, openedAt = 0;
  let timer, frame, elapsed = 0, previous = 0, duration = 0;
  let paused = document.hidden;

  function focus(element) {
    try { element.focus({ preventScroll: true }); } catch (_) { element.focus(); }
  }

  function setState(next) {
    state = main.dataset.state = next;
    main.classList.toggle('quiet', motion.matches);
    cover.hidden = byId('cover-copy').hidden = next !== 'sealed';
    wish.hidden = byId('wish-copy').hidden = next !== 'wish';
    byId('actions').hidden = byId('blessing').hidden = next !== 'final';
    byId('loading').hidden = next !== 'loading';
  }

  // No timer advances a wish. This loop only runs during the two transitions.
  function tick() {
    const now = performance.now();
    elapsed += Math.max(0, now - previous);
    previous = now;
    if (state === 'celebrating' && !main.classList.contains('quiet')) {
      if (elapsed >= 180 && elapsed < 1450) effects.draw(elapsed);
      else if (elapsed >= 1450) effects.clear();
    }
    if (elapsed < duration) {
      frame = requestAnimationFrame(tick);
      return;
    }
    if (state === 'opening') {
      setState('wish');
      focus(wish);
      preloadOriginal();
    } else if (state === 'celebrating') {
      effects.clear();
      setState('final');
      focus(byId('save'));
      byId('announce').textContent = Array.from(byId('blessing').children, n => n.textContent).join(' ');
    }
  }

  function transition(next, normal, reduced) {
    cancelAnimationFrame(frame);
    setState(next);
    elapsed = 0;
    duration = motion.matches ? reduced : normal;
    previous = performance.now();
    if (!paused) frame = requestAnimationFrame(tick);
  }

  function suspend(value) {
    if (value === paused) return;
    paused = value;
    main.classList.toggle('paused', value);
    music.pause(value);
    cancelAnimationFrame(frame);
    if (!value && (state === 'opening' || state === 'celebrating')) {
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  document.addEventListener('visibilitychange', () => suspend(document.hidden));
  window.addEventListener('pagehide', () => suspend(true));
  window.addEventListener('pageshow', () => suspend(document.hidden));

  function status(text = '', onRetry) {
    notice.hidden = !text;
    notice.querySelector('span').textContent = text;
    retry.hidden = !onRetry;
    retry.onclick = onRetry || null;
  }

  // Decode the real DOM images before revealing them, including the vector lettering.
  async function ready(img, reload) {
    if (reload && img.complete && !img.naturalWidth) img.src = img.getAttribute('src');
    if (!img.complete) {
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });
      img.onload = img.onerror = null;
    }
    if (!img.naturalWidth) throw new Error('Image not ready');
    if (img.decode) {
      try { await img.decode(); } catch (error) {
        if (!img.complete || !img.naturalWidth) throw error;
      }
    }
  }
  function prepare(layer, reload) {
    return Promise.all(Array.from(document.querySelectorAll(layer + ' img'), img => ready(img, reload)));
  }

  async function loadCover(reload = false) {
    status();
    try {
      await prepare('.front', reload);
      setState('sealed');
      music.prepare();
      if (reload) focus(cover);
    } catch (_) {
      status('封面加载失败', () => loadCover(true));
    }
  }

  let insideReady = prepare('.inside', false).then(() => true, () => false);
  loadCover();
  async function openLetter() {
    if (state !== 'sealed' || openingRequested) return;
    openingRequested = true;
    openedAt = performance.now();
    music.open();
    cover.disabled = true;
    status();
    timer = setTimeout(() => status('正在展开贺卡…'), 450);
    if (!(await insideReady)) {
      insideReady = prepare('.inside', true).then(() => true, () => false);
    }
    const ok = await insideReady;
    clearTimeout(timer);
    status();
    cover.disabled = false;
    openingRequested = false;
    if (!ok) {
      music.reset();
      status('内页加载失败', openLetter);
      return;
    }
    transition('opening', 850, 140);
  }

  cover.addEventListener('click', openLetter);
  wish.addEventListener('click', () => {
    if (state !== 'wish' || performance.now() - openedAt < 360) return;
    transition('celebrating', 2200, 220);
  });
  document.addEventListener('keydown', event => {
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
  });

  byId('replay').addEventListener('click', () => {
    if (state !== 'final') return;
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    effects.clear();
    music.reset();
    byId('announce').textContent = '';
    setState('sealed');
    focus(cover);
    if (window.scrollY > 0) window.scrollTo(0, 0);
  });

  // This is the actual same-origin PNG. There are no layers above its touch area.
  function pictureState(result) {
    original.hidden = byId('hint').hidden = result !== 'ready';
    byId('download').hidden = wechat || result !== 'ready';
    byId('pending').hidden = result !== 'pending';
    byId('reload-image').hidden = result !== 'failed';
  }
  function preloadOriginal(reload = false) {
    if (original.hasAttribute('src') && !reload) return;
    pictureState('pending');
    original.onload = () => pictureState('ready');
    original.onerror = () => pictureState('failed');
    original.src = byId('download').getAttribute('href');
  }
  byId('save').addEventListener('click', () => {
    if (state !== 'final') return;
    if (original.complete && !original.naturalWidth) preloadOriginal(true);
    viewer.hidden = false;
    viewer.scrollTop = 0;
    document.body.classList.add('viewing');
    main.setAttribute('inert', '');
    focus(byId('close'));
    main.setAttribute('aria-hidden', 'true');
  });
  byId('reload-image').addEventListener('click', () => preloadOriginal(true));
  function closeViewer() {
    viewer.hidden = true;
    document.body.classList.remove('viewing');
    main.removeAttribute('inert');
    main.removeAttribute('aria-hidden');
    focus(byId('save'));
  }
  byId('close').addEventListener('click', closeViewer);
  viewer.addEventListener('click', event => {
    if (event.target === viewer) closeViewer();
  });
  viewer.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeViewer();
    if (event.key !== 'Tab') return;
    const targets = Array.from(viewer.querySelectorAll('button:not([hidden]), a:not([hidden])'));
    const i = targets.indexOf(document.activeElement);
    event.preventDefault();
    targets[(i + (event.shiftKey ? -1 : 1) + targets.length) % targets.length].focus();
  });
})();
