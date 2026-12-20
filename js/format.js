// Money formatting. Full dollars by default; short form ($14.0M, $594K) when asked and always above $10M.
const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export function fmt$(n, { short = false } = {}) {
  n = Number(n);
  if (!isFinite(n)) return '$0';
  const s = n < 0 ? '-' : '', a = Math.abs(n);
  if (a >= 1e9) return `${s}$${(a / 1e9).toFixed(a >= 1e10 ? 0 : 1)}B`;
  if (a >= 1e8) return `${s}$${Math.round(a / 1e6)}M`;
  if (a >= 1e7 || (short && a >= 1e6) || (short && Math.round(a / 1e3) >= 1000)) return `${s}$${(a / 1e6).toFixed(1)}M`;
  if (short && a >= 1e5) return `${s}$${Math.round(a / 1e3)}K`;
  return `${s}$${nf.format(Math.round(a))}`;
}
export const fmtN = n => nf.format(Math.round(Number(n) || 0));
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function fmtDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return '';
  return `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1]} ${+m[3]}, ${m[1]}`;
}
export const fmtFull = n => { n = Number(n); return isFinite(n) ? `${n < 0 ? '-' : ''}$${nf.format(Math.round(Math.abs(n)))}` : '$0'; };
// "15,500,000", "$2.5m", "600k" -> number; NaN when nothing numeric.
export function parseMoney(t) {
  const m = /^\s*\$?\s*([0-9][0-9,]*\.?[0-9]*|\.[0-9]+)\s*([kmb])?\s*$/i.exec(String(t));
  if (!m) return NaN;
  return parseFloat(m[1].replace(/,/g, '')) * ({ k: 1e3, m: 1e6, b: 1e9 }[(m[2] || '').toLowerCase()] || 1);
}
