/* Page chrome that does not need WebGL: hero gauges and the mycelium memberships. */
import { loop, reduced } from './util.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

/* gauges */
if (!reduced) setInterval(() => {
  const t = Date.now() / 9000;
  $('#growth').textContent = (4.4 + Math.sin(t) * .3).toFixed(1);
  $('#humidity').textContent = Math.round(84 + Math.sin(t * .7) * 3);
}, 1500);

/* The cards are drops of liquid glass: a closed curve through these points, slowly breathing. */
const SHAPES = [
  [[.62, 0], [.79, .1], [.88, .29], [.99, .51], [.97, .7], [.79, .87], [.51, .99], [.3, .89], [.19, .7], [.02, .48], [.02, .35], [.17, .2], [.39, .1]],
  [[.34, 0], [.54, .07], [.76, .2], [.94, .36], [1, .57], [.88, .77], [.63, .96], [.36, .99], [.13, .88], [.02, .66], [0, .42], [.1, .16]],
];
const outline = (points, t) => {
  const p = points.map(([x, y], i) => {
    const swell = 1 + Math.sin(t * .9 + i * 1.9) * .016 - .018;
    return [.5 + (x - .5) * swell, .5 + (y - .5) * swell];
  });
  const at = (i) => p[(i + p.length) % p.length];
  const f = (n) => n.toFixed(4);
  return p.reduce((d, [x, y], i) => {
    const [a, b, c] = [at(i - 1), at(i + 1), at(i + 2)];
    return `${d}C${f(x + (b[0] - a[0]) / 6)} ${f(y + (b[1] - a[1]) / 6)} ${f(b[0] - (c[0] - x) / 6)} ${f(b[1] - (c[1] - y) / 6)} ${f(b[0])} ${f(b[1])}`;
  }, `M${f(p[0][0])} ${f(p[0][1])}`) + 'Z';
};

const wave = $('.wave');
wave.innerHTML = '<path/>'.repeat(20);
const ripple = (t) => [...wave.children].forEach((line, k) => {
  const u = k / 19;
  let d = '';
  for (let x = 8; x <= 100; x += 3) {
    const y = 79 - (x - 8) * .13 + Math.sin(x * .085 - t * 1.1 + u * 2.4) * (3 + u * 8) + (u - .5) * 9 * Math.sin(x * .034);
    d += `${d ? 'L' : 'M'}${x} ${y.toFixed(2)}`;
  }
  line.setAttribute('d', d);
  line.style.opacity = .18 + .65 * (1 - u) ** 2;
});

$$('.gauge').forEach((card, i) => {
  const paths = [$(`#blob${i + 1} path`), ...card.querySelectorAll('.edge path')];
  loop(card, (t) => {
    const d = outline(SHAPES[i], reduced ? 0 : t + i * 3);
    paths.forEach((path) => path.setAttribute('d', d));
    if (!i) ripple(reduced ? 0 : t);
  });
});

/* the gauge cards can be picked up and moved */
$$('.gauge').forEach((card) => {
  let from = null, x = 0, y = 0;
  card.addEventListener('pointerdown', (e) => {
    from = [e.clientX - x, e.clientY - y];
    card.setPointerCapture(e.pointerId);
  });
  card.addEventListener('pointermove', (e) => {
    if (!from) return;
    [x, y] = [e.clientX - from[0], e.clientY - from[1]];
    card.style.translate = `${x}px ${y}px`;
  });
  for (const type of ['pointerup', 'pointercancel']) card.addEventListener(type, () => { from = null; });
});

/* memberships: choosing one sows that many spores into the floor above */
const tiers = {
  spore: [1, 'Wander every room and keep a field notebook.'],
  hypha: [3, 'Run your own growth bench and export the readings.'],
  network: [6, 'One shared archive for a whole lab or classroom.'],
};
$$('[data-tier]').forEach((button) => button.addEventListener('click', () => {
  const [spores, text] = tiers[button.dataset.tier];
  $$('[data-tier]').forEach((b) => b.setAttribute('aria-pressed', b === button));
  $('#tier-text').textContent = text;
  for (let i = 0; i < spores; i++) $('#sow').click();
}));

/* sign-up: a demo, so the address is never sent anywhere */
$('#join').addEventListener('submit', (e) => {
  e.preventDefault();
  e.target.reset();
  $('#join-status').textContent = 'Thank you. This is a demo, so nothing was sent or saved.';
});
