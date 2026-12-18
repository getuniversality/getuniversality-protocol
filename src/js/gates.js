// GATES: pure functions, no DOM. Every branch of the register is decided here and nowhere else.
export const isStated = (r) => !!r && r.state === 'stated' && !!(r.value || r.url);

const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const EVM = /^0x[0-9a-fA-F]{40}$/;
export const B58_SCAN = /[1-9A-HJ-NP-Za-km-z]{32,44}/g;
export const EVM_SCAN = /0x[0-9a-fA-F]{40}/g;

export const addressShape = (s) => { const t = String(s || '').trim(); return EVM.test(t) ? 'evm' : B58.test(t) ? 'solana' : null; };

/** CA slot state: stated -> copyable full address; otherwise inert placeholder. */
export function caGate(reg) {
  const r = reg.ca;
  return isStated(r) ? { mode: 'stated', address: r.value, copyable: true } : { mode: 'inert', address: null, copyable: false };
}

/** Social link rule: store URL, derive handle, no href unless stated. */
export function handleFrom(url) {
  try { const u = new URL(url); const seg = u.pathname.split('/').filter(Boolean)[0]; return seg ? '@' + seg.replace(/^@/, '') : null; } catch { return null; }
}
export function linkGate(rec) {
  return isStated(rec) ? { href: rec.url, handle: handleFrom(rec.url), inert: false } : { href: null, handle: null, inert: true };
}

/** Match an address-shaped string against the STATED registry. Never rejects a shape wholesale. */
export function matchAddress(input, reg) {
  const raw = String(input || '').trim();
  const shape = addressShape(raw);
  if (!shape) return { shape: null, verdict: 'not-address' };
  const stated = Object.entries(reg).filter(([, r]) => r && typeof r === 'object' && r.state === 'stated' && typeof r.value === 'string' && addressShape(r.value));
  if (!stated.length) return { shape, verdict: 'none-stated' };
  const hit = stated.find(([, r]) => (shape === 'evm' ? r.value.toLowerCase() === raw.toLowerCase() : r.value === raw));
  return hit ? { shape, verdict: 'match', record: hit[0] } : { shape, verdict: 'mismatch' };
}

/** Scan text for address-shaped strings; CA exempt (callers pass text with the CA slot already excluded). */
export function scanText(text, reg) {
  const found = [...(text.match(EVM_SCAN) || []), ...(text.match(B58_SCAN) || [])];
  return found.map((s) => ({ s, ...matchAddress(s, reg) })).filter((r) => r.verdict !== 'match');
}

/** Pick the deepest-volume pair. */
export const selectPair = (pairs) => (Array.isArray(pairs) && pairs.length ? [...pairs].sort((a, b) => (b?.volume?.h24 || 0) - (a?.volume?.h24 || 0))[0] : null);

/** Row #1 + trending 2..N, own token pinned and de-duplicated. */
export function composeBoard(reg, own, trending) {
  const ca = caGate(reg);
  if (ca.mode === 'inert') return { pinned: { kind: 'placeholder' }, rows: trending.slice(0, 10) };
  const rows = trending.filter((t) => t.address !== ca.address).slice(0, 9);
  return { pinned: { kind: 'own', data: own || null, address: ca.address }, rows };
}

/** Market behaviour is a function of the market record only; CA state is deliberately not an input. */
export const marketPlan = (reg) => (reg.market.state === 'stated' ? { run: true, ...reg.market } : { run: false });

/** Stat strip: derived ONLY from the live market rows. No constants, no CA input. */
export function computeStats(rows) {
  const ok = (n) => Number.isFinite(n);
  const r = (rows || []).filter(Boolean);
  const sum = (k) => r.reduce((a, x) => a + (ok(x[k]) ? x[k] : 0), 0);
  const has = (k) => r.some((x) => ok(x[k]));
  const pick = (k, abs) => r.filter((x) => ok(x[k])).reduce((b, x) => (!b || (abs ? Math.abs(x[k]) > Math.abs(b[k]) : x[k] > b[k]) ? x : b), null);
  const mover = pick('change', true), deep = pick('liquidity', false);
  return {
    count: r.length,
    volume: has('volume') ? sum('volume') : null,
    liquidity: has('liquidity') ? sum('liquidity') : null,
    mover: mover ? { symbol: mover.symbol, change: mover.change } : null,
    deepest: deep ? { symbol: deep.symbol, liquidity: deep.liquidity } : null,
  };
}

/** Token + channels section model: both register branches. */
export function tokenModel(reg) {
  return { ca: caGate(reg), x: linkGate(reg.x), github: linkGate(reg.github) };
}

/** Final call-to-action: copy is only live while the CA is stated. */
export const ctaGate = (reg) => { const g = caGate(reg); return { copyEnabled: g.copyable, address: g.address }; };
