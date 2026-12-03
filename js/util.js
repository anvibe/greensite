export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Seeded random, so generated scenery is identical on every load. */
export function seeded(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const u = (x - xi) ** 2 * (3 - 2 * (x - xi)), v = (y - yi) ** 2 * (3 - 2 * (y - yi));
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1, y * 2.1) * .3 + noise(x * 4.3, y * 4.3) * .15;

/* Size a 2D canvas to its CSS box and return a context in CSS pixels. */
export function fit(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = Math.max(1, w * dpr);
  canvas.height = Math.max(1, h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

/* Run draw(seconds) only while the element is on screen. */
export function loop(el, draw) {
  let visible = false, raf = 0;
  const open = () => !el.closest('.tabpanel:not(.active)'); // hidden tabs draw once, then rest
  const tick = (ms) => {
    draw(ms / 1000);
    raf = visible && !reduced && open() ? requestAnimationFrame(tick) : 0;
  };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(tick);
  }).observe(el);
  new ResizeObserver(() => { if (!raf) raf = requestAnimationFrame(tick); }).observe(el);
  addEventListener('tabchange', () => { if (!raf) raf = requestAnimationFrame(tick); });
  return () => { if (!raf) raf = requestAnimationFrame(tick); }; // redraw once, for reduced motion
}
