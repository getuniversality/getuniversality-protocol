// Market data layer. DOM-free; fetch is injectable so scripts/prove.mjs can drive it.
import { selectPair } from './gates.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** fetch JSON with exponential backoff (base * 2^n + jitter). Throws after the last attempt. */
export async function getJson(url, { fetchImpl = fetch, tries = 3, base = 700, timeout = 9000 } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const t = ctl && setTimeout(() => ctl.abort(), timeout);
      const res = await fetchImpl(url, ctl ? { signal: ctl.signal } : undefined);
      if (t) clearTimeout(t);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch (e) { last = e; if (i < tries - 1) await sleep(base * 2 ** i + Math.random() * 250); }
  }
  throw last;
}

export function rowFromPair(pair, fallbackIcon) {
  if (!pair) return null;
  return {
    address: pair.baseToken?.address || null,
    symbol: pair.baseToken?.symbol || '?',
    name: pair.baseToken?.name || '',
    logo: pair.info?.imageUrl || fallbackIcon || null,
    price: pair.priceUsd != null ? Number(pair.priceUsd) : NaN,
    change: pair.priceChange?.h24 != null ? Number(pair.priceChange.h24) : NaN,
    volume: pair.volume?.h24 != null ? Number(pair.volume.h24) : NaN,
    liquidity: pair.liquidity?.usd != null ? Number(pair.liquidity.usd) : NaN,
    url: pair.url || null,
  };
}

/** Top-N Solana boosted tokens by totalAmount, each enriched from tokens/v1/solana/{addr}. */
export async function loadTrending(mk, opts = {}) {
  const boosts = await getJson(mk.boosts, opts);
  const seen = new Set();
  const top = (Array.isArray(boosts) ? boosts : [])
    .filter((b) => b && b.chainId === 'solana' && b.tokenAddress && !seen.has(b.tokenAddress) && seen.add(b.tokenAddress))
    .sort((a, b) => (b.totalAmount || 0) - (a.totalAmount || 0))
    .slice(0, mk.top);
  const rows = await Promise.all(top.map(async (b) => {
    try {
      const pair = selectPair(await getJson(mk.tokens + b.tokenAddress, opts));
      const r = rowFromPair(pair, b.icon);
      return r ? { ...r, address: r.address || b.tokenAddress } : null;
    } catch { return null; }
  }));
  const good = rows.filter(Boolean);
  if (!good.length) throw new Error('no market rows');
  return good;
}

/**
 * Own token: DexScreener and pump.fun start together and never wait on each other.
 * onUpdate(partial) fires as each one lands; the promise settles when both have.
 */
export function loadOwn(mk, ca, onUpdate, opts = {}) {
  const dex = getJson(mk.ownDex + ca, opts).then((j) => {
    const pair = selectPair(j?.pairs);
    if (!pair) throw new Error('no pair');
    onUpdate({ source: 'dex', row: rowFromPair(pair) });
  });
  const pump = getJson(mk.ownPump + ca, { ...opts, tries: 2 }).then((j) => {
    onUpdate({ source: 'pump', image: j?.image_uri || null, pumpSymbol: j?.symbol || null, pumpName: j?.name || null });
  });
  return Promise.allSettled([dex, pump]);
}

/** Logo priority: pump.fun image_uri -> DexScreener -> brand logo -> letter tile (null). */
export const ownLogo = (pumpImage, dexImage, brandLogo) => pumpImage || dexImage || brandLogo || null;

/** Poller: immediate run, interval, paused while hidden, immediate run on visible. */
export function makePoller(fn, ms, doc = typeof document !== 'undefined' ? document : null) {
  let timer = null, running = false;
  const tick = async () => { if (running) return; running = true; try { await fn(); } finally { running = false; } };
  const start = () => { stop(); timer = setInterval(() => { if (!doc || !doc.hidden) tick(); }, ms); };
  const stop = () => { if (timer) clearInterval(timer); timer = null; };
  const onVis = () => { if (doc && !doc.hidden) { tick(); start(); } else stop(); };
  return {
    start() { tick(); start(); doc && doc.addEventListener('visibilitychange', onVis); },
    stop() { stop(); doc && doc.removeEventListener('visibilitychange', onVis); },
    tick,
  };
}
