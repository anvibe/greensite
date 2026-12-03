/* Herbarium: a pressed specimen of the chosen species, varied by whatever you type. Nothing leaves the page. */
import { fit, loop, seeded, reduced } from './util.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#sheet-canvas'), input = $('#join-input');
let text = '', started = 0, clock = 0;

const hash = (s) => [...s].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const KIND = ['silvestris', 'umbrosa', 'minor', 'aurea', 'noctis', 'pluvialis'];
/* the same six species, in the same order, as the hero */
const SPECIES = [['Fern', 'Filix'], ['Fungi', 'Sporula'], ['Seeds', 'Semina'], ['Microorganisms', 'Vitrea'], ['Moss', 'Muscella'], ['Bloom', 'Lumina']];
let species = 0;

/* Every press takes (ctx, w, h, rnd, part, hue). part(from) is how far a piece has grown, 0..1.
   Random numbers are drawn whether or not a piece shows yet, so nothing jumps while it grows. */
const STEM = '#5d5a2e';
const green = (hue, rnd) => `hsl(${hue + rnd() * 16} 34% ${28 + rnd() * 18}% / .88)`;

function leaf(ctx, x, y, a, len, wide, color) {
  if (len <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * .45, -len * wide, len, 0);
  ctx.quadraticCurveTo(len * .45, len * wide, 0, 0);
  ctx.fill(); ctx.restore();
}
function stroke(ctx, color, width, build) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); build(); ctx.stroke();
}
function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, 7); ctx.fill();
}
/* point and heading along a quadratic curve */
const along = ([ax, ay], [bx, by], [cx, cy], u) => {
  const v = 1 - u;
  return [v * v * ax + 2 * v * u * bx + u * u * cx, v * v * ay + 2 * v * u * by + u * u * cy,
    Math.atan2(v * (by - ay) + u * (cy - by), v * (bx - ax) + u * (cx - bx))];
};
function curve(ctx, from, bend, to, k, color, width) {
  if (!k) return;
  stroke(ctx, color, width, () => {
    ctx.moveTo(...from);
    for (let i = 1; i <= 24; i++) { const [x, y] = along(from, bend, to, (i / 24) * k); ctx.lineTo(x, y); }
  });
}

const PRESS = [
  function fern(ctx, w, h, rnd, part, hue) {
    const base = [w * .5, h * .82];
    for (const [i, [dx, top]] of [[-.34, .36], [.33, .3], [-.17, .18], [.19, .15], [.01, .08]].entries()) {
      const tip = [w * (.5 + dx + (rnd() - .5) * .08), h * (top + rnd() * .05)];
      const bend = [w * (.5 + dx * .18), h * (top + .1)];
      const k = part(i * .09);
      curve(ctx, base, bend, tip, k, STEM, 1.8);
      for (let j = 2; j < 21; j++) {
        const u = j / 21, [x, y, a] = along(base, bend, tip, u);
        const len = h * .085 * (1 - u * .78) * (.85 + rnd() * .3);
        for (const side of [-1, 1]) leaf(ctx, x, y, a + side * 1.1, len * part(i * .09 + u * .4), .26, green(hue, rnd));
      }
    }
  },

  function fungi(ctx, w, h, rnd, part) {
    const warm = 18 + rnd() * 30;
    for (const [i, [x, top, r]] of [[.28, .48, .14], [.7, .43, .15], [.49, .24, .22]].entries()) {
      const k = part(i * .18), lean = (rnd() - .5) * w * .07;
      const base = [w * (.5 + (x - .5) * .45), h * .78];
      const cap = [w * x + lean, h * (top + rnd() * .05)];
      const R = w * r * (.85 + rnd() * .3) * k, dome = R * (.5 + rnd() * .25);
      curve(ctx, base, [base[0], h * (top + .2)], cap, k, '#c9b58c', R * .2 + 1);
      ctx.fillStyle = `hsl(${warm + i * 5} 48% ${40 + rnd() * 14}%)`;
      ctx.beginPath(); ctx.ellipse(cap[0], cap[1], R, dome, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#d8c7a0';
      ctx.beginPath(); ctx.ellipse(cap[0], cap[1], R, R * .2, 0, 0, Math.PI); ctx.fill();
      for (let g = -9; g <= 9; g++) stroke(ctx, 'rgba(105,80,45,.45)', .8, () => {
        ctx.moveTo(cap[0], cap[1]); ctx.lineTo(cap[0] + (g / 10) * R, cap[1] + Math.sqrt(1 - (g / 10) ** 2) * R * .2);
      });
      for (let d = 0; d < 11; d++) {
        const a = Math.PI + rnd() * Math.PI, q = .25 + rnd() * .6;
        disc(ctx, cap[0] + Math.cos(a) * R * q, cap[1] + Math.sin(a) * dome * q, R * (.025 + rnd() * .035), '#f3ead2');
      }
    }
    for (let i = 0; i < 40; i++) {
      const x = w * (.34 + rnd() * .32), y = h * (.775 + rnd() * .05);
      curve(ctx, [w * .5, h * .775], [(w * .5 + x) / 2, y], [x, y + rnd() * 8], part(.3), 'rgba(120,105,70,.4)', .7);
    }
  },

  function seeds(ctx, w, h, rnd, part) {
    const head = [w * (.47 + rnd() * .06), h * .32];
    curve(ctx, [w * .5, h * .82], [w * (.36 + rnd() * .28), h * .6], head, part(0), STEM, 2.6);
    for (const side of [-1, 1]) leaf(ctx, w * .49, h * .76, -Math.PI / 2 + side * (.9 + rnd() * .3), h * .17 * part(.1), .16, green(72, rnd));
    const R = Math.min(w * .3, h * .2), count = 56 + Math.floor(rnd() * 20);
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996, r = R * (.62 + rnd() * .38), k = part(.2 + (i / count) * .35);
      const loose = rnd() < .08; // a few have already lifted away
      const reach = loose ? r * (1.35 + rnd() * .2) : r;
      const x = head[0] + Math.cos(a) * reach * k, y = head[1] + Math.sin(a) * reach * k;
      if (!loose && k) stroke(ctx, 'rgba(110,96,58,.55)', .8, () => { ctx.moveTo(...head); ctx.lineTo(x, y); });
      if (!k) continue;
      leaf(ctx, head[0] + (x - head[0]) * .45, head[1] + (y - head[1]) * .45, a, R * .13, .22, '#7a5a30');
      for (let hair = -2; hair <= 2; hair++) stroke(ctx, 'rgba(135,120,80,.7)', .7, () => {
        ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a + hair * .55) * R * .14, y + Math.sin(a + hair * .55) * R * .14);
      });
    }
    disc(ctx, head[0], head[1], R * .09, '#8a7440');
  },

  function microbes(ctx, w, h, rnd, part, hue) {
    /* threads of algae */
    for (let i = 0; i < 6; i++) {
      const from = [w * (.12 + rnd() * .76), h * (.1 + rnd() * .62)];
      const to = [w * (.12 + rnd() * .76), h * (.1 + rnd() * .62)];
      const bend = [w * (.1 + rnd() * .8), h * (.1 + rnd() * .62)];
      const k = part(i * .07);
      for (let j = 0; j <= 34; j++) {
        const u = j / 34, [x, y, a] = along(from, bend, to, u);
        if (u > k) break;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = `hsl(${hue + 10 + rnd() * 20} 38% ${34 + rnd() * 16}% / .75)`;
        ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.4, 0, 0, 7); ctx.fill(); ctx.restore();
      }
    }
    /* diatoms, round and boat-shaped */
    for (let i = 0; i < 11; i++) {
      const x = w * (.2 + (i % 3) * .3 + (rnd() - .5) * .14), y = h * (.17 + Math.floor(i / 3) * .17 + (rnd() - .5) * .07);
      const R = w * (.032 + rnd() * .045) * part(.25 + i * .04), turn = rnd() * 6.28;
      if (!R) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(turn);
      const round = i % 2 === 0, squash = round ? 1 : .34, long = round ? 1 : 1.7;
      ctx.fillStyle = 'rgba(176,158,92,.28)';
      ctx.beginPath(); ctx.ellipse(0, 0, R * long, R * squash * long, 0, 0, 7); ctx.fill();
      for (const q of [1, .62]) stroke(ctx, '#6f6a34', 1, () => ctx.ellipse(0, 0, R * long * q, R * squash * long * q, 0, 0, 7));
      for (let s = 0; s < 20; s++) {
        const a = (s / 20) * 6.283, c = Math.cos(a) * long, d = Math.sin(a) * squash * long;
        stroke(ctx, 'rgba(111,106,52,.65)', .7, () => { ctx.moveTo(c * R * .62, d * R * .62); ctx.lineTo(c * R, d * R); });
      }
      ctx.restore();
    }
  },

  function moss(ctx, w, h, rnd, part, hue) {
    for (let i = 0; i < 150; i++) {
      const u = rnd() * 2 - 1, x = w * (.5 + u * .3), y = h * (.76 + rnd() * .05);
      const length = h * (.09 + .19 * (1 - u * u)) * (.6 + rnd() * .6), k = part(rnd() * .35);
      const tip = [x + u * w * .12 + (rnd() - .5) * 26, y - length], bend = [x + (rnd() - .5) * 24, y - length * .6];
      curve(ctx, [x, y], bend, tip, k, 'rgba(93,90,46,.75)', .9);
      for (let j = 1; j <= 7; j++) {
        const t = j / 7, [px, py, a] = along([x, y], bend, tip, t);
        for (const side of [-1, 1]) leaf(ctx, px, py, a + side * .75, (7 + rnd() * 6) * (t <= k ? 1 : 0), .24, green(hue + 4, rnd));
      }
    }
    /* spore capsules on their long stalks */
    for (let i = 0; i < 11; i++) {
      const x = w * (.32 + rnd() * .36), k = part(.4 + rnd() * .2);
      const tip = [x + (rnd() - .5) * w * .22, h * (.2 + rnd() * .2)], bend = [x, h * .45];
      curve(ctx, [x, h * .68], bend, tip, k, '#9a6a3c', 1.2);
      if (k === 1) leaf(ctx, tip[0], tip[1], along([x, h * .68], bend, tip, 1)[2] + (rnd() - .5), 17, .36, '#a4552f');
    }
  },

  function bloom(ctx, w, h, rnd, part, hue) {
    const head = [w * (.47 + rnd() * .06), h * .3], base = [w * .5, h * .82], bend = [w * (.34 + rnd() * .32), h * .58];
    curve(ctx, base, bend, head, part(0), STEM, 3);
    for (const [u, side] of [[.22, -1], [.4, 1], [.6, -1]]) {
      const [x, y, a] = along(base, bend, head, u);
      leaf(ctx, x, y, a + side * (.85 + rnd() * .3), h * (.17 - u * .1) * part(u * .5), .3, green(hue, rnd));
    }
    const tone = 8 + rnd() * 40, petals = 7 + Math.floor(rnd() * 6), R = Math.min(w * .27, h * .18), twist = rnd();
    for (const [size, light] of [[1, 54], [.68, 66]]) {
      for (let i = 0; i < petals; i++) {
        leaf(ctx, head[0], head[1], (i / petals) * 6.283 + twist + size * 3, R * size * part(.35 + (1 - size) * .4) * (.9 + rnd() * .2), .42, `hsl(${tone} 52% ${light}% / .82)`);
      }
    }
    if (part(.6)) for (let i = 0; i < 40; i++) {
      const a = i * 2.39996, r = R * .17 * Math.sqrt(i / 40);
      disc(ctx, head[0] + Math.cos(a) * r, head[1] + Math.sin(a) * r, 2.2, i % 3 ? '#a9812c' : '#6d5320');
    }
  },
];

function draw(t) {
  clock = t;
  const { ctx, w, h } = fit(canvas);
  const seed = hash(text || 'spora'), rnd = seeded(seed + species * 101);
  const grown = reduced ? 1 : Math.min(1, (t - started) / 2.2);
  const part = (from) => Math.min(1, Math.max(0, (grown - from) * 2.8));
  ctx.lineCap = ctx.lineJoin = 'round';
  PRESS[species](ctx, w, h, rnd, part, 66 + (seed % 40));

  const [name, genus] = SPECIES[species];
  $('#sheet-name').textContent = `${genus} ${KIND[(seed >>> 4) % 6]}`;
  $('#sheet-no').textContent = `${name} · No. ${String((seed + species) % 10000).padStart(4, '0')}`;
}

const redraw = loop(canvas, draw);
const regrow = () => { started = clock; redraw(); };
const picks = $('.species-picks');
picks.innerHTML = SPECIES.map(([name]) => `<button type="button">${name}</button>`).join('');
function choose(i) {
  species = i;
  [...picks.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  canvas.setAttribute('aria-label', `A pressed specimen: ${SPECIES[i][0]}`);
  regrow();
}
/* choosing here turns the hero to the same species, and the other way round */
[...picks.children].forEach((b, i) => b.addEventListener('click', () => {
  choose(i);
  dispatchEvent(new CustomEvent('pickspecimen', { detail: i }));
}));
addEventListener('specimen', (e) => { if (e.detail !== species) choose(e.detail); });
choose(0);

let wait;
input.addEventListener('input', () => {
  clearTimeout(wait);
  wait = setTimeout(() => { text = input.value.trim().toLowerCase(); regrow(); }, 250);
});
$('#join').addEventListener('submit', (e) => {
  e.preventDefault();
  clearTimeout(wait);
  text = input.value.trim().toLowerCase();
  regrow();
  $('#join-status').textContent = 'Pressed and labelled. This is a demo: nothing was sent.';
});
