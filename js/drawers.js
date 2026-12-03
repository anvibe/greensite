/* Seed drawers: a specimen cabinet. Open a drawer to see the discovery inside. */
import { fit, loop, seeded } from './util.js';

const finds = [
  ['Mycology', 'How two fungal networks become one', 'Time-lapse soil cameras follow the moment neighbouring hyphae meet, fuse and begin to share what each has found.', 'network'],
  ['Phyllotaxis', 'The angle that packs a seed head', 'Each new seed turns about 137.5 degrees from the last. No two line up for long, so the head fills without gaps.', 'spiral'],
  ['Germination', 'What wakes a seed after winter', 'Many seeds count cold days before they will open, which keeps an autumn warm spell from fooling them.', 'tree'],
  ['Microscopy', 'A day inside one drop of water', 'Diatoms rise toward the light and sink again, each inside a shell of glass it built itself.', 'diatom'],
  ['Moss ecology', 'How a fallen trunk turns green', 'Moss has no true roots. It drinks from rain and mist, and turns bare bark into a place other things can start.', 'moss'],
  ['Pollination', 'Why some flowers close at dusk', 'Folding the petals keeps pollen dry overnight and saves it for the insects that fly by day.', 'bloom'],
];
const $ = (s) => document.querySelector(s);
const cabinet = $('#cabinet'), canvas = $('#find-art'), search = $('#search');
let open = 0;

cabinet.innerHTML = finds.map(([tag, title], i) =>
  `<button type="button" class="drawer" aria-pressed="false"><canvas class="peek" width="168" height="168" aria-hidden="true"></canvas><span><small><em>${String(i + 1).padStart(2, '0')}</em>${tag}</small>${title}</span><i aria-hidden="true">→</i></button>`).join('');
const drawers = [...cabinet.children];

function show(i) {
  open = i;
  drawers.forEach((d, k) => d.setAttribute('aria-pressed', k === i));
  const [tag, title, text] = finds[i];
  $('#find-tag').textContent = `Drawer ${String(i + 1).padStart(2, '0')} · ${tag}`;
  $('#find-title').textContent = title;
  $('#find-text').textContent = text;
  redraw?.();
}

const dot = (ctx, x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
const line = (ctx, color, width, build) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); build(); ctx.stroke(); };

const art = {
  network(ctx, cx, cy, R, t) {
    for (const [ox, seed] of [[-R * .55, 3], [R * .55, 8]]) {
      const rnd = seeded(seed);
      const branch = (x, y, a, len, depth) => {
        if (depth > 5) return;
        const ex = x + Math.cos(a + Math.sin(t * .6 + depth + a) * .05) * len, ey = y + Math.sin(a) * len;
        line(ctx, `rgba(213,230,164,${.9 - depth * .12})`, Math.max(.5, 2.4 - depth * .4), () => { ctx.moveTo(x, y); ctx.lineTo(ex, ey); });
        for (const side of [-1, 1]) branch(ex, ey, a + side * (.3 + rnd() * .5), len * (.7 + rnd() * .12), depth + 1);
      };
      for (let k = 0; k < 5; k++) branch(cx + ox, cy, k * 1.257, R * .22, 1);
      dot(ctx, cx + ox, cy, 5, '#f1f0e6');
    }
  },
  spiral(ctx, cx, cy, R, t) {
    for (let k = 1; k < 420; k++) {
      const a = k * 2.39996 + t * .08, r = R * Math.sqrt(k / 420);
      dot(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r, .8 + (k / 420) * 3.4, `hsl(${68 + (k % 34)} 55% ${36 + (k / 420) * 34}%)`);
    }
  },
  tree(ctx, cx, cy, R, t) {
    const rnd = seeded(21);
    const branch = (x, y, a, len, depth) => {
      if (depth > 6) return;
      const b = a + Math.sin(t * .7 + depth) * .025, ex = x + Math.cos(b) * len, ey = y + Math.sin(b) * len;
      line(ctx, '#b9cc86', Math.max(.6, 5 - depth * .8), () => { ctx.moveTo(x, y); ctx.lineTo(ex, ey); });
      if (depth === 6) dot(ctx, ex, ey, 2.4, '#f1f0e6');
      for (const side of [-1, 1]) branch(ex, ey, a + side * (.25 + rnd() * .4), len * (.7 + rnd() * .12), depth + 1);
    };
    branch(cx, cy + R, -Math.PI / 2, R * .56, 1);
  },
  diatom(ctx, cx, cy, R, t) {
    for (let k = 1; k <= 6; k++) line(ctx, `rgba(213,230,164,${.75 - k * .07})`, 1, () => ctx.arc(cx, cy, R * k / 6, 0, 7));
    for (let k = 0; k < 56; k++) {
      const a = k * Math.PI / 28 + t * .05, r = R * (.42 + (k % 3) * .18);
      line(ctx, 'rgba(133,156,88,.7)', 1, () => { ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); });
      dot(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3, 'rgba(213,230,164,.85)');
    }
  },
  moss(ctx, cx, cy, R, t) {
    const rnd = seeded(33);
    for (let i = 0; i < 900; i++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * R, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * .72;
      const lean = -1.57 + (rnd() - .5) * 1.6 + Math.sin(t + i) * .05, len = 5 + rnd() * 13;
      line(ctx, `hsl(${70 + rnd() * 30} 50% ${26 + rnd() * 40}%)`, 2, () => { ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(lean) * len, y + Math.sin(lean) * len); });
    }
  },
  bloom(ctx, cx, cy, R, t) {
    const open = .5 + .5 * Math.sin(t * .45);
    for (const [count, len, shade] of [[14, 1, 66], [10, .74, 78], [7, .48, 90]]) {
      for (let i = 0; i < count; i++) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate((i / count) * 6.283 + len * 2);
        ctx.fillStyle = `hsla(75 45% ${shade}% / .5)`;
        const L = R * len * (.35 + .65 * open);
        ctx.beginPath(); ctx.ellipse(L / 2, 0, L / 2, R * len * (.07 + .09 * open), 0, 0, 7); ctx.fill();
        ctx.restore();
      }
    }
    dot(ctx, cx, cy, R * .09, '#f4e39a');
  },
};

const redraw = loop(canvas, (t) => {
  const { ctx, w, h } = fit(canvas);
  art[finds[open][3]](ctx, w / 2, h / 2, Math.min(w, h) * .4, t);
});
drawers.forEach((d, i) => d.addEventListener('click', () => show(i)));
/* a still miniature of each discovery on the front of its drawer */
drawers.forEach((d, i) => {
  const kind = finds[i][3], ctx = d.querySelector('.peek').getContext('2d');
  if (kind === 'network') art[kind](ctx, 84 + 62, 84, 112, 3.5); // close in on one of the two, so it reads small
  else art[kind](ctx, 84, 84, 66, 3.5);
});
search.addEventListener('input', () => {
  const q = search.value.trim().toLowerCase();
  let first = -1;
  drawers.forEach((d, i) => {
    const hit = finds[i].slice(0, 3).join(' ').toLowerCase().includes(q);
    d.classList.toggle('dim', !hit);
    if (hit && first < 0) first = i;
  });
  $('#no-results').hidden = first >= 0;
  if (first >= 0 && drawers[open].classList.contains('dim')) show(first);
});
function openSearch() {
  dispatchEvent(new CustomEvent('opentab', { detail: 'studies' }));
  search.focus({ preventScroll: true });
}
$('#nav-search').addEventListener('click', openSearch);
addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openSearch();
  }
});
show(0);
