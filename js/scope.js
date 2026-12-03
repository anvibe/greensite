/* Microscope: drag a slide of pond water, change magnification and tap whatever you find. */
import { fit, loop, seeded, reduced } from './util.js';

const KINDS = {
  diatom: ['Diatom', 'A single-celled alga living inside a two-part shell of silica.'],
  amoeba: ['Amoeba', 'Moves by pushing out parts of itself, and eats by flowing around its food.'],
  tardigrade: ['Water bear', 'Eight stubby legs. Can dry out almost completely and revive when wetted.'],
  alga: ['Filament alga', 'A chain of cells, each with a spiral of green where light is captured.'],
  spore: ['Moss spore', 'One cell with a tough coat, waiting for a damp place to start.'],
};
const $ = (s) => document.querySelector(s);
const canvas = $('#scope-canvas');
const rnd = seeded(64);
const SPREAD = 900;
const place = (kind, i) => {
  const a = rnd() * 6.283, r = i === 0 ? 60 + rnd() * 150 : 80 + Math.sqrt(rnd()) * SPREAD * .5;
  return { kind, x: Math.cos(a) * r, y: Math.sin(a) * r, turn: rnd() * 6.283, size: .75 + rnd() * .5, phase: rnd() * 9 };
};
const things = [['diatom', 9], ['amoeba', 5], ['tardigrade', 2], ['alga', 6], ['spore', 12]]
  .flatMap(([kind, count]) => Array.from({ length: count }, (_, i) => place(kind, i)));
const found = new Set();
let zoom = 1, view = { x: 0, y: 0 }, goal = { x: 0, y: 0 }, now = 0, size = { w: 1, h: 1, r: 1 }, press = null, marked = null;

$('#found').innerHTML = Object.entries(KINDS).map(([key, [name]]) => `<li data-kind="${key}"><b>${name}</b><p>Not found yet.</p></li>`).join('');

const circle = (ctx, x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); };
const shapes = {
  diatom(ctx) {
    ctx.fillStyle = 'rgba(190,170,80,.28)'; ctx.strokeStyle = '#eadf9c';
    ctx.beginPath(); ctx.ellipse(0, 0, 40, 15, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-38, 0); ctx.lineTo(38, 0);
    for (let x = -32; x <= 32; x += 5) { const h = 14 * Math.sqrt(1 - (x / 40) ** 2); ctx.moveTo(x, -h); ctx.lineTo(x, -3); ctx.moveTo(x, 3); ctx.lineTo(x, h); }
    ctx.stroke();
  },
  amoeba(ctx, t) {
    ctx.fillStyle = 'rgba(170,220,205,.2)'; ctx.strokeStyle = '#bfe8d8';
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * 6.283, r = 30 + Math.sin(a * 3 + t * .9) * 9 + Math.sin(a * 5 - t * .6) * 5;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9fbe4d'; for (let i = 0; i < 9; i++) { circle(ctx, Math.cos(i * 2.4 + t * .2) * (6 + i * 2), Math.sin(i * 2.4) * (4 + i * 1.8), 2.4); ctx.fill(); }
  },
  tardigrade(ctx, t) {
    ctx.fillStyle = 'rgba(214,196,150,.55)'; ctx.strokeStyle = '#f0e2bc';
    for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
      const x = -30 + i * 20 + Math.sin(t * 3 + i * 1.6 + side) * 4;
      ctx.beginPath(); ctx.ellipse(x, side * 20, 6, 10, side * -.3, 0, 7); ctx.fill(); ctx.stroke();
    }
    for (const [x, rx, ry] of [[-24, 22, 19], [-4, 24, 22], [17, 22, 19], [38, 13, 12]]) { ctx.beginPath(); ctx.ellipse(x, 0, rx, ry, 0, 0, 7); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#2b2a14'; for (const y of [-5, 5]) { circle(ctx, 42, y, 2); ctx.fill(); }
  },
  alga(ctx, t) {
    for (let i = -4; i <= 4; i++) {
      const y = Math.sin(i * .5 + t * .5) * 6;
      ctx.fillStyle = 'rgba(120,170,60,.2)'; ctx.strokeStyle = '#a8cc62';
      ctx.beginPath(); ctx.rect(i * 22 - 11, y - 9, 21, 18); ctx.fill(); ctx.stroke();
      ctx.beginPath(); for (let k = 0; k <= 20; k++) ctx[k ? 'lineTo' : 'moveTo'](i * 22 - 10 + k, y + Math.sin(k * .8 + i) * 6); ctx.stroke();
    }
  },
  spore(ctx) {
    ctx.fillStyle = 'rgba(180,140,60,.55)'; ctx.strokeStyle = '#e8c878';
    circle(ctx, 0, 0, 13); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 18; i++) { const a = i * .349; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13); ctx.lineTo(Math.cos(a) * 17, Math.sin(a) * 17); ctx.stroke(); }
  },
};

/* where a thing is now, in eyepiece pixels */
const screen = (o) => {
  const drift = reduced ? 0 : 1, scale = zoom * size.r / 260;
  const x = o.x + Math.sin(now * .2 + o.phase) * 14 * drift, y = o.y + Math.cos(now * .17 + o.phase) * 12 * drift;
  return [size.w / 2 + (x - view.x) * scale, size.h / 2 + (y - view.y) * scale, scale * o.size];
};

const redraw = loop(canvas, (t) => {
  now = t;
  const f = fit(canvas), { ctx, w, h } = f, r = Math.min(w, h) / 2 - 6;
  size = { w, h, r };
  view.x += (goal.x - view.x) * (reduced ? 1 : .18); view.y += (goal.y - view.y) * (reduced ? 1 : .18);
  ctx.save(); circle(ctx, w / 2, h / 2, r); ctx.clip();
  const light = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r);
  light.addColorStop(0, '#3d5230'); light.addColorStop(.75, '#22331c'); light.addColorStop(1, '#070b05');
  ctx.fillStyle = light; ctx.fillRect(0, 0, w, h);
  const scale = zoom * r / 260, dust = seeded(3);
  ctx.fillStyle = 'rgba(225,240,190,.22)';
  for (let i = 0; i < 600; i++) {
    const x = w / 2 + ((dust() - .5) * SPREAD * 1.5 - view.x) * scale, y = h / 2 + ((dust() - .5) * SPREAD * 1.5 - view.y) * scale;
    circle(ctx, x, y, (.6 + dust() * 1.6) * Math.sqrt(scale)); ctx.fill();
  }
  for (const o of things) {
    const [x, y, s] = screen(o);
    if (x < -200 || y < -200 || x > w + 200 || y > h + 200) continue;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(o.turn + (reduced ? 0 : Math.sin(t * .15 + o.phase) * .4));
    ctx.lineWidth = 1.4 / s; shapes[o.kind](ctx, t + o.phase); ctx.restore();
    if (o === marked) { ctx.setLineDash([4, 5]); ctx.strokeStyle = '#f1f0e6'; ctx.lineWidth = 1.2; circle(ctx, x, y, 52 * s); ctx.stroke(); ctx.setLineDash([]); }
  }
  ctx.strokeStyle = 'rgba(241,240,230,.18)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(w / 2 - r, h / 2); ctx.lineTo(w / 2 + r, h / 2); ctx.moveTo(w / 2, h / 2 - r); ctx.lineTo(w / 2, h / 2 + r);
  for (let i = -10; i <= 10; i++) { const x = w / 2 + (i / 11) * r; ctx.moveTo(x, h / 2 - 4); ctx.lineTo(x, h / 2 + 4); }
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#8f7f4a'; ctx.lineWidth = 6; circle(ctx, w / 2, h / 2, r + 2); ctx.stroke();
});

function record(o) {
  marked = o;
  const [name, text] = KINDS[o.kind], row = $(`#found [data-kind="${o.kind}"]`);
  found.add(o.kind);
  row.classList.add('seen');
  row.querySelector('p').textContent = text;
  $('#scope-status').textContent = found.size === 5 ? `${name}. All five found.` : `${name}. ${found.size} of 5 found.`;
}

canvas.addEventListener('pointerdown', (e) => { press = { x: e.clientX, y: e.clientY, from: { ...goal }, moved: false }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (!press) return;
  const dx = e.clientX - press.x, dy = e.clientY - press.y, scale = zoom * size.r / 260, limit = SPREAD * .55;
  if (Math.hypot(dx, dy) > 5) press.moved = true;
  goal = { x: Math.max(-limit, Math.min(limit, press.from.x - dx / scale)), y: Math.max(-limit, Math.min(limit, press.from.y - dy / scale)) };
  redraw();
});
canvas.addEventListener('pointerup', (e) => {
  if (press && !press.moved) {
    const box = canvas.getBoundingClientRect(), px = e.clientX - box.left, py = e.clientY - box.top;
    const hit = things.map((o) => { const [x, y, s] = screen(o); return { o, d: Math.hypot(x - px, y - py), reach: Math.max(18, 40 * s) }; })
      .filter((c) => c.d < c.reach).sort((a, b) => a.d - b.d)[0];
    if (hit) record(hit.o);
    redraw();
  }
  press = null;
});
canvas.addEventListener('pointercancel', () => { press = null; });
canvas.addEventListener('keydown', (e) => {
  const step = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] }[e.key];
  if (step) { e.preventDefault(); goal = { x: goal.x + step[0] / zoom, y: goal.y + step[1] / zoom }; redraw(); }
  if (e.key === 'Enter') { // identify whatever is nearest the crosshair
    const near = things.map((o) => { const [x, y] = screen(o); return { o, d: Math.hypot(x - size.w / 2, y - size.h / 2) }; }).sort((a, b) => a.d - b.d)[0];
    if (near.d < 90) record(near.o);
    redraw();
  }
});
document.querySelectorAll('[data-zoom]').forEach((b) => b.addEventListener('click', () => {
  zoom = Number(b.dataset.zoom);
  document.querySelectorAll('[data-zoom]').forEach((k) => k.setAttribute('aria-pressed', k === b));
  redraw();
}));
