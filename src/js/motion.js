// Motion: damped-spring solver, scroll reveal, parallax, progress bar, spotlight, number tween.
// Every function degrades to its end state instantly when prefers-reduced-motion is set.
export const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Damped spring x'' = -k(x-to) - c x'. Semi-implicit Euler at a fixed 1/120s step. */
export function spring({ from = 0, to = 1, k = 170, c = 22, onUpdate, onDone }) {
  if (reduced()) { onUpdate(to); onDone && onDone(); return () => {}; }
  let x = from, v = 0, last = performance.now(), acc = 0, raf = 0, dead = false;
  const dt = 1 / 120;
  const frame = (now) => {
    if (dead) return;
    acc += Math.min(0.064, (now - last) / 1000); last = now;
    while (acc >= dt) { v += (-k * (x - to) - c * v) * dt; x += v * dt; acc -= dt; }
    onUpdate(x);
    if (Math.abs(v) < 0.0008 && Math.abs(x - to) < 0.0008) { onUpdate(to); onDone && onDone(); return; }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => { dead = true; cancelAnimationFrame(raf); };
}

/** Scroll-reveal with stagger: elements entering together are delayed 70ms apart, then sprung in. */
export function initReveal(root = document) {
  const els = [...root.querySelectorAll('[data-reveal]')];
  if (reduced() || typeof IntersectionObserver === 'undefined') { els.forEach((e) => e.classList.add('shown')); return; }
  document.documentElement.classList.add('motion');
  const run = (el, delay) => setTimeout(() => {
    el.classList.add('shown');
    spring({ onUpdate: (x) => { const t = Math.max(0, Math.min(1.2, x)); el.style.opacity = String(Math.min(1, t)); el.style.transform = `translate3d(0,${(1 - x) * 28}px,0)`; }, onDone: () => { el.style.opacity = ''; el.style.transform = ''; } });
  }, delay);
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => { io.unobserve(e.target); run(e.target, i * 70); });
  }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
  els.forEach((e) => io.observe(e));
  setTimeout(() => els.forEach((e) => e.classList.add('shown')), 4000); // fallback timer
}

/** Hero parallax: pointer + scroll, eased toward target. */
export function initParallax(hero) {
  if (reduced() || !hero) return;
  const layers = [...hero.querySelectorAll('[data-depth]')].map((el) => ({ el, d: Number(el.dataset.depth) || 0, sx: 0, sy: 0 }));
  let px = 0, py = 0, sy = 0, raf = 0;
  const loop = () => {
    raf = 0; let moving = false;
    for (const l of layers) {
      const tx = px * 18 * l.d, ty = py * 14 * l.d + sy * 0.12 * l.d;
      l.sx += (tx - l.sx) * 0.1; l.sy += (ty - l.sy) * 0.1;
      if (Math.abs(tx - l.sx) > 0.05 || Math.abs(ty - l.sy) > 0.05) moving = true;
      l.el.style.translate = `${l.sx.toFixed(2)}px ${l.sy.toFixed(2)}px`;
    }
    if (moving) raf = requestAnimationFrame(loop);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
  hero.addEventListener('pointermove', (e) => { const r = hero.getBoundingClientRect(); px = (e.clientX - r.left) / r.width - 0.5; py = (e.clientY - r.top) / r.height - 0.5; kick(); });
  hero.addEventListener('pointerleave', () => { px = py = 0; kick(); });
  addEventListener('scroll', () => { sy = Math.min(scrollY, 900); kick(); }, { passive: true });
}

export function initProgress(bar) {
  const f = () => { const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`; };
  addEventListener('scroll', f, { passive: true }); addEventListener('resize', f); f();
}

/** Spotlight: any [data-spot] tracks the pointer through --mx/--my (delegated, so it covers rows added later). */
export function initSpotlight(root = document) {
  root.addEventListener('pointermove', (e) => {
    const t = e.target.closest && e.target.closest('[data-spot]'); if (!t) return;
    const r = t.getBoundingClientRect(); t.style.setProperty('--mx', e.clientX - r.left + 'px'); t.style.setProperty('--my', e.clientY - r.top + 'px');
  }, { passive: true });
}

/** Count el's text from `from` to `to` through fmt; flashes on a change after first paint. */
export function tweenNumber(el, from, to, fmt, { flash = true, ms = 700 } = {}) {
  if (el._cancel) el._cancel();
  const show = (n) => { el.textContent = fmt(n); };
  if (!Number.isFinite(to)) { show(NaN); return; }
  if (flash && Number.isFinite(from) && from !== to) {
    const cls = to > from ? 'flash-up' : 'flash-down';
    el.classList.remove('flash-up', 'flash-down'); void el.offsetWidth; el.classList.add(cls);
  }
  if (reduced() || !Number.isFinite(from) && from !== 0) { show(to); return; }
  const t0 = performance.now(); let raf = 0, dead = false;
  const step = (now) => { if (dead) return; const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3); show(from + (to - from) * e); if (p < 1) raf = requestAnimationFrame(step); };
  el._cancel = () => { dead = true; cancelAnimationFrame(raf); };
  raf = requestAnimationFrame(step);
}

/** Sky parallax, as the reference does it: scrolls at 28% of content speed, clamped to 28vh of headroom. */
export function initSky(el) {
  if (!el || reduced()) return;
  let ticking = false;
  const on = () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = Math.min(innerHeight * 0.28, scrollY * 0.28);
      el.style.transform = `translate3d(0,${-y}px,0)`;
    });
  };
  addEventListener('scroll', on, { passive: true });
}

/** Card row rule from the reference: as many 220px cards as fit (12px gap), else a swipe row of 280px / 82% width cards. */
export function cardLayout(width, count, { min = 220, gap = 12, swipe = 280 } = {}) {
  const fit = Math.floor((width + gap) / (min + gap));
  return fit >= 2 ? { swipe: false, n: Math.min(fit, count) } : { swipe: true, n: count, w: Math.min(swipe, Math.round(width * 0.82)) };
}
