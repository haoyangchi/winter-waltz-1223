'use strict';

// The glint is used both for slow connections and for the moment of release.
function preparePaper() {
  const canvas = document.getElementById('sheen'), ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const gradient = ctx.createLinearGradient(-32, 93, 216, 183);
  for (const [stop, color] of [
    [.23, '#ffd26400'], [.4, '#ffc35966'], [.49, '#fff0b8e6'],
    [.54, '#ffda6c88'], [.72, '#ffc35900']
  ]) gradient.addColorStop(stop, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Paint the two stars once, so no filters or polygon masks need to be
  // rasterized when the recipient taps the candle.
  for (const star of document.querySelectorAll('.twin')) {
    const s = star.getContext('2d', { willReadFrequently: true });
    if (!s) continue;
    const r = star.width/2;
    s.translate(r,r);
    s.scale(r,r);
    const glow = s.createRadialGradient(0,0,0,0,0,.976);
    glow.addColorStop(0,'#fff8cddd');
    glow.addColorStop(.377,'#ffc3544d');
    glow.addColorStop(1,'#ffc35400');
    s.fillStyle = glow;
    s.fillRect(-1,-1,2,2);
    s.fillStyle = '#fffcdb';
    s.beginPath();
    s.moveTo(0,-.68);
    for (const [x,y] of [[.077,-.136],[.48,0],[.077,.136],[0,.68],
                         [-.077,.136],[-.48,0],[-.077,-.136]]) s.lineTo(x,y);
    s.closePath();
    s.fill();
  }
}

// The cover is one painting. Build rigid paper pieces once after decoding it,
// then let the compositor rotate the two sides about their shared top edge.
// All points below are in the painting's native coordinate system, 941 × 1672.
function makeEnvelope() {
  const art = document.getElementById('velvet');
  if (!window.Path2D || !CSS.supports('backface-visibility','hidden') ||
      !CSS.supports('aspect-ratio','9/16') || !art.naturalWidth) return false;

  function layer(id, y, h, scale = 1) {
    const c = document.getElementById(id);
    c.width = Math.round(941*scale);
    c.height = Math.round(h*scale);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.scale(c.width/941,c.height/h);
    ctx.translate(0,-y);
    return ctx;
  }
  function ramp(ctx, a, b, colors, across=false) {
    const g = across ? ctx.createLinearGradient(a,0,b,0) : ctx.createLinearGradient(0,a,0,b);
    for (const [at,color] of colors) g.addColorStop(at,color);
    return g;
  }
  function stroke(ctx,path,color,width) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke(path);
  }
  const gold = ctx => ramp(ctx,50,890,[
    [0,'#ac6d2e'],[.22,'#fae5b0'],[.42,'#ca8c47'],[.6,'#ffedbc'],[.82,'#c5934b'],[1,'#93551d']
  ],true);

  // Behind the moving envelope only the velvet should show through.
  const mat = layer('mat',460,720,.5);
  mat.drawImage(art,116,128,445,315,0,460,941,720);
  mat.fillStyle = '#0106195e';
  mat.fillRect(0,460,941,720);
  mat.globalCompositeOperation = 'destination-in';
  mat.fillStyle = ramp(mat,460,1180,[[0,'#0000'],[.05,'#000'],[.93,'#000'],[1,'#0000']]);
  mat.fillRect(0,460,941,720);

  // Reflect a small patch of unprinted ivory stock at each tile boundary.
  const tile = document.createElement('canvas');
  tile.width = 484;
  tile.height = 336;
  const tex = tile.getContext('2d', { willReadFrequently: true });
  for (const x of [1,-1]) for (const y of [1,-1]) {
    tex.setTransform(x,0,0,y,242,168);
    tex.drawImage(art,345,550,242,168,0,0,242,168);
  }
  function paper(ctx) { return ctx.createPattern(tile,'repeat'); }

  // The original seal travels with the lid. This contour follows its lower
  // scallops, keeping the single wax impression and the raised lace intact.
  const flap = new Path2D('M49 504 L893 504 L876 605 L585 845 C586 863 590 876 580 897 Q576 913 563 922 Q548 935 535 953 Q525 964 502 966 Q470 986 443 972 C420 963 404 962 392 944 Q379 920 365 909 Q351 889 357 861 L355 841 L67 607 Z');
  const lid = layer('lid',504,504);
  lid.clip(flap);
  lid.drawImage(art,0,0);

  const board = layer('board',504,608,.5);
  board.shadowColor = '#03020bb0';
  board.shadowOffsetY = 7;
  board.shadowBlur = 10;
  board.fillStyle = '#d7b492';
  board.fillRect(50,504,843,588);
  board.shadowColor = 'transparent';
  board.fillStyle = ramp(board,504,830,[[0,'#142139'],[.04,'#283d5d'],[.5,'#0c1931'],[1,'#020713']]);
  board.fillRect(64,504,813,466);
  board.fillStyle = '#bfa276';
  board.fillRect(67,515,808,2);

  // The reverse has a paper rim, a dark fabric lining and a fine gilt rule.
  const lining = layer('lining',0,504);
  lining.translate(0,1008);
  lining.scale(1,-1);
  const reverse = new Path2D('M49 503 L893 503 L876 605 L491 923 Q471 939 451 923 L67 607 Z');
  const wax = lining.createRadialGradient(469,866,65,469,862,121);
  for (const [at,color] of [[0,'#283450'],[.49,'#1a2949'],[.72,'#101c38'],
    [.87,'#344265'],[.925,'#172341'],[1,'#060d23']]) wax.addColorStop(at,color);
  lining.fillStyle = wax;
  lining.fill(flap);
  stroke(lining,flap,'#131528',3);
  stroke(lining,new Path2D('M381 922 Q396 952 419 956 M464 974 Q480 976 500 963 Q526 957 535 944'),
    '#bfcede70',2.8);
  lining.shadowBlur = 8;
  lining.shadowColor = '#0a0e23dd';
  lining.shadowOffsetY = -3;
  lining.fillStyle = paper(lining);
  lining.fill(reverse);
  lining.shadowColor = 'transparent';
  stroke(lining,reverse,'#ae803d',3);
  const inset = new Path2D('M68 503 L874 503 L859 594 L488 901 Q471 915 454 901 L84 595 Z');
  lining.save();
  lining.clip(inset);
  lining.drawImage(art,32,37,522,410,65,503,810,427);
  lining.fillStyle = ramp(lining,504,914,[
    [0,'#030816f0'],[.1,'#14264abd'],[.53,'#263e60a0'],[1,'#091934ac']
  ]);
  lining.fillRect(60,503,825,430);
  // A quiet repeat of the snowflake on the wax, printed in the lining.
  lining.strokeStyle = '#eac5864a';
  lining.lineWidth = 1.4;
  for (let row=0;row<5;row++) for(let col=-4;col<=4;col++) {
    lining.save();
    lining.translate(471+col*119+(row%2)*59.5,570+row*73);
    lining.beginPath();
    for(let n=0;n<6;n++) {
      lining.moveTo(0,0); lining.lineTo(0,17);
      lining.moveTo(-4,13); lining.lineTo(0,9); lining.lineTo(4,13);
      lining.rotate(Math.PI/3);
    }
    lining.stroke();
    lining.restore();
  }
  lining.restore();
  stroke(lining,inset,gold(lining),4.4);
  stroke(lining,new Path2D('M76 505 L92 591 L457 891 Q471 903 485 891 L851 590 L866 505'),gold(lining),1.3);
  lining.fillStyle = ramp(lining,503,553,[[0,'#03091c94'],[1,'#03091c00']]);
  lining.fillRect(68,503,806,50);

  const pocket = layer('pocket',504,608);
  const rim = 'M49 504 L66 593 L338 792 L446 857 Q471 871 496 857 L604 792 L876 593 L893 504';
  const bag = new Path2D(rim+' L896 1093 L47 1096 Z');
  pocket.save();
  pocket.shadowColor = '#2212087d';
  pocket.shadowOffsetY = -3;
  pocket.shadowBlur = 14;
  pocket.fillStyle = paper(pocket);
  pocket.fill(bag);
  pocket.restore();
  pocket.clip(bag);
  pocket.drawImage(art,0,0);
  // Keep the original corners and gilded edges. Replace only the material
  // hidden beneath the seal and the old cast shadow of the closed lid.
  const stock = new Path2D('M67 527 H876 V655 L612 873 L589 1006 L352 1006 L328 873 L67 655 Z');
  pocket.fillStyle = paper(pocket);
  pocket.fill(stock);
  pocket.save();
  pocket.lineJoin = 'round';
  pocket.globalAlpha = .22;
  for (let n=2;n<=20;n+=2) stroke(pocket,stock,pocket.fillStyle,n);
  pocket.restore();
  for (const side of [1,-1]) {
    pocket.save();
    if (side<0) { pocket.translate(942,0); pocket.scale(-1,1); }
    const seam=new Path2D('M221 929 L347 797');
    pocket.shadowColor='#6e452967';
    pocket.shadowOffsetX=-3;
    pocket.shadowBlur=5;
    stroke(pocket,seam,'#fff8ed9e',2.6);
    pocket.restore();
  }
  const edge = new Path2D(rim);
  stroke(pocket,edge,'#a6774a',6);
  stroke(pocket,edge,'#fff5d4',3.3);
  stroke(pocket,edge,gold(pocket),1.8);
  const shade=layer('shade',504,504,.5);
  shade.shadowColor='#5d3019aa';
  shade.shadowBlur=10;
  shade.shadowOffsetY=6;
  shade.fillStyle='#42200e6b';
  shade.fill(flap);
  tile.width = tile.height = 0;
  return true;
}

// A small transparent canvas over the wick and the adjacent pane. Coordinates are
// expressed in the same 1080 × 1920 units as the supplied artwork.
function makeEffects(canvas) {
  // Prefer a CPU surface for this tiny buffer. It avoids compiling the trail
  // gradients on the GPU in the middle of the first burst.
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { draw() {}, clear() {} };

  const clamp = t => Math.min(1, Math.max(0, t));
  let painted = false;
  function clear() {
    if (painted) ctx.clearRect(0, 0, canvas.width, canvas.height);
    painted = false;
  }
  const gold = ['255,216,139', '255,244,197'];
  const ice = ['152,209,255', '227,245,255'];

  function glow(x, y, radius, color, power) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, 'rgba(' + color + ',' + power + ')');
    light.addColorStop(.32, 'rgba(' + color + ',' + (power * .37) + ')');
    light.addColorStop(1, 'rgba(' + color + ',0)');
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function burst(t, x, y, reach, count, colors, phase) {
    if (t < 0 || t >= 1) return;
    ctx.save();
    ctx.translate(x, y);
    const [color, white] = colors;
    const flash = Math.pow(1 - t, 4);
    glow(0, 0, reach * (.48 + t), color, .64 * flash);
    glow(0, 0, 14, white, flash);
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count + phase + Math.sin(i * 14) * .055;
      const variation = .885 + .115 * Math.sin(i * 11 + phase);
      const age = clamp(t / (.91 + .09 * Math.cos(i * 8)));
      const out = n => 1 - Math.pow(1 - clamp(n), 3);
      const head = reach * variation * out(age);
      const tail = reach * variation * out(age - .39 * (1 - age * .29));
      const fall = age * age * reach * .16;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const hx = cos * head, hy = sin * head + fall;
      const tx = cos * tail, ty = sin * tail + fall * .64;
      const alpha = clamp((1 - age) * 1.8);
      if (!alpha || !head) continue;

      // Thin luminous trails detach from the core, then cool and fall away.
      const streak = ctx.createLinearGradient(tx, ty, hx, hy);
      streak.addColorStop(0, 'rgba(' + color + ',0)');
      streak.addColorStop(.48, 'rgba(' + color + ',' + alpha * .8 + ')');
      streak.addColorStop(1, 'rgba(' + white + ',' + alpha + ')');
      ctx.strokeStyle = streak;
      ctx.lineWidth = 3.2 - age * 1.9;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo((tx + hx) / 2, (ty + hy) / 2 - fall * .15, hx, hy);
      ctx.stroke();
      glow(hx, hy, 7, color, .7 * alpha);
      ctx.fillStyle = 'rgba(' + white + ',' + alpha + ')';
      ctx.beginPath();
      ctx.arc(hx, hy, 2.3 - age * 1.2, 0, Math.PI * 2);
      ctx.fill();
      if (i % 2 && age > .35) {
        const shimmer = Math.sin((age - .35) * Math.PI / .65);
        ctx.fillStyle = 'rgba(' + white + ',' + shimmer * .94 + ')';
        ctx.beginPath();
        ctx.arc(hx * .72, hy * .72 + fall * .35, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function smoke(t) {
    if (t < 0 || t >= 1) return;
    const rise = 74 * (1 - Math.pow(1 - t, 1.7));
    const bottom = 747 - t * t * 52;
    const drift = 17 * Math.sin(t * 2.5) + 5 * Math.sin(t * 5.4);
    const opacity = Math.sin(Math.PI * t) * .64;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(848 + t * 8, bottom);
    ctx.bezierCurveTo(850 + drift, bottom - 15, 846, 747 - rise * .54, 848 + drift, 747 - rise);
    ctx.strokeStyle = 'rgba(224,237,255,' + opacity * .32 + ')';
    ctx.lineWidth = 5 + t * 4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,247,230,' + opacity + ')';
    ctx.lineWidth = 2.4 - t;
    ctx.stroke();
  }

  function draw(ms) {
    clear();
    painted = true;
    ctx.save();
    ctx.translate(-796, -150);
    smoke((ms - 235) / 680);
    // Follow the sloping top crossbar and both vertical mullions. No particles
    // are allowed on the bonnet, the face, or the table.
    ctx.beginPath();
    ctx.moveTo(826, 182);
    ctx.lineTo(1044, 162);
    ctx.lineTo(1044, 581);
    ctx.lineTo(826, 588);
    ctx.closePath();
    ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    burst((ms - 380) / 810, 892, 235, 70, 13, gold, .21);
    burst((ms - 720) / 730, 974, 349, 45, 11, ice, -.13);
    ctx.restore();
  }
  return { draw, clear };
}
