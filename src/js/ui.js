import { DASH, fmtPrice, fmtUsd, fmtPct, letterOf } from './format.js';
import { tweenNumber, reduced } from './motion.js';
import { ICON_X, ICON_GITHUB, ICON_COPY } from './icons.js';
import { caGate, linkGate } from './gates.js';

export const BRAND_LOGO = 'brand/logo-192.png';
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- header: CA slot + social ---------- */
export function renderCa(host, reg) {
  const g = caGate(reg); host.replaceChildren();
  host.append(el('span', 'ca-label', 'Contract address'));
  if (g.mode === 'inert') {
    host.dataset.state = 'absent';
    host.append(el('div', 'ca-value inert gb still', '<span>Not announced yet \u00b7 \u00b7 \u00b7 \u00b7 \u00b7</span>'));
    return;
  }
  host.dataset.state = 'stated';
  const b = el('button', 'ca-value gb'); b.type = 'button'; b.setAttribute('aria-label', 'Copy contract address');
  b.append(el('span', 'ca-addr', esc(g.address)), el('span', 'ca-copy', ICON_COPY + '<span class="ca-copy-t">Copy</span>'));
  const t = b.querySelector('.ca-copy-t'), c = b.querySelector('.ca-copy');
  let timer;
  b.addEventListener('click', async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(g.address); ok = true; } catch {
      const ta = el('textarea'); ta.value = g.address; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; } ta.remove();
    }
    t.textContent = ok ? 'Copied' : 'Press Ctrl+C'; c.classList.toggle('ok', ok); c.classList.remove('pop'); void c.offsetWidth; if (ok) c.classList.add('pop');
    clearTimeout(timer); timer = setTimeout(() => { t.textContent = 'Copy'; c.classList.remove('ok', 'pop'); }, 1800);
  });
  host.append(b);
}

export function renderSocial(host, reg) {
  host.replaceChildren();
  for (const [key, label, icon] of [['x', 'X', ICON_X], ['github', 'GitHub', ICON_GITHUB]]) {
    const g = linkGate(reg[key]);
    if (g.inert) {
      const s = el('span', 'soc inert', icon); s.setAttribute('role', 'img'); s.setAttribute('aria-label', label + ', not available yet'); s.setAttribute('aria-disabled', 'true'); s.title = 'Not available yet'; s.dataset.rec = key;
      host.append(s);
    } else {
      const a = el('a', 'soc', icon); a.href = g.href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('aria-label', label + (g.handle ? ' ' + g.handle : '')); a.dataset.rec = key;
      host.append(a);
    }
  }
}

/* ---------- logos ---------- */
export function logoNode(candidates, symbol, cls = '') {
  const w = el('span', 'logo ' + cls); const list = candidates.filter(Boolean); let i = 0;
  const letter = () => { w.replaceChildren(document.createTextNode(letterOf(symbol))); w.classList.add('letter'); };
  const next = () => {
    if (i >= list.length) return letter();
    const img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer'; img.decoding = 'async';
    img.onerror = () => { i++; next(); }; img.onload = () => { w.classList.remove('letter'); w.replaceChildren(img); };
    img.src = list[i];
  };
  letter(); w.classList.remove('letter'); if (list.length) next(); else letter();
  return w;
}

/* ---------- board ---------- */
const CELLS = ['price', 'chg', 'vol', 'liq'];
function cell(cls) { return el('span', 'c r ' + cls); }

function rowShell(rank, { own = false, href = null, placeholder = false } = {}) {
  const row = href ? el('a', 'row') : el('div', 'row'); row.setAttribute('role', 'row'); row.dataset.spot = '';
  if (href) { row.href = href; row.target = '_blank'; row.rel = 'noopener noreferrer'; }
  if (own) row.classList.add('own');
  if (placeholder) { row.classList.add('placeholder'); row.setAttribute('aria-disabled', 'true'); }
  row.append(el('span', 'rk', String(rank)));
  return row;
}
function fillRowData(row, d, first) {
  const prev = row._d || {};
  const set = (cls, key, fmt) => {
    const c = row.querySelector('.' + cls); if (!c) return;
    if (key === 'chg') {
      c.className = 'c r chg ' + (d.change > 0 ? 'up' : d.change < 0 ? 'down' : '');
      const f = (n) => (Number.isFinite(n) ? (n > 0 ? '\u25b2 ' : n < 0 ? '\u25bc ' : '') + fmtPct(n) : DASH);
      tweenNumber(c, first ? 0 : prev.change, d.change, f, { flash: !first }); return;
    }
    tweenNumber(c, first ? 0 : prev[key], d[key], fmt, { flash: !first });
  };
  set('price', 'price', fmtPrice); set('chg', 'chg'); set('vol', 'volume', fmtUsd); set('liq', 'liquidity', fmtUsd);
  row._d = { ...d };
}
function buildDataRow(rank, d, i, opts = {}) {
  const row = rowShell(rank, { href: d.url || null, ...opts });
  const tk = el('div', 'tk');
  tk.append(opts.logoNode || logoNode([d.logo], d.symbol), el('div', '', `<b>${esc(d.symbol)}</b><small>${esc(d.name)}</small>`));
  row.append(tk, cell('price'), cell('chg'), cell('vol'), cell('liq'));
  row.querySelector('.price').textContent = DASH;
  row.style.setProperty('--i', i); row.classList.add('enter');
  fillRowData(row, d, true);
  return row;
}

export function renderSkeleton(host, n = 10) {
  host.replaceChildren();
  for (let i = 0; i < n; i++) {
    const r = el('div', 'row sk-row'); r.setAttribute('aria-hidden', 'true');
    r.append(el('span', 'rk', '<i class="sk" style="width:16px"></i>'), Object.assign(el('div', 'tk'), { innerHTML: '<span class="logo"></span><div style="flex:1"><i class="sk" style="width:60%"></i></div>' }),
      el('span', 'c r price', '<i class="sk"></i>'), el('span', 'c r chg', '<i class="sk"></i>'), el('span', 'c r vol', '<i class="sk"></i>'), el('span', 'c r liq', '<i class="sk"></i>'));
    host.append(r);
  }
}

export function renderErrorRows(host, n = 10) {
  host.replaceChildren();
  for (let i = 0; i < n; i++) {
    const r = el('div', 'row'); r.setAttribute('role', 'row');
    r.append(el('span', 'rk', String(i + 1)), el('div', 'tk', `<span class="logo">${DASH}</span><div><b>${DASH}</b><small>unavailable</small></div>`), ...CELLS.map((c) => el('span', 'c r ' + (c === 'chg' ? 'chg' : c), DASH)));
    host.append(r);
  }
}

/** Reconcile the board in place. pinned: {kind:'placeholder'} | {kind:'own', data, logos}. */
export function renderBoard(host, board, ownLogos) {
  const prev = new Map([...host.children].filter((c) => c.dataset.key).map((c) => [c.dataset.key, c]));
  const order = []; let idx = 0;
  const wasSkeleton = host.querySelector('.sk-row') || !host.children.length || host.querySelector('[data-err]');
  if (wasSkeleton) { host.replaceChildren(); prev.clear(); }
  const place = (key, build, update) => {
    let n = prev.get(key);
    if (n) update(n); else { n = build(); n.dataset.key = key; }
    order.push(n); idx++;
  };
  const p = board.pinned;
  if (p.kind === 'placeholder') {
    place('own:placeholder', () => {
      const row = rowShell(1, { own: true, placeholder: true });
      const tk = el('div', 'tk'); const l = el('span', 'logo brand'); const img = new Image(); img.src = BRAND_LOGO; img.alt = ''; l.append(img);
      tk.append(l, el('div', '', '<b>Universality</b><small>Awaiting contract</small>'));
      row.append(tk, ...['price', 'chg', 'vol', 'liq'].map((c) => el('span', 'c r ' + c + ' ph', '\u00b7 \u00b7 \u00b7 \u00b7 \u00b7')));
      row.classList.add('enter'); row.style.setProperty('--i', 0); return row;
    }, () => {});
  } else {
    const d = p.data || { symbol: 'Universality', name: '', price: NaN, change: NaN, volume: NaN, liquidity: NaN, url: null };
    place('own:' + p.address, () => buildDataRow(1, d, 0, { own: true, logoNode: logoNode(ownLogos, d.symbol) }), (n) => { if (p.data) { fillRowData(n, p.data, false); if (p.data.url && n.tagName === 'DIV') { const a = el('a', n.className); a.href = p.data.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.dataset.spot = ''; a.dataset.key = n.dataset.key; a.setAttribute('role', 'row'); a._d = n._d; a.append(...n.childNodes); n.replaceWith(a); order[order.indexOf(n)] = a; } } });
  }
  board.rows.forEach((d, i) => place('t:' + d.address, () => buildDataRow(i + 2, d, i + 1), (n) => { n.querySelector('.rk').textContent = String(i + 2); fillRowData(n, d, false); }));
  const keep = new Set(order);
  for (const c of [...host.children]) if (!keep.has(c)) c.remove();
  order.forEach((n, i) => { if (host.children[i] !== n) host.insertBefore(n, host.children[i] || null); });
}

export function updateOwnLogo(host, address, logos, symbol) {
  const row = host.querySelector(`[data-key="own:${CSS.escape(address)}"]`); if (!row) return;
  const old = row.querySelector('.logo'); if (!old) return; old.replaceWith(logoNode(logos, symbol));
}

/* ---------- ticker ---------- */
export function renderTicker(track, items) {
  const sig = items.map((d) => d.address).join('|');
  const mk = (d) => {
    const s = el('span', 'tk-item'); s.dataset.addr = d.address;
    s.append(logoNode([d.logo], d.symbol), el('b', '', esc(d.symbol)), el('span', 'tk-p', fmtPrice(d.price)), el('span', 'tk-c ' + (d.change > 0 ? 'up' : d.change < 0 ? 'down' : ''), Number.isFinite(d.change) ? (d.change > 0 ? '\u25b2 ' : d.change < 0 ? '\u25bc ' : '') + fmtPct(d.change) : DASH));
    return s;
  };
  if (track.dataset.sig === sig) {
    track.querySelectorAll('.tk-item').forEach((s) => {
      const d = items.find((x) => x.address === s.dataset.addr); if (!d) return;
      s.querySelector('.tk-p').textContent = fmtPrice(d.price);
      const c = s.querySelector('.tk-c'); c.textContent = Number.isFinite(d.change) ? (d.change > 0 ? '\u25b2 ' : d.change < 0 ? '\u25bc ' : '') + fmtPct(d.change) : DASH; c.className = 'tk-c ' + (d.change > 0 ? 'up' : d.change < 0 ? 'down' : '');
    });
    return;
  }
  track.dataset.sig = sig; track.replaceChildren();
  const a = el('div', 'tk-set'), b = el('div', 'tk-set'); a.style.display = b.style.display = 'flex'; b.setAttribute('aria-hidden', 'true');
  items.forEach((d) => { a.append(mk(d)); b.append(mk(d)); });
  track.append(a, b); track.style.setProperty('--mq-dur', Math.max(24, items.length * 5) * 1000 + 'ms');
}
export function renderTickerSkeleton(track) { track.dataset.sig = ''; track.replaceChildren(...[0, 1, 2, 3, 4, 5].map(() => el('i', 'sk tk-sk'))); track.style.animation = 'none'; }
export function tickerLive(track) { track.style.animation = ''; }

/* ---------- status pill ---------- */
export function setStatus(state, text) {
  const p = document.getElementById('status'); p.className = 'pill ' + (state || ''); document.getElementById('status-text').textContent = text;
}
export { esc, el };

/* ---------- stat strip (values come from computeStats over live rows only) ---------- */
const STAT_DEFS = [
  { k: 'volume', label: 'Combined 24h volume', fmt: fmtUsd, num: true },
  { k: 'liquidity', label: 'Combined liquidity', fmt: fmtUsd, num: true },
  { k: 'mover', label: 'Biggest 24h mover', num: false },
  { k: 'deepest', label: 'Deepest pool', num: false },
];
export function renderStats(host, stats, prev = {}) {
  if (!host.children.length) {
    STAT_DEFS.forEach((d, i) => { const c = el('div', 'stat', `<span class="stat-l">${d.label}</span><span class="stat-v" data-k="${d.k}">${DASH}</span><span class="stat-s" data-k="${d.k}-s"></span>`); c.dataset.spot = ''; c.dataset.reveal = ''; host.append(c); });
  }
  const v = (k) => host.querySelector('[data-k="' + k + '"]'), sub = (k) => host.querySelector('[data-k="' + k + '-s"]');
  if (!stats) return prev;
  const next = {};
  for (const k of ['volume', 'liquidity']) { const n = stats[k]; tweenNumber(v(k), prev[k] ?? 0, n == null ? NaN : n, fmtUsd, { flash: prev[k] != null }); next[k] = n; }
  const m = stats.mover; v('mover').textContent = m ? m.symbol : DASH; const sm = sub('mover'); sm.textContent = m ? (m.change > 0 ? '\u25b2 ' : m.change < 0 ? '\u25bc ' : '') + fmtPct(m.change) : ''; sm.className = 'stat-s ' + (m && m.change > 0 ? 'up' : m && m.change < 0 ? 'down' : '');
  const d = stats.deepest; v('deepest').textContent = d ? d.symbol : DASH; sub('deepest').textContent = d ? fmtUsd(d.liquidity) + ' liquidity' : '';
  return next;
}
