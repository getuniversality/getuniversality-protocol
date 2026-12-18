const SUB = '\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089';
export const DASH = '\u2014';
export function fmtPrice(n) {
  if (!Number.isFinite(n)) return DASH;
  if (n >= 1000) return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (n >= 1) return '$' + n.toFixed(2);
  if (n >= 0.01) return '$' + n.toFixed(4);
  if (n === 0) return '$0';
  const z = Math.floor(-Math.log10(n)) - 1; // leading zeros after the point
  if (z >= 4) { const digits = Math.round(n * Math.pow(10, z + 1 + 3)).toString().slice(0, 4); return '$0.0' + String(z).split('').map((d) => SUB[+d]).join('') + digits; }
  return '$' + n.toFixed(z + 4);
}
export function fmtUsd(n) {
  if (!Number.isFinite(n)) return DASH;
  const a = Math.abs(n);
  const u = a >= 1e12 ? [1e12, 'T'] : a >= 1e9 ? [1e9, 'B'] : a >= 1e6 ? [1e6, 'M'] : a >= 1e3 ? [1e3, 'K'] : [1, ''];
  return '$' + (n / u[0]).toFixed(u[1] ? 2 : 0) + u[1];
}
export function fmtPct(n) {
  if (!Number.isFinite(n)) return DASH;
  return (n > 0 ? '+' : '') + n.toFixed(Math.abs(n) >= 100 ? 0 : 2) + '%';
}
export const letterOf = (s) => (String(s || '?').trim()[0] || '?').toUpperCase();
