import { REGISTER } from './register.js';
import { caGate, composeBoard, marketPlan, matchAddress, scanText, isStated, computeStats, tokenModel, ctaGate, linkGate } from './gates.js';
import { loadTrending, loadOwn, makePoller } from './market.js';
import { initReveal, initParallax, initProgress, initSpotlight, initSky, cardLayout, reduced } from './motion.js';
import { initField, initIntro, initWordTitles, initCursor, initMagnetic, initTilt, initPathDraw, initParallaxLayers, initOffscreenPause, initFaq } from './fx.js';
import { FEATURES, STEPS, BAND_A, BAND_B, FAQ, TOKEN_COPY, CTA_COPY } from './content.js';
import { ICON_X, ICON_GITHUB } from './icons.js';
import { renderStats, renderCa, renderSocial, renderBoard, renderSkeleton, renderErrorRows, renderTicker, renderTickerSkeleton, tickerLive, setStatus, updateOwnLogo, BRAND_LOGO, el, esc } from './ui.js';
import { ICON_SEARCH } from './icons.js';

const reg = REGISTER;
const $ = (id) => document.getElementById(id);

/* ---------- header ---------- */
renderCa($('ca'), reg);
renderSocial($('social'), reg);
$('q-ico').innerHTML = ICON_SEARCH;

/* ---------- address checker (CA exempt: it is the stated record itself) ---------- */
const q = $('q'), res = $('q-res');
const VERDICTS = {
  'not-address': ['Unrecognised input', 'Input lacks address shape. Try a Solana-style or a 0x-style string.', ''],
  'none-stated': ['No record yet', 'No contract is announced, hence nothing can be confirmed. Consider any address met elsewhere unverified.', 'warn'],
  match: ['Match', 'Identical to our pinned header contract.', 'good'],
  mismatch: ['Gate warning', 'Differs from our pinned header contract. Never transfer funds there because of anything displayed here.', 'warn'],
};
q.addEventListener('input', () => {
  const v = q.value.trim(); if (!v) { res.hidden = true; return; }
  const m = matchAddress(v, reg); const [h, p, cls] = VERDICTS[m.verdict];
  const shape = m.shape === 'evm' ? ' (0x-shaped)' : m.shape === 'solana' ? ' (Solana-shaped)' : '';
  res.className = 'results ' + cls; res.innerHTML = `<h3>${esc(h)}${shape}</h3><p>${esc(p)}</p>`; res.hidden = false;
});
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('.search')) res.hidden = true; });
q.addEventListener('keydown', (e) => { if (e.key === 'Escape') res.hidden = true; });

/* ---------- address scanner over page text; the CA slot is exempt ---------- */
(function scan() {
  const clone = document.querySelector('main').cloneNode(true);
  clone.querySelectorAll('[data-ca-exempt],script,input').forEach((n) => n.remove());
  const bad = scanText(clone.textContent, reg);
  if (bad.length) console.warn('[gate] address-shaped text lacks a register match:', bad.map((b) => b.s));
})();

/* ---------- path chooser ---------- */
const GOALS = [
  { id: 'move', t: 'Watch the movers', s: 'A live look at boosted Solana coins.', a: ['Ten boosted Solana coins showing price, daily change, volume and liquidity, updated each minute.', 'Market board plus scrolling ticker.', '#market'] },
  { id: 'compare', t: 'Confirm a contract', s: 'Check an address against the record.', a: ['Our single endorsed contract address lives atop every screen. Drop any string you received into that comparison box.', 'Check box, upper hero area.', '#q'] },
  { id: 'follow', t: 'Follow along', s: 'Where updates will surface.', a: ['Official channels switch on once confirmed. Until that happens, their icons stay dimmed, pointing nowhere unverified.', 'Two icons, header right edge.', '#top'] },
  { id: 'idea', t: 'Grasp the idea', s: 'Four habits that guide us.', a: ['Learn, share, build, compare: four habits steering everything.', 'Card row beneath the board.', '#pillars-h'] },
];
const path = $('path'), goalsHost = $('goals'), answer = $('answer'), pbtn = $('path-btn');
GOALS.forEach((g) => {
  const b = el('button', 'goal', `<span><b>${esc(g.t)}</b><small>${esc(g.s)}</small></span>`); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.dataset.spot = '';
  b.addEventListener('click', () => {
    goalsHost.querySelectorAll('.goal').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    answer.innerHTML = `<div><h3>What you will find</h3><p>${esc(g.a[0])}</p></div><div><h3>Where it lives</h3><p>${esc(g.a[1])}</p><a class="btn" href="${g.a[2]}">Take me there</a></div>`; answer.hidden = false;
  });
  goalsHost.append(b);
});
pbtn.addEventListener('click', (e) => {
  e.preventDefault(); const open = path.hidden; path.hidden = !open; pbtn.setAttribute('aria-expanded', String(open));
  if (open) { path.focus({ preventScroll: true }); path.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }); }
});

/* ---------- menu tiles ---------- */
const menu = $('menu');
const TILES = [
  { n: 'Market board', l: 'Solana movers, streamed live, plus a scrolling ticker.', href: '#market', rec: null },
  { n: 'Contract', l: 'The address backing this effort.', href: '#top', rec: reg.ca, off: 'Not announced yet.' },
  { n: 'Community', l: 'Follow along on X.', href: reg.x.url, rec: reg.x, off: 'Not announced yet.' },
  { n: 'Source', l: 'Browse the repository.', href: reg.github.url, rec: reg.github, off: 'Not announced yet.' },
];
TILES.forEach((t) => {
  const live = !t.rec || isStated(t.rec);
  const body = `<span class="ti">\u25c6</span><span><span class="tile-name">${t.n}</span><span class="tile-line">${live ? t.l : t.off}</span></span>`;
  const n = live ? el('a', 'tile', body) : el('div', 'tile inert', body);
  if (live) { n.href = t.href; if (/^https?:/.test(t.href)) { n.target = '_blank'; n.rel = 'noopener noreferrer'; } } else n.setAttribute('aria-disabled', 'true');
  n.dataset.spot = ''; n.dataset.reveal = ''; menu.append(n);
});

/* ---------- pillars ---------- */
const PIL = [['01', 'Learn', 'Plain-spoken, practical lessons that stay easy to locate.'], ['02', 'Share', 'Whatever one member figures out becomes a head start for another.'], ['03', 'Build', 'Small tools and experiments that turn an idea into action.'], ['04', 'Compare', 'Each address displayed is judged against a single record, never by vibes.']];
PIL.forEach(([n, t, p]) => { const c = el('article', 'card', `<div class="card-head"><span class="card-n">${n}</span><span class="card-t">${t}</span></div><p>${p}</p>`); c.setAttribute('role', 'listitem'); c.dataset.spot = ''; c.dataset.reveal = ''; $('cards').append(c); });
$('pillars-h').id = 'pillars-h';

/* ---------- market (follows the market record only; CA state is not an input here) ---------- */
const rowsHost = $('rows'), track = $('ticker-track'), note = $('market-note');
const plan = marketPlan(reg);
const ca = caGate(reg);
let statPrev = {};
let trending = [], own = null, ownPump = null, hasData = false, ownKnown = false;

function ownLogos() { return [ownPump?.image, own?.logo, BRAND_LOGO].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i); }
function paint() {
  const board = composeBoard(reg, own, trending);
  renderBoard(rowsHost, board, ownLogos());
  statPrev = renderStats($('stat-grid'), computeStats(trending), statPrev);
  const items = (board.pinned.kind === 'own' && own ? [own] : []).concat(board.rows);
  if (items.length) { renderTicker(track, items); tickerLive(track); }
}

renderStats($('stat-grid'), null);
renderSkeleton(rowsHost); renderTickerSkeleton(track); setStatus('', 'Connecting');
if (!reduced()) { /* keep skeleton until first data */ }
if (ca.mode === 'inert') { /* row #1 placeholder is shown as soon as data lands; show it with skeleton too */ }

async function refresh() {
  try {
    trending = await loadTrending(plan);
    hasData = true; note.hidden = true; setStatus('live', 'Live'); paint();
  } catch {
    if (!hasData) { renderErrorRows(rowsHost); renderTicker(track, []); track.replaceChildren(el('span', 'tk-item', '\u2014 market source unreachable')); track.style.animation = 'none'; note.textContent = 'Market source unreachable. Showing dashes; retrying shortly.'; note.hidden = false; setStatus('err', 'Source down'); }
    else { note.textContent = 'Refresh failed. Showing last good figures.'; note.hidden = false; setStatus('err', 'Reconnecting'); }
  }
}
async function refreshOwn() {
  if (ca.mode !== 'stated') return;
  await loadOwn(plan, ca.address, (u) => {
    if (u.source === 'dex') { own = u.row; ownKnown = true; if (hasData) paint(); else renderBoard(rowsHost, composeBoard(reg, own, trending), ownLogos()); }
    else { ownPump = u; if (own) updateOwnLogo(rowsHost, ca.address, ownLogos(), own.symbol); else updateOwnLogo(rowsHost, ca.address, ownLogos(), u.pumpSymbol || 'U'); }
  });
}
if (plan.run) {
  makePoller(async () => { await Promise.allSettled([refresh(), refreshOwn()]); }, plan.pollMs).start();
}

/* ---------- deep sections ---------- */
const feats = $('feats');
FEATURES.forEach((f) => { const c = el('article', 'feat', `<div class="feat-in" data-tilt data-spot><span class="fi">${f.i}</span><h3>${esc(f.t)}</h3><p>${esc(f.p)}</p></div>`); c.setAttribute('role', 'listitem'); c.dataset.reveal = ''; feats.append(c); });
const stepsHost = $('steps');
STEPS.forEach((s, i) => { const li = el('li', 'step', `<span class="node" aria-hidden="true">${i + 1}</span><h3>${esc(s.t)}</h3><p>${esc(s.p)}</p>`); li.dataset.reveal = ''; stepsHost.append(li); });
const band = (host, words) => { const set = () => words.map((w) => `<span class="bw">${esc(w)}</span><i class="bd" aria-hidden="true"></i>`).join(''); host.innerHTML = `<div class="bset">${set()}${set()}</div><div class="bset" aria-hidden="true">${set()}${set()}</div>`; };
band($('band-a'), BAND_A); band($('band-b'), BAND_B);
initFaq($('faq-list'), FAQ);

const tm = tokenModel(reg);
$('tok-ca-line').textContent = tm.ca.mode === 'stated' ? TOKEN_COPY.stated : TOKEN_COPY.absent;
renderCa($('ca2'), reg);
const tsoc = $('tsoc');
[['x', 'X', ICON_X, tm.x], ['github', 'GitHub', ICON_GITHUB, tm.github]].forEach(([k, name, icon, g]) => {
  const inner = `<span class="tsoc-i">${icon}</span><span><b>${name}</b><small>${g.inert ? TOKEN_COPY.channel.absent : esc(g.handle || TOKEN_COPY.channel.stated)}</small></span>`;
  const n = g.inert ? el('div', 'tcard tc-inert', inner) : el('a', 'tcard', inner);
  if (g.inert) n.setAttribute('aria-disabled', 'true'); else { n.href = g.href; n.target = '_blank'; n.rel = 'noopener noreferrer'; }
  n.dataset.spot = ''; n.dataset.reveal = ''; n.dataset.rec = k; tsoc.append(n);
});
const cg = ctaGate(reg), cb = $('cta-copy');
$('cta-line').textContent = cg.copyEnabled ? CTA_COPY.stated : CTA_COPY.absent;
if (cg.copyEnabled) {
  cb.textContent = 'Copy contract';
  cb.addEventListener('click', async () => { let ok = false; try { await navigator.clipboard.writeText(cg.address); ok = true; } catch { /* clipboard blocked */ } cb.textContent = ok ? 'Copied' : 'Press Ctrl+C'; setTimeout(() => { cb.textContent = 'Copy contract'; }, 1800); });
} else { cb.textContent = 'Contract pending'; cb.disabled = true; cb.setAttribute('aria-disabled', 'true'); }

/* ---------- motion ---------- */
initIntro($('hero')); initField($('hero'), $('field')); initWordTitles(); initCursor($('cursor')); initMagnetic(); initTilt(); initPathDraw($('how')); initParallaxLayers(); initOffscreenPause();
initSky($('sky'));
initProgress($('progress')); initSpotlight(); initParallax($('hero')); initReveal();

/* ---------- card row (reference cardLayout) + sticky-header offset for anchor scrolling ---------- */
const cardsHost = $('cards');
const layoutCards = () => {
  const l = cardLayout(cardsHost.clientWidth || cardsHost.parentElement.clientWidth, PIL.length);
  cardsHost.classList.toggle('swipe', l.swipe);
  cardsHost.style.setProperty('--fd-n', l.n);
  if (l.swipe) cardsHost.style.setProperty('--swipe-w', l.w + 'px');
};
layoutCards(); addEventListener('resize', layoutCards);
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(layoutCards).observe(cardsHost.parentElement);
const topEl = $('top');
const setUnder = () => document.documentElement.style.setProperty('--under', topEl.getBoundingClientRect().height + 'px');
setUnder(); if (typeof ResizeObserver !== 'undefined') new ResizeObserver(setUnder).observe(topEl);
