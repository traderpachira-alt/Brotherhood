import type { Roll } from '../core/types';
/** d20'nin önden görünüşü: altıgen gövde, ortada sayının durduğu üçgen. */
export function die(n: number | string, cls = ''): string {
  return `<svg class="die ${cls}" viewBox="0 0 100 100" aria-label="${n}"><g class="body">
  <polygon class="f0" points="50,3 91,26 91,74 50,97 9,74 9,26"/><polygon class="f1" points="50,3 24,66 9,26"/><polygon class="f2" points="50,3 76,66 91,26"/>
  <polygon class="f3" points="24,66 9,26 9,74"/><polygon class="f3" points="76,66 91,26 91,74"/><polygon class="f4" points="24,66 50,97 9,74"/><polygon class="f4" points="76,66 50,97 91,74"/>
  <polygon class="f5" points="24,66 76,66 50,97"/><polygon class="top" points="50,3 76,66 24,66"/></g><text x="50" y="58">${n}</text></svg>`;
}
export const faceCls = (n: number) => (n === 20 ? 'crit' : n === 1 ? 'fumble' : '');
/** Avantajda iki zar; kullanılmayan soluk. */
export function diceRow(r: Roll, cls = ''): string {
  const k = r.dice.indexOf(r.used);
  return r.dice.map((n, i) => die(n, `${cls} ${i === k ? faceCls(n) : 'spare'}`)).join('');
}
export function animate(box: HTMLElement, r: Roll, done: () => void) {
  const quick = matchMedia('(prefers-reduced-motion: reduce)').matches;
  box.innerHTML = r.dice.map(() => die('', 'big rolling')).join('');
  const texts = [...box.querySelectorAll('text')], end = performance.now() + (quick ? 80 : 1150);
  let next = 0;
  const step = (t: number) => {
    if (t >= end) { box.innerHTML = diceRow(r, 'big landed'); if (navigator.vibrate) navigator.vibrate(r.used === 20 || r.used === 1 ? [40, 40, 80] : 25); done(); return; }
    if (t > next) { texts.forEach((x) => (x.textContent = String(1 + Math.floor(Math.random() * 20)))); next = t + 60; }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
