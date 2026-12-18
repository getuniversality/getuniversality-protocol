// FX: canvas field, intro, cursor glow, magnetic buttons, tilt, word titles, path draw, parallax layers,
// off-screen pausing, FAQ. Every effect checks reduced() first and falls back to its end state with zero motion.
// Only transform / opacity / translate are animated from script. will-change is set only while an effect is live.
import { reduced } from './motion.js';
import { TILT, MAGNET, FIELD, CURSOR, INTRO, DRAW } from './motion-tokens.js';

const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- constellation field (single rAF loop; pauses when hidden or off-screen) ---------- */
export function initField(hero, canvas) {
  const ctx = canvas && canvas.getContext('2d'); if (!ctx) return;
  const cs = getComputedStyle(document.documentElement);
  const accent = cs.getPropertyValue('--color-accent').trim(), fg = cs.getPropertyValue('--color-fg').trim();
  const still = reduced(), pointer = fine() && !still;
  let w = 0, h = 0, pts = [], px = -1e4, py = -1e4, raf = 0, onScreen = true;
  const count = () => clamp(Math.round(w / FIELD.perPx), FIELD.min, w < 600 ? 40 : FIELD.max);
  const seed = () => {
    const n = count(); if (pts.length === n) return;
    pts = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * FIELD.speed, vy: (Math.random() - 0.5) * FIELD.speed, r: 1 + Math.random() * 1.6 }));
  };
  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2); w = hero.clientWidth; h = hero.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); seed(); draw();
  };
  const step = () => {
    for (const p of pts) {
      const dx = px - p.x, dy = py - p.y, d = Math.hypot(dx, dy);
      if (pointer && d < FIELD.attract && d > 1) { const f = (1 - d / FIELD.attract) * 0.05; p.vx += (dx / d) * f; p.vy += (dy / d) * f; }
      p.vx *= 0.992; p.vy *= 0.992;
      const sp = Math.hypot(p.vx, p.vy); if (sp > 1.4) { p.vx *= 1.4 / sp; p.vy *= 1.4 / sp; }
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > w) { p.vx *= -1; p.x = clamp(p.x, 0, w); }
      if (p.y < 0 || p.y > h) { p.vy *= -1; p.y = clamp(p.y, 0, h); }
    }
  };
  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 1; ctx.strokeStyle = fg;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const a = pts[i], b = pts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < FIELD.link) { ctx.globalAlpha = (1 - d / FIELD.link) * 0.22; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    ctx.fillStyle = accent;
    for (const p of pts) { ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  const loop = () => { raf = 0; step(); draw(); if (onScreen && !document.hidden) raf = requestAnimationFrame(loop); };
  const kick = () => { if (!raf && onScreen && !document.hidden && !still) raf = requestAnimationFrame(loop); };
  size();
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(size).observe(hero);
  if (still) return; // static frame only
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; kick(); }, { threshold: 0 }).observe(hero);
  document.addEventListener('visibilitychange', kick);
  if (pointer) {
    hero.addEventListener('pointermove', (e) => { const r = hero.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; });
    hero.addEventListener('pointerleave', () => { px = py = -1e4; });
  }
  kick();
}

/* ---------- intro: split hero text into words, stagger in (<1.6s) ---------- */
export function splitWords(el, startIndex = 0) {
  const text = el.textContent; el.textContent = ''; el.setAttribute('aria-label', text);
  const words = text.split(/\s+/).filter(Boolean);
  words.forEach((w, i) => {
    const s = document.createElement('span'); s.className = 'w'; s.setAttribute('aria-hidden', 'true'); s.textContent = w + (i < words.length - 1 ? '\u00a0' : '');
    s.style.setProperty('--d', INTRO.base + Math.min((startIndex + i) * INTRO.perWord, INTRO.cap)); el.append(s);
  });
  el.classList.add('split'); return words.length;
}
export function initIntro(hero) {
  const root = document.documentElement;
  if (reduced()) { root.classList.remove('intro'); return; }
  let n = 0; hero.querySelectorAll('[data-split]').forEach((el) => { n += splitWords(el, n); });
  setTimeout(() => root.classList.remove('intro'), INTRO.total);
}

/* ---------- section titles: word-by-word reveal on entering view ---------- */
export function initWordTitles(root = document) {
  const els = [...root.querySelectorAll('[data-words]')];
  if (reduced() || typeof IntersectionObserver === 'undefined') return;
  els.forEach((el) => {
    const text = el.textContent; el.textContent = ''; el.setAttribute('aria-label', text);
    text.split(/\s+/).filter(Boolean).forEach((w, i, a) => { const s = document.createElement('span'); s.className = 'tw'; s.setAttribute('aria-hidden', 'true'); s.style.setProperty('--i', i); s.textContent = w + (i < a.length - 1 ? '\u00a0' : ''); el.append(s); });
  });
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.4 });
  els.forEach((e) => io.observe(e));
  setTimeout(() => els.forEach((e) => e.classList.add('in')), 5000);
}

/* ---------- cursor glow (desktop pointers only) ---------- */
export function initCursor(el) {
  if (!el || reduced() || !fine()) return;
  let tx = -1e4, ty = -1e4, x = tx, y = ty, raf = 0;
  const loop = () => { raf = 0; x += (tx - x) * CURSOR.damp; y += (ty - y) * CURSOR.damp; el.style.transform = `translate3d(${x - CURSOR.size / 2}px,${y - CURSOR.size / 2}px,0)`; if (Math.abs(tx - x) + Math.abs(ty - y) > 0.5) raf = requestAnimationFrame(loop); };
  addEventListener('pointermove', (e) => { if (el.style.opacity !== '1') { el.style.opacity = '1'; x = e.clientX; y = e.clientY; } tx = e.clientX; ty = e.clientY; if (!raf) raf = requestAnimationFrame(loop); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { el.style.opacity = '0'; });
}

/* ---------- magnetic buttons ---------- */
export function initMagnetic(root = document) {
  if (reduced() || !fine()) return;
  root.querySelectorAll('[data-magnetic]').forEach((el) => {
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const loop = () => { raf = 0; x += (tx - x) * MAGNET.damp; y += (ty - y) * MAGNET.damp; el.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`; if (Math.abs(tx - x) + Math.abs(ty - y) > 0.05) raf = requestAnimationFrame(loop); else if (!tx && !ty) { el.style.translate = ''; el.style.willChange = ''; } };
    const go = () => { if (!raf) raf = requestAnimationFrame(loop); };
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); el.style.willChange = 'translate'; tx = clamp((e.clientX - (r.left + r.width / 2)) * MAGNET.pull, -MAGNET.max, MAGNET.max); ty = clamp((e.clientY - (r.top + r.height / 2)) * MAGNET.pull, -MAGNET.max, MAGNET.max); go(); });
    el.addEventListener('pointerleave', () => { tx = ty = 0; go(); });
  });
}

/* ---------- 3D tilt with moving spotlight ---------- */
export function initTilt(root = document) {
  if (reduced() || !fine()) return;
  root.querySelectorAll('[data-tilt]').forEach((el) => {
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const loop = () => { raf = 0; x += (tx - x) * TILT.damp; y += (ty - y) * TILT.damp; el.style.transform = `rotateX(${x.toFixed(2)}deg) rotateY(${y.toFixed(2)}deg)`; if (Math.abs(tx - x) + Math.abs(ty - y) > 0.02) raf = requestAnimationFrame(loop); else if (!tx && !ty) { el.style.transform = ''; el.style.willChange = ''; } };
    const go = () => { if (!raf) raf = requestAnimationFrame(loop); };
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); const nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5; el.style.willChange = 'transform'; tx = -ny * TILT.max * 2; ty = nx * TILT.max * 2; el.style.setProperty('--mx', e.clientX - r.left + 'px'); el.style.setProperty('--my', e.clientY - r.top + 'px'); go(); });
    el.addEventListener('pointerleave', () => { tx = ty = 0; go(); });
  });
}

/* ---------- how-it-works rail: draws as the section scrolls through ---------- */
export function initPathDraw(section) {
  if (!section) return;
  const nodes = [...section.querySelectorAll('.step')];
  const set = (p) => { section.style.setProperty('--p', p.toFixed(3)); nodes.forEach((n, i) => n.classList.toggle('on', p >= (nodes.length === 1 ? 0 : i / (nodes.length - 1)) - 0.001)); };
  if (reduced()) { set(1); return; }
  let vis = false, ticking = false;
  const calc = () => { ticking = false; const r = section.getBoundingClientRect(); set(clamp((innerHeight * DRAW.start - r.top) / (r.height * DRAW.span), 0, 1)); };
  const on = () => { if (vis && !ticking) { ticking = true; requestAnimationFrame(calc); } };
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; on(); }, { threshold: 0 }).observe(section);
  addEventListener('scroll', on, { passive: true }); addEventListener('resize', on); set(0);
}

/* ---------- parallax decoration layers: one scroll handler, only visible layers move ---------- */
export function initParallaxLayers(root = document) {
  const els = [...root.querySelectorAll('[data-parallax]')]; if (reduced() || !els.length) return;
  const vis = new Set(); let ticking = false;
  const io = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? vis.add(e.target) : vis.delete(e.target)) && on()), { rootMargin: '20% 0px' });
  const calc = () => { ticking = false; vis.forEach((el) => { const r = el.parentElement.getBoundingClientRect(); const off = r.top + r.height / 2 - innerHeight / 2; el.style.translate = `0 ${(off * Number(el.dataset.parallax)).toFixed(1)}px`; }); };
  function on() { if (!ticking) { ticking = true; requestAnimationFrame(calc); } }
  els.forEach((e) => io.observe(e)); addEventListener('scroll', on, { passive: true });
}

/* ---------- no animation runs off-screen ---------- */
export function initOffscreenPause(root = document) {
  const els = [...root.querySelectorAll('[data-pause-offscreen]')];
  if (typeof IntersectionObserver === 'undefined') return;
  const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('paused', !e.isIntersecting)), { rootMargin: '80px 0px' });
  els.forEach((e) => { e.classList.add('paused'); io.observe(e); });
}

/* ---------- FAQ accordion: grid-rows height animation, chevron rotation ---------- */
export function initFaq(host, items) {
  items.forEach(([q, a], i) => {
    const row = document.createElement('div'); row.className = 'qa'; row.dataset.spot = '';
    row.innerHTML = `<h3><button class="q" type="button" aria-expanded="false" aria-controls="ans-${i}" id="q-${i}"><span></span><i class="chev" aria-hidden="true"></i></button></h3><div class="ans" id="ans-${i}" role="region" aria-labelledby="q-${i}"><div class="ans-in"><p></p></div></div>`;
    row.querySelector('.q span').textContent = q; row.querySelector('p').textContent = a;
    const btn = row.querySelector('.q');
    btn.addEventListener('click', () => { const open = btn.getAttribute('aria-expanded') !== 'true'; btn.setAttribute('aria-expanded', String(open)); row.classList.toggle('open', open); });
    host.append(row);
  });
}
