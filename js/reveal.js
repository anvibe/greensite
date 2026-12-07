/* Everything below the hero rises softly into place the first time it scrolls into view.
   Items in the same group follow one another. Nothing is hidden without this script or with reduced motion. */
import { reduced } from './util.js';

const GROUPS = [
  ['.intro h2', '.intro > p'],
  ['.plates figure'],
  ['.rooms-head h2', '.rooms-head p', '.room-tabs', '.deck'],
  ['.stillness h2', '.stillness p'],
  ['.soil-line', '.soil ul'],
  ['.wordmark', '.soil-end'],   // the last line rises with the name: it sits too low to cross the trigger line itself
];

if (!reduced && 'IntersectionObserver' in window) {
  const members = new Map();   // element -> everything in its group, which rises together (one after another)
  const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    for (const el of members.get(e.target)) { el.classList.add('in'); seen.unobserve(el); }
  }), { rootMargin: '0px 0px -12% 0px' });

  for (const group of GROUPS) {
    const list = [...document.querySelectorAll(group.join(','))];
    list.forEach((el, i) => {
      el.classList.add('reveal');
      el.style.setProperty('--delay', `${i * 120}ms`);
      members.set(el, list);
      seen.observe(el);
    });
  }
}
