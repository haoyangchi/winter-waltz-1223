'use strict';

(() => {
  const byId = id => document.getElementById(id);
  const main = byId('letter');
  const tempo = .75;
  main.style.setProperty('--tempo', String(tempo));
  const cover = byId('open'), wish = byId('wish');
  const notice = byId('notice'), retry = byId('retry');
  const viewer = byId('viewer'), original = byId('original');
  const music = makeMusic(byId('music'));
  const effects = makeEffects(byId('sparks'));
  preparePaper();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const wechat = /MicroMessenger/i.test(navigator.userAgent);
  const download = byId('download');
  const basePicture = download.getAttribute('href');
  let pictureStatus = 'idle', stamp = null, pictureURL = '';
  // Only a verification key lives in the program. The browser reads a signed
  // name from the URL fragment. It is never fetched, posted or persisted.
  const verifier = 'BHBrxB/9yNZhNs+Me5gSllB40Npah19X8hCnq01FvISsGW1AeME2MpiCYbiGBRSqRPVf17jj8UV47/KXLKCB/Ns=';
  function readGift() {
    const m = /^#gift=([a-zA-Z0-9_-]{90,140})(?:$|[?&#])/.exec(location.hash);
    return m ? m[1] : '';
  }
  const gift = readGift();
  function checkAddress() {
    if (gift === readGift()) return;
    document.documentElement.style.visibility = 'hidden';
    location.reload();
  }
  window.addEventListener('hashchange', checkAddress);
  window.addEventListener('pageshow', checkAddress);
  async function readDedication() {
    if (!gift || !window.crypto || !crypto.subtle) return '';
    const decode = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw',decode(verifier),
      {name:'ECDSA', namedCurve:'P-256'}, false, ['verify']);
    const payload = decode(gift);
    // Reject non-canonical encodings, including edits to unused padding bits.
    if (btoa(String.fromCharCode(...payload)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'') !== gift) return '';
    const body = payload.slice(0,-64);
    const ok = await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,payload.slice(-64),body);
    if (!ok) return '';
    const name = new TextDecoder().decode(body.slice(3));
    return /^[\u3400-\u9fff]{1,5}$/.test(name) ? name : '';
  }
  const recipient = readDedication().catch(() => '');
  let state = 'loading', openingRequested = false, openedAt = 0;
  let paperReady = false;
  function prepareEnvelope() {
    if (paperReady || motion.matches) return;
    try { paperReady = makeEnvelope(); } catch (_) { paperReady = false; }
  }
  let timer, frame, elapsed = 0, previous = 0, duration = 0, rate = 1;
  let paused = document.hidden;

  function focus(element) {
    try { element.focus({ preventScroll: true }); } catch (_) { element.focus(); }
  }

  function setState(next) {
    state = main.dataset.state = next;
    main.classList.toggle('quiet', motion.matches);
    main.classList.toggle('opening-envelope', next === 'opening' && paperReady && !motion.matches);
    cover.hidden = byId('cover-copy').hidden = next !== 'sealed';
    wish.hidden = byId('wish-copy').hidden = next !== 'wish';
    byId('actions').hidden = byId('blessing').hidden = next !== 'final';
    byId('loading').hidden = next !== 'loading';
  }

  // No timer advances a wish. This loop only runs during the two transitions.
  function tick() {
    const now = performance.now();
    elapsed += Math.max(0, now - previous) * rate;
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
    rate = motion.matches || (next === 'opening' && !paperReady) ? 1 : tempo;
    previous = performance.now();
    if (next === 'opening') music.unseal(main.classList.contains('opening-envelope'));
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

  function ornaments(ctx) {
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(540 + side * 138,1348);
      ctx.strokeStyle = '#AD8451';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.lineTo(side * 75,0);
      ctx.stroke();
      ctx.fillStyle = '#AD8047';
      ctx.beginPath();
      ctx.moveTo(0,-9.6);
      ctx.quadraticCurveTo(.64,-.72,6.96,0);
      ctx.quadraticCurveTo(.64,.72,0,9.6);
      ctx.quadraticCurveTo(-.64,.72,-6.96,0);
      ctx.quadraticCurveTo(-.64,-.72,0,-9.6);
      ctx.fill();
      ctx.restore();
    }
  }
  function drawName(ctx,name) {
    const chars = Array.from(name);
    const step = Math.min(74, 228/chars.length);
    const size = Math.min(62,step*.85);
    ctx.font = '675 '+size+'px "Noto Serif SC","Songti SC","STSong","Source Han Serif SC","SimSun","Noto Serif CJK SC",serif';
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#813142';
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineJoin = 'round';
    ctx.lineWidth = .36;
    const boxes = chars.map(ch => ctx.measureText(ch));
    const top = Math.max(...boxes.map(b => b.actualBoundingBoxAscent || size*.85));
    const bottom = Math.max(...boxes.map(b => b.actualBoundingBoxDescent || size*.1));
    const baseline = 1347+(top-bottom)/2;
    chars.forEach((ch,i) => {
      const b = boxes[i];
      const middle = Number.isFinite(b.actualBoundingBoxRight) ?
        (b.actualBoundingBoxRight-b.actualBoundingBoxLeft)/2 : b.width/2;
      const x = 540 + (i-(chars.length-1)/2)*step - middle;
      ctx.strokeText(ch,x,baseline);
      ctx.fillText(ch,x,baseline);
    });
  }
  async function addDedication() {
    const name = await recipient;
    if (!name || stamp) return;
    const old = document.querySelector('.inside .heading');
    const sheet = document.createElement('canvas');
    sheet.width = 1080;
    sheet.height = 1920;
    const ctx = sheet.getContext('2d');
    // Reuse the date and original greeting paths; all lettering stays aligned
    // to the 1080 x 1920 illustration, regardless of the screen dimensions.
    // WebKit can interpret a cropped SVG in display pixels. Clip the target
    // and draw the full vector at an explicit size on both passes instead.
    function lettering(x,y,w,h,dx,dy,scale) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x,y,w,h);
      ctx.clip();
      ctx.drawImage(old,dx,dy,1080*scale,1920*scale);
      ctx.restore();
    }
    lettering(432,1259.4,216,43.2,54,94.8,.9);
    lettering(312,1390,456,112,0,26,1);
    ornaments(ctx);
    drawName(ctx,name);
    const title = new Image(), greeting = new Image();
    title.alt = greeting.alt = '';
    title.className = old.className + ' dedication';
    greeting.className = old.className + ' greeting';
    title.src = sheet.toDataURL('image/png');
    greeting.src = title.src;
    sheet.width = sheet.height = 0;
    await Promise.all([ready(title), ready(greeting)]);
    old.replaceWith(title,greeting);
    const headline = byId('blessing').querySelector('h1');
    headline.textContent = name + headline.textContent;
    original.alt = headline.textContent + ' 冬夜窗边的生日茶桌';
    stamp = title;
  }

  async function loadCover(reload = false) {
    status();
    try {
      await prepare('.front', reload);
      setState('sealed');
      music.prepare();
      insideReady.then(ok => { if (ok) music.prefetch(); });
      if (window.requestIdleCallback) requestIdleCallback(prepareEnvelope,{timeout:500});
      else requestAnimationFrame(prepareEnvelope);
      if (reload) focus(cover);
    } catch (_) {
      status('封面加载失败', () => loadCover(true));
    }
  }

  // Reuse a single decoded title. If the cover is still waiting for a tap,
  // the costly local typesetting can finish entirely before the gesture.
  let headingReady;
  function prepareTitle() {
    if (!headingReady) headingReady = addDedication().catch(() => {});
    return headingReady;
  }
  let insideReady = prepare('.inside', false).then(() => true, () => false);
  if (gift && window.requestIdleCallback) insideReady.then(ok => {
    if (ok) requestIdleCallback(() => {
      if (state === 'sealed' && !openingRequested && !paused) prepareTitle();
    });
  });
  loadCover();
  async function openLetter() {
    if (state !== 'sealed' || openingRequested) return;
    openingRequested = true;
    openedAt = performance.now();
    const soundReady = music.open();
    cover.disabled = true;
    status();
    main.classList.add('waiting');
    prepareEnvelope();
    timer = setTimeout(() => {
      status('正在展开贺卡…');
    }, 450);
    if (!(await insideReady)) {
      insideReady = prepare('.inside', true).then(() => true, () => false);
    }
    const ok = await insideReady;
    if (ok && gift) await prepareTitle();
    if (ok) await soundReady;
    clearTimeout(timer);
    main.classList.remove('waiting');
    status();
    cover.disabled = false;
    openingRequested = false;
    if (!ok) {
      music.reset();
      status('内页加载失败', openLetter);
      return;
    }
    transition('opening', paperReady ? 1560 : 160, 140);
  }

  cover.addEventListener('click', openLetter);
  wish.addEventListener('click', () => {
    if (state !== 'wish' || performance.now() - openedAt < 360) return;
    music.blow();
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

  // A personal print is composed on the device. No upload is necessary.
  const quick = byId('quick'), quickSave = byId('quick-save'), pending = byId('pending');
  let drawingQuick = false;
  function pictureState(result) {
    pictureStatus = result;
    const hd = result === 'ready';
    original.hidden = byId('hint').hidden = !hd;
    download.hidden = wechat || !hd;
    if (hd) {
      quick.hidden = true;
      quick.removeAttribute('src');
      quickSave.removeAttribute('href');
    }
    quickSave.hidden = wechat || quick.hidden;
    pending.hidden = hd || (result === 'failed' && (!wechat || quick.hidden));
    pending.textContent = quick.hidden ? '正在载入高清贺卡…' :
      !wechat ? '高清图载入中' : result === 'failed' ? '长按保存预览' : '长按可保存预览 · 高清图载入中';
    byId('reload-image').hidden = result !== 'failed';
  }

  async function encodePrint(canvas, portable) {
    if (!canvas.toBlob) return canvas.toDataURL('image/png');
    const png = await new Promise(resolve => canvas.toBlob(resolve,'image/png'));
    if (!png) throw new Error('PNG export failed');
    if (portable) return new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(png);
    });
    if (pictureURL) URL.revokeObjectURL(pictureURL);
    pictureURL = URL.createObjectURL(png);
    return pictureURL;
  }

  // A slow original must never make the recipient wait on a blank page.
  // Compose a clearly labelled preview from decoded art only on demand.
  async function showQuickPrint() {
    if (pictureStatus === 'ready' || !quick.hidden || drawingQuick) return;
    drawingQuick = true;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    try {
      const ctx = canvas.getContext('2d', {alpha:false});
      ctx.drawImage(document.querySelector('.inside .plate'),0,0,1080,1920);
      if (stamp) {
        ctx.drawImage(stamp,0,0);
        ctx.beginPath();
        ctx.rect(0,1505,1080,415);
        ctx.clip();
      }
      ctx.drawImage(document.querySelector('.inside .message'),0,0,1080,1920);
      // Display the composite in the same frame as the tap, behind both
      // saveable images, while the device finishes encoding the PNG.
      canvas.className = 'plate';
      canvas.style.pointerEvents = 'none';
      canvas.setAttribute('aria-hidden','true');
      quick.before(canvas);
      const url = await encodePrint(canvas,true);
      if (pictureStatus === 'ready') return;
      quick.src = url;
      await ready(quick);
      if (pictureStatus === 'ready') return;
      quick.alt = original.alt + '（预览）';
      if (!wechat) quickSave.href = url;
      quick.hidden = false;
      pictureState(pictureStatus);
    } finally {
      drawingQuick = false;
      canvas.remove();
      canvas.width = canvas.height = 0;
    }
  }
  async function makePicture() {
    if (!stamp) return basePicture;
    const base = new Image();
    base.src = basePicture;
    await ready(base);
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    try {
      const ctx = canvas.getContext('2d', {alpha:false});
      ctx.drawImage(base,0,0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(288,1236,504,268);
      ctx.clip();
      ctx.drawImage(document.querySelector('.inside .plate'),0,0,1080,1920);
      ctx.drawImage(stamp,0,0);
      ctx.restore();
      return await encodePrint(canvas,wechat);
    } finally {
      canvas.width = canvas.height = 0;
    }
  }
  async function preloadOriginal(reload = false) {
    if (pictureStatus === 'pending' || (!reload && pictureStatus !== 'idle')) return;
    pictureState('pending');
    try {
      const src = await makePicture();
      original.src = src;
      await ready(original);
      if (stamp) download.href = src;
      pictureState('ready');
    } catch (_) {
      pictureState('failed');
    }
  }
  byId('save').addEventListener('click', () => {
    if (state !== 'final') return;
    if (pictureStatus === 'failed' || pictureStatus === 'idle') preloadOriginal(true);
    viewer.hidden = false;
    viewer.scrollTop = 0;
    showQuickPrint().catch(() => {});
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
