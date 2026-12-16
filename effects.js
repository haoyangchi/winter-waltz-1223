'use strict';

// Bake the two small strips once. The opening only translates and fades them.
function preparePaper() {
  function strip(id, vector, stops) {
    const canvas = document.getElementById(id);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const gradient = ctx.createLinearGradient(...vector);
    for (const [stop, color] of stops) gradient.addColorStop(stop, color);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  strip('sheen', [-32, 93, 216, 183], [
    [.23, '#ffd26400'], [.4, '#ffc35966'], [.49, '#fff0b8e6'],
    [.54, '#ffda6c88'], [.72, '#ffc35900']
  ]);
  strip('edge', [0, 0, 0, 86], [
    [0, '#ead4a500'], [.29, '#ead4a52b'], [.37, '#fff1cecc'],
    [.39, '#3b291996'], [.54, '#23191250'], [1, '#23191200']
  ]);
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
    const drift = Math.sin(t * 4) * 6;
    const opacity = Math.sin(Math.PI * t) * .64;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(848 - t * 4, bottom);
    ctx.bezierCurveTo(836 + drift, bottom - 16, 862, 747 - rise * .5, 847 + drift, 747 - rise);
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
    smoke((ms - 180) / 670);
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
