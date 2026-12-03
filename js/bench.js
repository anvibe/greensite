/* Growth bench: one seedling in cross-section. Day, light, water and warmth decide how it grows. */
import { fit, loop, seeded, reduced } from './util.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#bench-canvas');
const inputs = { day: $('#b-day'), light: $('#b-light'), water: $('#b-water'), warmth: $('#b-warmth') };
const grow = $('#b-grow');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const bell = (v, best, width) => Math.exp(-(((v - best) / width) ** 2));

function model() {
  const day = +inputs.day.value, light = +inputs.light.value, water = +inputs.water.value, warmth = +inputs.warmth.value;
  const awake = water > 10 && warmth > 8;
  const vigor = awake ? bell(water, 60, 38) * bell(warmth, 22, 11) * (1 - Math.exp(-light / 28)) : 0;
  const age = awake ? day * (.2 + .8 * vigor) : 0;   // days of useful growth
  return { day, light, water, warmth, awake, vigor, age };
}

function advice(m) {
  if (m.water <= 10) return 'Dry seed. It waits.';
  if (m.warmth <= 8) return 'Too cold to wake.';
  if (m.water < 32) return 'Thirsty: leaves droop and roots dig deeper.';
  if (m.water > 86) return 'Waterlogged: roots stay shallow and leaves yellow.';
  if (m.light < 20) return 'Starved of light: the stem stretches, pale and thin.';
  if (m.warmth > 30) return 'Heat stress: growth slows.';
  return m.vigor > .7 ? 'Thriving.' : 'Growing steadily.';
}

const stageName = (age, awake) => (!awake || age < 2 ? 'Seed' : age < 6 ? 'Germinating' : age < 14 ? 'Seed leaves' : age < 40 ? 'True leaves' : 'Flower bud');

function leaf(ctx, x, y, len, angle, fill) {
  if (len < 1) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * .3, -len * .42, len * .75, -len * .3, len, 0);
  ctx.bezierCurveTo(len * .75, len * .3, len * .3, len * .42, 0, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,248,200,.45)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * .9, 0); ctx.stroke();
  ctx.restore();
}

function draw(t) {
  const { ctx, w, h } = fit(canvas);
  const m = model(), soil = h * .6, cx = w / 2, unit = Math.min(w / 620, h / 640);

  /* air and sun */
  const sky = ctx.createLinearGradient(0, 0, 0, soil);
  sky.addColorStop(0, `hsl(96 30% ${6 + m.light * .12}%)`); sky.addColorStop(1, `hsl(82 32% ${9 + m.light * .16}%)`);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, soil);
  const sx = w * .82, sy = h * .13, glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, (60 + m.light * 3) * unit);
  glow.addColorStop(0, `rgba(250,244,190,${.2 + m.light / 130})`); glow.addColorStop(1, 'rgba(250,244,190,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, soil);

  /* soil, darker when wet, with grains and droplets */
  const ground = ctx.createLinearGradient(0, soil, 0, h);
  ground.addColorStop(0, `hsl(34 34% ${22 - m.water * .11}%)`); ground.addColorStop(1, `hsl(30 36% ${12 - m.water * .06}%)`);
  ctx.fillStyle = ground; ctx.fillRect(0, soil, w, h - soil);
  const rnd = seeded(12);
  for (let i = 0; i < 380; i++) {
    ctx.fillStyle = rnd() < .5 ? 'rgba(214,190,140,.16)' : 'rgba(0,0,0,.28)';
    ctx.beginPath(); ctx.arc(rnd() * w, soil + 6 + rnd() * (h - soil), 1 + rnd() * 3, 0, 7); ctx.fill();
  }
  for (let i = 0; i < m.water * .8; i++) {
    const x = rnd() * w, y = soil + 14 + rnd() * (h - soil - 20);
    ctx.fillStyle = `rgba(170,220,235,${.2 + .2 * Math.sin(t * 2 + i)})`;
    ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill();
  }

  /* roots: dry soil sends them deeper, flooding keeps them shallow */
  const reach = clamp(m.age / 34) * (m.water < 32 ? 1.2 : m.water > 86 ? .5 : 1);
  const seedY = soil + 28 * unit;
  const dice = seeded(5);
  ctx.lineCap = 'round';
  const root = (x, y, angle, len, depth, from) => {
    const k = clamp((reach - from) * 5);
    if (!k || depth > 4) return;
    const ex = x + Math.sin(angle) * len * k, ey = y + Math.cos(angle) * len * k;
    ctx.strokeStyle = depth < 2 ? '#e8e0c2' : '#b6ac87';
    ctx.lineWidth = Math.max(.7, (4 - depth) * unit);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo((x + ex) / 2 + (dice() - .5) * 18 * unit, (y + ey) / 2, ex, ey); ctx.stroke();
    if (k < 1) return;
    for (const side of [-1, 1]) root(ex, ey, angle * .4 + side * (.35 + dice() * .6), len * (.68 + dice() * .16), depth + 1, from + .13);
  };
  const depth = Math.min(h - seedY - 20, (h - soil) * .42);
  if (m.awake && m.age > 1.5) root(cx, seedY, 0, depth * .45, 0, 0);

  /* seed */
  ctx.fillStyle = '#c3a46e';
  ctx.beginPath(); ctx.ellipse(cx, seedY, (15 + clamp(m.age / 3) * 3) * unit, 11 * unit, .35, 0, 7); ctx.fill();

  /* shoot */
  const up = clamp((m.age - 3) / 40);
  if (m.age > 3) {
    const stretch = m.light < 20 ? 1.25 : 1;
    const height = Math.min((24 + up * 330) * unit * stretch, soil - 50);
    const droop = clamp((35 - m.water) / 25);
    const sway = reduced ? 0 : Math.sin(t * .9) * 5 * unit * up;
    const point = (k) => [cx + sway * k * k + droop * 46 * unit * k ** 3, seedY - (seedY - soil + height) * k];
    const hue = m.water > 86 ? 56 : m.light < 20 ? 66 : 80, sat = m.light < 20 ? 34 : 58;
    ctx.strokeStyle = `hsl(${hue} ${sat - 8}% ${m.light < 20 ? 58 : 36}%)`;
    ctx.lineWidth = (m.light < 20 ? 3 : 3 + up * 5) * unit;
    ctx.beginPath(); ctx.moveTo(cx, seedY);
    for (let i = 1; i <= 20; i++) ctx.lineTo(...point(i / 20));
    ctx.stroke();

    const open = clamp((m.age - 6) / 6), [tx, ty] = point(.28);
    for (const side of [-1, 1]) leaf(ctx, tx, ty, 38 * unit * open, (side > 0 ? 0 : Math.PI) - side * (.35 - droop * .9), `hsl(${hue} ${sat}% 55%)`);
    for (let i = 0; i < 9; i++) {
      const size = clamp((m.age - 12 - i * 3.4) / 12);
      if (!size) continue;
      const side = i % 2 ? 1 : -1, [x, y] = point(.4 + i * .065);
      const lift = .5 - droop * 1.2 + (reduced ? 0 : Math.sin(t * 1.3 + i) * .04);
      leaf(ctx, x, y, (118 - i * 7) * unit * size, (side > 0 ? 0 : Math.PI) - side * lift, `hsl(${hue + (i % 3) * 5} ${sat}% ${30 + (i % 3) * 7 + m.light * .08}%)`);
    }
    const bud = clamp((m.age - 40) / 14), [bx, by] = point(1);
    if (bud) for (let i = 0; i < 6; i++) leaf(ctx, bx, by, 30 * unit * bud, -Math.PI / 2 + (i - 2.5) * (.18 + bud * .22), '#f1f0d8');

    /* oxygen leaving the leaves: more bubbles, faster, in good light */
    const rate = m.vigor * (m.light / 100) * up;
    ctx.strokeStyle = 'rgba(228,244,190,.85)'; ctx.lineWidth = 1;
    for (let i = 0; i < Math.round(rate * 34); i++) {
      const p = (t * (.1 + (i % 5) * .02) + i * .618) % 1;
      ctx.globalAlpha = Math.sin(p * Math.PI);
      ctx.beginPath(); ctx.arc(cx + Math.sin(i * 7.3) * 110 * unit + Math.sin(p * 6 + i) * 8, soil - height * ((i * .29) % 1) - p * 90 * unit, 2 + (i % 3), 0, 7); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /* depth ruler */
  ctx.fillStyle = 'rgba(240,238,220,.55)'; ctx.font = '10px "IBM Plex Mono", ui-monospace, monospace';
  for (let cm = 0; cm <= 20; cm += 5) {
    const y = seedY + (cm / 20) * (h - seedY - 18);
    ctx.fillRect(14, y, 10, 1); ctx.fillText(`${cm} cm`, 30, y + 3);
  }

  const leaves = m.age > 6 ? 2 + Array.from({ length: 9 }, (_, i) => m.age > 12 + i * 3.4).filter(Boolean).length : 0;
  $('#b-stage').textContent = stageName(m.age, m.awake);
  $('#b-leaves').textContent = leaves;
  $('#b-root').textContent = (Math.min(1, reach) * 18).toFixed(1);
  $('#b-oxygen').textContent = (m.vigor * (m.light / 100) * clamp(leaves / 8) * 12).toFixed(1);
  const text = advice(m);
  if ($('#b-advice').textContent !== text) $('#b-advice').textContent = text;
  for (const [key, unitText] of [['day', ''], ['light', ' %'], ['water', ' %'], ['warmth', ' °C']]) $(`#o-${key}`).textContent = Math.round(inputs[key].value) + unitText;
}

let playing = false, last = 0;
const setPlaying = (on) => { playing = on; grow.textContent = on ? 'Pause' : 'Let it grow'; };
const redraw = loop(canvas, (t) => {
  if (playing) {
    inputs.day.value = Math.min(60, +inputs.day.value + Math.min(t - last, .05) * 5);
    if (+inputs.day.value >= 60) setPlaying(false);
  }
  last = t;
  draw(t);
});
Object.values(inputs).forEach((el) => el.addEventListener('input', () => { if (el === inputs.day) setPlaying(false); redraw(); }));
grow.addEventListener('click', () => {
  if (reduced) { inputs.day.value = 60; redraw(); return; }
  if (!playing && +inputs.day.value >= 60) inputs.day.value = 0;
  setPlaying(!playing);
});
