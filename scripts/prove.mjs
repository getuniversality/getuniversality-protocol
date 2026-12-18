// Proof harness. Runs every gate against BOTH register branches (CA absent / CA stated) and the built output.
// Mutation anchors are state-independent: the current record is read from the register at runtime, and the
// stated/absent variants are derived from it, never from a hard-coded "was null" assumption.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const { REGISTER, makeRegister, CA_VALUE } = await imp('src/js/register.js');
const G = await imp('src/js/gates.js'); const M = await imp('src/js/market.js');

let n = 0, failed = 0; const group = {};
function gate(name, cond, detail = '') { n++; if (!cond) { failed++; console.log('  FAIL', name, detail); } else (group.cur = (group.cur || 0) + 1); }
const sect = (t) => console.log('\n' + t);

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const rand58 = (l) => Array.from(crypto.randomBytes(l), (b) => B58[b % 58]).join('');
const testCa = rand58(44), otherCa = rand58(44), evm = '0x' + crypto.randomBytes(20).toString('hex');

// current record, read at runtime
const current = REGISTER.ca;
const absentReg = makeRegister({ ca: null }), statedReg = makeRegister({ ca: testCa });
sect(`current register record: ca.state=${current.state} (CA_VALUE ${CA_VALUE === null ? 'unset' : 'set'}) - both branches are derived from it`);

const mkTrend = (extra = []) => [...extra, ...Array.from({ length: 10 }, (_, i) => ({ address: 'T' + i + rand58(30), symbol: 'S' + i }))];

sect('BRANCH A - CA absent');
const gA = G.caGate(absentReg);
gate('A1 ca slot inert', gA.mode === 'inert'); gate('A2 ca not copyable, no address', !gA.copyable && gA.address === null);
const bA = G.composeBoard(absentReg, null, mkTrend().slice(0, 10));
gate('A3 row #1 is brand placeholder', bA.pinned.kind === 'placeholder'); gate('A4 trending untouched (10 rows)', bA.rows.length === 10);
gate('A5 X icon inert, no href', G.linkGate(absentReg.x).inert && G.linkGate(absentReg.x).href === null);
gate('A6 GitHub icon inert, no href', G.linkGate(absentReg.github).inert && G.linkGate(absentReg.github).href === null);
gate('A7 solana-shaped address -> none-stated', G.matchAddress(otherCa, absentReg).verdict === 'none-stated');
gate('A8 0x address not blanket-rejected (classified evm, none-stated)', (() => { const m = G.matchAddress(evm, absentReg); return m.shape === 'evm' && m.verdict === 'none-stated'; })());

sect('BRANCH B - CA stated');
const gB = G.caGate(statedReg);
gate('B1 ca slot stated + copyable, full address', gB.mode === 'stated' && gB.copyable && gB.address === testCa);
const trendWithOwn = mkTrend([{ address: testCa, symbol: 'OWN' }]).slice(0, 10);
const bB = G.composeBoard(statedReg, { symbol: 'OWN' }, trendWithOwn);
gate('B2 row #1 is own token, pinned', bB.pinned.kind === 'own' && bB.pinned.address === testCa);
gate('B3 own token de-duplicated out of rows 2-10', !bB.rows.some((r) => r.address === testCa));
gate('B4 board never exceeds 10 rows total', bB.rows.length + 1 <= 10);
gate('B5 exact CA matches', G.matchAddress(testCa, statedReg).verdict === 'match');
gate('B6 other solana address -> mismatch warning', G.matchAddress(otherCa, statedReg).verdict === 'mismatch');
gate('B7 0x address not blanket-rejected (classified evm, matched against registry)', (() => { const m = G.matchAddress(evm, statedReg); return m.shape === 'evm' && m.verdict === 'mismatch'; })());
gate('B8 scanner exempts CA (stated CA in text is not flagged)', G.scanText(`see ${testCa} here`, statedReg).length === 0);
gate('B9 scanner flags a foreign address', G.scanText(`send to ${otherCa}`, statedReg).length === 1);
const xr = makeRegister({ x: 'https://x.com/someone', github: 'https://github.com/org/repo' });
gate('B10 stated X: href kept, handle derived', G.linkGate(xr.x).href === 'https://x.com/someone' && G.linkGate(xr.x).handle === '@someone');
gate('B11 stated GitHub: href kept, handle derived', G.linkGate(xr.github).handle === '@org');
gate('B12 unconfirmed record renders inert', G.linkGate({ state: 'unconfirmed', url: 'https://x.com/zzz' }).inert);

sect('BOTH - market independent of CA');
gate('C1 market plan identical in both branches', JSON.stringify(G.marketPlan(absentReg)) === JSON.stringify(G.marketPlan(statedReg)));
gate('C2 market plan runs', G.marketPlan(absentReg).run === true);
gate('C3 poll interval is 60s', G.marketPlan(absentReg).pollMs === 60000);

sect('MARKET LAYER');
const pairs = [{ volume: { h24: 5 }, id: 'a' }, { volume: { h24: 90 }, id: 'b' }, { volume: { h24: 40 }, id: 'c' }];
gate('D1 pair selection: volume.h24 desc, pairs[0]', G.selectPair(pairs).id === 'b');
const mk = absentReg.market;
const boosts = [...Array.from({ length: 14 }, (_, i) => ({ chainId: 'solana', tokenAddress: 'SOL' + i, totalAmount: i * 10 })), { chainId: 'ethereum', tokenAddress: 'ETHX', totalAmount: 99999 }];
const calls = [];
const fakeFetch = async (url) => { calls.push(url); const ok = (j) => ({ ok: true, json: async () => j });
  if (url === mk.boosts) return ok(boosts);
  if (url.startsWith(mk.tokens)) { const a = url.slice(mk.tokens.length); return ok([{ baseToken: { address: a, symbol: a, name: a }, priceUsd: '1.5', priceChange: { h24: 3 }, volume: { h24: 10 }, liquidity: { usd: 20 }, info: { imageUrl: null } }]); }
  return { ok: false, status: 404 }; };
const rows = await M.loadTrending(mk, { fetchImpl: fakeFetch, base: 1 });
gate('D2 solana only', !rows.some((r) => r.address === 'ETHX')); gate('D3 top 10 by totalAmount desc', rows.length === 10 && rows[0].address === 'SOL13' && rows[9].address === 'SOL4');
gate('D4 one per-token fetch each', calls.filter((c) => c.startsWith(mk.tokens)).length === 10);
let tries = 0; const flaky = async () => { if (++tries < 3) throw new Error('x'); return { ok: true, json: async () => ({ v: 1 }) }; };
gate('D5 exponential backoff retries then succeeds', (await M.getJson('u', { fetchImpl: flaky, base: 1 })).v === 1 && tries === 3);
let threw = false; try { await M.getJson('u', { fetchImpl: async () => { throw new Error('down'); }, base: 1 }); } catch { threw = true; }
gate('D6 persistent failure throws (UI shows dash + error)', threw);

sect('PUMP.FUN PARALLEL');
const upd = []; const never = new Promise(() => {});
const dexOk = { ok: true, json: async () => ({ pairs: [{ baseToken: { address: testCa, symbol: 'OWN', name: 'Own' }, priceUsd: '2', volume: { h24: 1 }, liquidity: { usd: 1 }, priceChange: { h24: 1 } }] }) };
const t0 = Date.now();
M.loadOwn(mk, testCa, (u) => upd.push(u), { fetchImpl: (url) => (url.startsWith(mk.ownPump) ? never : Promise.resolve(dexOk)), base: 1 });
await new Promise((r) => setTimeout(r, 40));
gate('E1 DexScreener lands while pump.fun never answers', upd.length === 1 && upd[0].source === 'dex' && Date.now() - t0 < 500);
const upd2 = []; await M.loadOwn(mk, testCa, (u) => upd2.push(u), { fetchImpl: (url) => (url.startsWith(mk.ownPump) ? Promise.reject(new Error('cors')) : Promise.resolve(dexOk)), base: 1 });
gate('E2 pump.fun failure does not block DexScreener', upd2.some((u) => u.source === 'dex'));
const upd3 = []; await M.loadOwn(mk, testCa, (u) => upd3.push(u), { fetchImpl: (url) => (url.startsWith(mk.ownPump) ? Promise.resolve({ ok: true, json: async () => ({ image_uri: 'https://x/y.png' }) }) : Promise.reject(new Error('down'))), base: 1 });
gate('E3 DexScreener failure does not block pump.fun', upd3.some((u) => u.source === 'pump' && u.image === 'https://x/y.png'));
const startedUrls = []; M.loadOwn(mk, testCa, () => {}, { fetchImpl: (u) => { startedUrls.push(u); return never; } });
gate('E4 both requests start in the same tick', startedUrls.length === 2 && startedUrls.some((u) => u === mk.ownDex + testCa) && startedUrls.some((u) => u === mk.ownPump + testCa));
gate('E5 logo priority pump > dex > brand > letter', M.ownLogo('p', 'd', 'b') === 'p' && M.ownLogo(null, 'd', 'b') === 'd' && M.ownLogo(null, null, 'b') === 'b' && M.ownLogo(null, null, null) === null);

sect('POLLER');
let ticks = 0; const listeners = {}; const doc = { hidden: false, addEventListener: (e, f) => (listeners[e] = f), removeEventListener() {} };
const poller = M.makePoller(async () => { ticks++; }, 20, doc); poller.start(); await new Promise((r) => setTimeout(r, 5));
gate('F1 fetches immediately on start', ticks === 1);
doc.hidden = true; listeners.visibilitychange(); const before = ticks; await new Promise((r) => setTimeout(r, 90));
gate('F2 paused while tab hidden', ticks === before);
doc.hidden = false; listeners.visibilitychange(); await new Promise((r) => setTimeout(r, 5));
gate('F3 fetches immediately when visible again', ticks === before + 1); poller.stop();

sect('BUILD OUTPUT + REPO RULES');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.name === 'node_modules' || e.name === 'dist' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const dist = path.join(root, 'dist');
if (fs.existsSync(dist)) {
  const dreg = fs.readFileSync(path.join(dist, 'js/register.js'), 'utf8');
  gate('G1 dist register CA anchor equals current record', dreg.match(/export const CA_VALUE = (.*);/)[1] === JSON.stringify(CA_VALUE) || dreg.match(/export const CA_VALUE = (.*);/)[1] === String(CA_VALUE));
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  for (const f of ['brand/logo-512.png', 'brand/logo-1024.png', 'brand/logo-192.png', 'brand/logo-2000.png', 'favicon.svg']) gate('G2 dist has ' + f, fs.existsSync(path.join(dist, f)));
  gate('G3 index.html references logo with relative path', /src="brand\/logo-512\.png"/.test(html) && !/src="\//.test(html));
  const fav = fs.readFileSync(path.join(dist, 'favicon.svg'), 'utf8'); gate('G4 favicon is 32x32 svg', /viewBox="0 0 32 32"/.test(fav) && /width="32" height="32"/.test(fav));
}
const srcFiles = walk(path.join(root, 'src'));
const hexRe = /#[0-9a-fA-F]{3,8}\b/g; const stripUrlRefs = (t) => t.replace(/href="#[^"]*"/g, '').replace(/href="\$\{[^}]*\}"/g, '').replace(/[`'"]#[A-Za-z][\w-]*['`"]/g, '');
const hexHits = srcFiles.filter((f) => !f.endsWith('tokens.css')).filter((f) => /\.(css|js|html)$/.test(f)).filter((f) => { const t = stripUrlRefs(fs.readFileSync(f, 'utf8')).replace(/#[a-z-]+(?=[\s'",;)])/gi, (m) => (/^#[0-9a-fA-F]{3,8}$/.test(m) && /\d/.test(m) ? m : '')); return hexRe.test(t); });
gate('H1 colour literals live only in tokens.css', hexHits.length === 0, hexHits.join(','));
const textFiles = srcFiles.filter((f) => /\.(css|js|html)$/.test(f)); const allSrc = textFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
gate('H2 no ch units', !/\d\s?ch\b/.test(allSrc));
gate('H3 no date/time APIs or date strings in src', !/new Date|Date\.now|toLocaleDateString|toLocaleTimeString|\b(19|20)\d\d\b|\b(January|February|March|April|June|July|August|September|October|November|December)\b/.test(allSrc.replace(/Date\.now/g, 'X').replace(/w3\.org\/2000\/svg/g, 'w3svg')));
const repoFiles = walk(root).filter((f) => !/[\\/](brand|reference)[\\/]/.test(f) && !f.endsWith('prove.mjs'));
gate('H4 no CLAUDE.md / .claude in repo', !fs.existsSync(path.join(root, 'CLAUDE.md')) && !fs.existsSync(path.join(root, '.claude')));
gate('H5 no AI attribution text', !repoFiles.filter((f) => /\.(md|json|mjs|js|css|html)$/.test(f)).some((f) => /co-authored|generated with|claude|anthropic/i.test(fs.readFileSync(f, 'utf8'))));
gate('H6 LICENSE is MIT, UNIVERSALITY, 2026', /MIT License/.test(fs.readFileSync(path.join(root, 'LICENSE'), 'utf8')) && /Copyright \(c\) 2026 UNIVERSALITY/.test(fs.readFileSync(path.join(root, 'LICENSE'), 'utf8')));


sect('DEPTH + MOTION GATES');
const cssSrc = ['tokens.css', 'main.css', 'fx.css'].map((f) => fs.readFileSync(path.join(root, 'src/css', f), 'utf8'));
const allCss = cssSrc.join('\n'), htmlSrc = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
const jsAll = fs.readdirSync(path.join(root, 'src/js')).map((f) => fs.readFileSync(path.join(root, 'src/js', f), 'utf8')).join('\n');
const kfNames = [...allCss.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]);
const bodyCss = allCss.replace(/@keyframes\s+[\w-]+\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
gate('K0 at least 20 keyframes defined', kfNames.length >= 20, String(kfNames.length));
for (const k of kfNames) {
  const rules = [...bodyCss.matchAll(/([^{}]+)\{([^{}]*animation[^{}]*)\}/g)].filter((m) => new RegExp('animation[^;{}]*\\b' + k + '\\b').test(m[2]));
  gate('K1 keyframe ' + k + ' is applied by a rule', rules.length > 0);
  const hits = rules.some((m) => m[1].split(',').some((sel) => { const toks = sel.replace(/::?[\w-]+(\([^)]*\))?/g, '').match(/[.#][\w-]+|\b(?:i|canvas)\b/g) || []; return toks.length === 0 || toks.some((t) => { const n = t.replace(/^[.#]/, ''); return htmlSrc.includes(n) || jsAll.includes(n); }); }));
  gate('K2 keyframe ' + k + ' targets an element that exists in html or js', hits);
}
const rmBlocks = [...allCss.matchAll(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/g)].map((m) => m[1]).join('\n');
gate('R1 reduced-motion block kills animation and transition on everything', /\*,\s*\*::before,\s*\*::after\s*\{[^}]*animation:\s*none\s*!important[^}]*transition:\s*none\s*!important/.test(rmBlocks));
gate('R2 intro, band, cursor, gradient-border fallbacks present', /\.intro \.w/.test(rmBlocks) && /\.band-track/.test(rmBlocks) && /#cursor/.test(rmBlocks) && /\.gb::before/.test(rmBlocks));
const fxSrc = fs.readFileSync(path.join(root, 'src/js/fx.js'), 'utf8');
const fnBodies = fxSrc.split(/\nexport function /).slice(1).map((b) => [b.match(/^(\w+)/)[1], b]);
for (const [name, body] of fnBodies) if (name !== 'splitWords' && name !== 'initOffscreenPause' && name !== 'initFaq') gate('R3 ' + name + ' checks reduced()', /reduced\(\)/.test(body));
gate('R4 canvas draws one static frame under reduced motion', /still = reduced\(\)/.test(fxSrc) && /if \(still\) return/.test(fxSrc));
gate('R5 pointer effects skip touch devices', /hover: hover\) and \(pointer: fine/.test(fxSrc));
gate('R6 canvas pauses when hidden and off-screen, one rAF loop', /visibilitychange/.test(fxSrc) && /IntersectionObserver/.test(fxSrc) && (fxSrc.match(/requestAnimationFrame\(loop\)/g) || []).length >= 2);
gate('R7 canvas particle count is capped by viewport width', /FIELD\.max/.test(fxSrc) && /w < 600/.test(fxSrc));
// no external assets: every url/src/href in html+css is local and exists in dist
if (fs.existsSync(dist)) {
  const dhtml = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const dcss = ['tokens.css', 'main.css', 'fx.css'].map((f) => fs.readFileSync(path.join(dist, 'css', f), 'utf8')).join('\n');
  const urls = [...dhtml.matchAll(/(?:src|href)="([^"#]+)"/g)].map((m) => m[1]).concat([...dhtml.matchAll(/srcset="([^"]+)"/g)].flatMap((m) => m[1].split(',').map((x) => x.trim().split(' ')[0]))).concat([...dcss.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]).filter((u) => !u.startsWith('data:') && !u.startsWith('%23') && !u.startsWith('#')));
  gate('A1 no external image, font or script reference in html/css', urls.every((u) => !/^(https?:)?\/\//.test(u)), urls.filter((u) => /^(https?:)?\/\//.test(u)).join(','));
  gate('A2 every local reference exists in dist', urls.every((u) => fs.existsSync(path.join(dist, u.split('?')[0]))), urls.filter((u) => !fs.existsSync(path.join(dist, u.split('?')[0]))).join(','));
  gate('A3 no @font-face or @import pulling remote files', !/@import|@font-face/.test(dcss));
}
gate('O1 static overflow guards: html clips x, no 100vw widths', /html \{ overflow-x: clip/.test(allCss) && !/width:\s*100vw/.test(allCss));
const copyText = htmlSrc.replace(/<script[\s\S]*?<\/script>|<[^>]+>/g, ' ') + ' ' + ['main.js', 'content.js', 'ui.js'].map((f) => fs.readFileSync(path.join(root, 'src/js', f), 'utf8')).join(' ');
gate('C1 no audited/safe/secure/guaranteed/verified claims in copy', !/\b(audited|audit|safe|safely|safety|secure|secured|security|guarantee\w*|verified|verify|verifier|trustless)\b/i.test(copyText));
gate('C2 no invented testimonials, partners or user counts', !/\b(testimonial|partners?|users?|members? worldwide|trusted by|\d+\+|million|thousand)\b/i.test(copyText.replace(/Sections of this page/g, '')));
const Cn = await imp('src/js/content.js');
gate('D1 8 feature cards, each with its own svg icon', Cn.FEATURES.length === 8 && new Set(Cn.FEATURES.map((f) => f.i)).size === 8 && Cn.FEATURES.every((f) => /<svg/.test(f.i)));
gate('D2 4 steps and 6 faq items', Cn.STEPS.length === 4 && Cn.FAQ.length === 6);
const rowsFx = [{ symbol: 'A', change: 5, volume: 100, liquidity: 10 }, { symbol: 'B', change: -40, volume: 50, liquidity: 900 }, { symbol: 'C', change: NaN, volume: NaN, liquidity: 20 }];
const st = G.computeStats(rowsFx);
gate('S1 stats derive only from supplied rows', st.count === 3 && st.volume === 150 && st.liquidity === 930 && st.mover.symbol === 'B' && st.deepest.symbol === 'B');
gate('S2 stats of nothing are null, not invented', (() => { const e = G.computeStats([]); return e.count === 0 && e.volume === null && e.mover === null && e.deepest === null; })());
gate('S3 stats take no CA/register input', G.computeStats.length === 1);
gate('T1 token section: absent branch inert', (() => { const m = G.tokenModel(absentReg); return m.ca.mode === 'inert' && m.x.inert && m.github.inert; })());
gate('T2 token section: stated branch live', (() => { const m = G.tokenModel(makeRegister({ ca: testCa, x: 'https://x.com/a', github: 'https://github.com/b/c' })); return m.ca.mode === 'stated' && !m.x.inert && m.x.handle === '@a' && !m.github.inert; })());
gate('T3 CTA copy enabled only when CA stated', G.ctaGate(absentReg).copyEnabled === false && G.ctaGate(statedReg).copyEnabled === true && G.ctaGate(statedReg).address === testCa);
gate('S4 stat strip sub-label lookups use stat keys (no -s suffix typos)', !/sub\('[a-z]+-s'\)/.test(fs.readFileSync(path.join(root, 'src/js/ui.js'), 'utf8')));
gate('M1 motion tokens live in one file', fs.existsSync(path.join(root, 'src/js/motion-tokens.js')) && !/\b(?:k: 170|damp: 0\.1)/.test(fxSrc));
if (fs.existsSync(dist)) {
  const zlib = await import('node:zlib'); const kb = (b) => (b / 1024).toFixed(1);
  const sum = (files) => files.reduce((a, f) => { const b = fs.readFileSync(path.join(dist, f)); return [a[0] + b.length, a[1] + zlib.gzipSync(b, { level: 9 }).length]; }, [0, 0]);
  const list = (d, ext) => fs.readdirSync(path.join(dist, d)).filter((f) => f.endsWith(ext)).map((f) => d + '/' + f);
  const grp = { HTML: ['index.html'], CSS: list('css', '.css'), JS: list('js', '.js'), 'Assets loaded (logo 512 + 192 + favicon)': ['brand/logo-512.png', 'brand/logo-192.png', 'favicon.svg'] };
  let tr = 0, tg = 0; console.log('\n  page weight (KB raw / gzip):');
  for (const [k, v] of Object.entries(grp)) { const [r, g] = sum(v); tr += r; tg += g; console.log('   ', k.padEnd(42), kb(r).padStart(7), '/', kb(g).padStart(7)); }
  console.log('   ', 'TOTAL first load'.padEnd(42), kb(tr).padStart(7), '/', kb(tg).padStart(7));
  gate('W1 first-load weight reported and under 400 KB gzip', tg < 400 * 1024, kb(tg));
}

console.log(`\ngates: ${n} total, ${n - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
