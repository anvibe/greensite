/* Still pictures for the two quiet sections: drawn once, and again only if their size changes. */
import { fit, seeded } from './util.js';
import { PRESS } from './press.js';

const still = (canvas, draw) => new ResizeObserver(() => {
  const { ctx, w, h } = fit(canvas);
  if (w && h) draw(ctx, w, h);
}).observe(canvas);

document.querySelectorAll('[data-plate]').forEach((canvas) => still(canvas, (ctx, w, h) => {
  const species = Number(canvas.dataset.plate);
  ctx.lineCap = ctx.lineJoin = 'round';
  /* the drawings are proportioned for the sign-up sheet, about 460 × 580 */
  const scale = w / 440;
  ctx.scale(scale, scale);
  ctx.translate(0, h / scale * .05);
  PRESS[species](ctx, 440, h / scale, seeded(species * 101 + 7), () => 1, 78);
}));

/* ridges of forest fading into morning mist */
const mist = document.querySelector('#mist');
still(mist, (ctx, w, h) => {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#e9ecdc'); sky.addColorStop(.6, '#c9d3b4'); sky.addColorStop(1, '#9db085');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  const sun = ctx.createRadialGradient(w * .5, h * .56, 0, w * .5, h * .56, h * .5);
  sun.addColorStop(0, 'rgba(255,250,224,.9)'); sun.addColorStop(1, 'rgba(255,250,224,0)');
  ctx.fillStyle = sun; ctx.fillRect(0, 0, w, h);

  const rnd = seeded(61);
  const rows = [[.66, 30, '#a9b995'], [.73, 38, '#879b73'], [.81, 50, '#617750'], [.9, 66, '#3d5232'], [.965, 84, '#22331d']];
  for (const [base, tall, color] of rows) {
    const phase = rnd() * 6.28, ground = (x) => h * base + Math.sin(x / w * 5 + phase) * h * .028;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += 12) ctx.lineTo(x, ground(x));
    ctx.lineTo(w, h); ctx.fill();
    /* rounded crowns, each a cluster of soft discs */
    for (let x = -20; x < w + 20; x += tall * (.28 + rnd() * .3)) {
      const height = tall * (.5 + rnd() * .8), foot = ground(x) + 4;
      for (let i = 0; i < 9; i++) {
        const u = i / 9, r = tall * (.3 - u * .2) * (.8 + rnd() * .4);
        ctx.beginPath(); ctx.arc(x + (rnd() - .5) * r, foot - u * height, r, 0, 6.2832); ctx.fill();
      }
    }
    const veil = ctx.createLinearGradient(0, h * (base - .06), 0, h * (base + .08));
    veil.addColorStop(0, 'rgba(233,236,220,0)'); veil.addColorStop(1, `rgba(233,236,220,${base > .95 ? 0 : .38})`);
    ctx.fillStyle = veil; ctx.fillRect(0, h * (base - .06), w, h * .14);
  }
});
