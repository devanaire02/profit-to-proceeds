/* ===================== YEARLY FIGURES =====================
   One object per source, keyed by tax year. Each year carries its source and the date it was last checked.
   FIG is the built-in copy of limits.json (devanaire02/figures); BIZ is the built-in copy of business.json.
   Both can be refreshed by loadFigures(); a published year replaces the built-in one only if it passes the
   shape and range checks and was checked no earlier. Keep this block together so it can move to a shared file. */
export const FIG = {
 2026: {
  source: 'IRS Rev. Proc. 2025-32, Notice 2025-67, Rev. Proc. 2025-19; CMS 2026 Medicare Parts A & B fact sheet; SSA 2026 COLA fact sheet; P.L. 119-21',
  lastVerified: '2026-12-17',
  docs: { rp: '2025-32', notice: '2025-67', hsa: '2025-19' },
  MFJ: { br: [24800, 100800, 211400, 403550, 512450, 768700], std: 32200, add: 1650, cg0: 98900, cg15: 613700 },
  S: { br: [12400, 50400, 105700, 201775, 256225, 640600], std: 16100, add: 2050, cg0: 49450, cg15: 545500 },
  senior: { amt: 6000, phase: .06, thr: { MFJ: 150000, S: 75000 } },
  k401: 24500, catch50: 8000, catch6063: 11250, rothCatchWage: 150000, dc: 72000, db: 290000, comp: 360000, hce: 160000,
  simple: 17000, simpleCatch: 4000, simple6063: 5250,
  ira: 7500, iraCatch: 1100, iraDed: { S: [81000, 91000], MFJ: [129000, 149000], sp: [242000, 252000] }, rothIra: { S: [153000, 168000], MFJ: [242000, 252000] },
  qcd: 111000, qcdSplit: 55000, qlac: 210000,
  hsa: { self: 4400, fam: 8750, catch: 1000 }, fsa: 3400,
  med: { partB: 202.90, partBDed: 283, partADed: 1736, partDOOP: 2100, magiYear: 2024,
         th: { S: [109000, 137000, 171000, 205000, 500000], MFJ: [218000, 274000, 342000, 410000, 750000] },
         B: [0, 81.20, 202.90, 324.60, 446.30, 487.00], D: [0, 14.50, 37.50, 60.40, 83.30, 91.00] },
  ss: { cola: .028, wageBase: 184500, earnUnder: 24480, earnFRA: 65160, maxFRA: 4152 },
  gift: { annual: 19000, exemption: 15000000, gst: 15000000, il: 4000000 },
  giving: { nonItem: { MFJ: 2000, S: 1000 }, floor: .005 }
 },
 2027: {
  source: 'IRS Rev. Proc. 2026-35, Notice 2026-66, Rev. Proc. 2026-24; CMS 2027 Medicare fact sheet; SSA 2027 COLA fact sheet; P.L. 119-21',
  lastVerified: '2026-12-17',
  docs: { rp: '2026-35', notice: '2026-66', hsa: '2026-24' },
  MFJ: { br: [25600, 104050, 218250, 416650, 529100, 793650], std: 33200, add: 1700, cg0: 102100, cg15: 633600 },
  S: { br: [12800, 52025, 109125, 208325, 264550, 661375], std: 16600, add: 2100, cg0: 51050, cg15: 563200 },
  senior: { amt: 6000, phase: .06, thr: { MFJ: 150000, S: 75000 } },
  k401: 25500, catch50: 8500, catch6063: 11750, rothCatchWage: 155000, dc: 75000, db: 300000, comp: 375000, hce: 170000,
  simple: 17500, simpleCatch: 4000, simple6063: 5250,
  ira: 7500, iraCatch: 1100, iraDed: { S: [83000, 93000], MFJ: [133000, 153000], sp: [250000, 260000] }, rothIra: { S: [158000, 173000], MFJ: [250000, 260000] },
  qcd: 114000, qcdSplit: 57000, qlac: 220000,
  hsa: { self: 4500, fam: 9000, catch: 1000 }, fsa: 3500,
  med: { partB: 209.40, partBDed: 292, partADed: 1776, partDOOP: 2400, magiYear: 2025,
         th: { S: [112000, 141000, 177000, 212000, 500000], MFJ: [224000, 282000, 354000, 424000, 750000] },
         B: [0, 83.70, 209.40, 335.00, 460.60, 502.40], D: [0, 15.40, 39.70, 64.00, 88.30, 96.40] },
  ss: { cola: .036, wageBase: 192300, earnUnder: 25560, earnFRA: 67920, maxFRA: null },
  gift: { annual: 20000, exemption: 15480000, gst: 15480000, il: 4000000 },
  giving: { nonItem: { MFJ: 2000, S: 1000 }, floor: .005 }
 }
};

export const BIZ = {
 2026: {
  source: 'IRS Rev. Proc. 2025-32 §.26; P.L. 119-21; 35 ILCS 5/201; Notice 2025-67',
  lastVerified: '2026-12-20',
  qbi: { mfj: { start: 403500, width: 150000 }, single: { start: 201750, width: 75000 }, mfs: { start: 201775, width: 75000 }, minDed: 400, minQbi: 1000 },
  niit: { mfj: 250000, single: 200000 },
  addlMedicare: { mfj: 250000, single: 200000 },
  il: { ind: .0495, repl: .015, corp: .07, corpRepl: .025 },
  fedCorp: .21,
  simpleSmall: { deferral: 18100, catch50: 3850, catch6063: 5250 },
  salt: { cap: 40400, phaseStart: 505000 },
  ref: { CA: .133, NY: .109 }
 },
 2027: {
  source: 'IRS Rev. Proc. 2026-35 §3.28; P.L. 119-21; Notice 2026-66',
  lastVerified: '2026-12-20',
  qbi: { mfj: { start: 416600, width: 150000 }, single: { start: 208300, width: 75000 }, mfs: { start: 208325, width: 75000 }, minDed: 415, minQbi: 1030 },
  niit: { mfj: 250000, single: 200000 },
  addlMedicare: { mfj: 250000, single: 200000 },
  il: { ind: .0495, repl: .015, corp: .07, corpRepl: .025 },
  fedCorp: .21,
  simpleSmall: { deferral: 19100, catch50: 3850, catch6063: 5250 },
  salt: { cap: 40804, phaseStart: 510050 },
  ref: { CA: .133, NY: .109 }
 }
};

export const FIG_KEY = 'aai_biz_figures_v1';
export const BIZ_KEY = 'aai_biz_business_v1';
export const FIG_URLS = ['https://devanaire02.github.io/figures/limits.json', 'https://raw.githubusercontent.com/devanaire02/figures/main/limits.json'];
export const BIZ_URLS = ['https://devanaire02.github.io/figures/business.json', 'https://raw.githubusercontent.com/devanaire02/figures/main/business.json'];
/* ========================================================= */

const clone = o => JSON.parse(JSON.stringify(o));
const FIG_BUILT = clone(FIG), BIZ_BUILT = clone(BIZ);

// Storage is optional: absent in Node, blocked in some browsers.
const store = {
  get(k) { try { return typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem(k) : null; } catch { return null; } },
  set(k, v) { try { if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(k, v); } catch { /* ignore */ } }
};

// Same shape as the reference. Numbers must be finite, >= 0 and < 1e8.
// null is allowed only where the built-in value is itself null (a limit not yet published).
function fits(ref, v) {
  if (ref === null) return v === null || (typeof v === 'number' && isFinite(v) && v >= 0 && v < 1e8);
  if (typeof ref === 'number') return typeof v === 'number' && isFinite(v) && v >= 0 && v < 1e8;
  if (typeof ref === 'string') return typeof v === 'string' && /^[\w .-]{1,24}$/.test(v);
  if (Array.isArray(ref)) return Array.isArray(v) && v.length === ref.length && v.every((x, i) => fits(ref[i], x));
  if (ref && typeof ref === 'object') return !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(ref).every(k => fits(ref[k], v[k]));
  return false;
}
// Every numeric leaf with a reference above zero must lie within 50%-150% of it (a typo like 40350 for 403500 fails).
// Run after fits(), so v has the same shape as ref.
function inRange(ref, v) {
  if (typeof ref === 'number') return ref <= 0 || typeof v !== 'number' || (v >= ref * .5 && v <= ref * 1.5);
  if (Array.isArray(ref)) return ref.every((r, i) => inRange(r, v[i]));
  if (ref && typeof ref === 'object') return Object.keys(ref).every(k => inRange(ref[k], v[k]));
  return true;
}
function yearOK(built, y, v) {
  if (!v || typeof v !== 'object' || typeof v.source !== 'string' || v.source.length > 600 || /[<>]/.test(v.source) || !/^\d{4}-\d{2}-\d{2}$/.test(v.lastVerified || '')) return false;
  const ref = built[y] || built[Math.max(...Object.keys(built).map(Number))];
  const r = { ...ref }; delete r.source; delete r.lastVerified;
  return fits(r, v) && inRange(r, v);
}
function yearsOf(f) {
  if (!f || typeof f !== 'object') return null;
  if (f.years && typeof f.years === 'object') return f.years;
  return Object.keys(f).length && Object.keys(f).every(k => /^\d{4}$/.test(k)) ? f : null;
}
function merge(target, built, f) {
  const years = yearsOf(f);
  if (!years) return false;
  let changed = false;
  for (const k of Object.keys(years)) {
    const y = +k, v = years[k];
    if (!/^\d{4}$/.test(k) || y < 2020 || y > 2100 || !yearOK(built, y, v)) continue;
    // Published copy wins unless the copy here was checked later (same date: published still wins).
    const cur = target[y];
    if (!cur || (v.lastVerified >= cur.lastVerified && JSON.stringify(v) !== JSON.stringify(cur))) { target[y] = v; changed = true; }
  }
  return changed;
}

export const mergeFigures = f => merge(FIG, FIG_BUILT, f);
export const mergeBiz = f => merge(BIZ, BIZ_BUILT, f);

async function pull(urls, key, mergeFn) {
  const f = globalThis.fetch;
  if (typeof f !== 'function') return false;
  for (const u of urls) {
    try {
      const r = await f(u, { cache: 'no-cache' });
      if (!r.ok) continue;
      const t = await r.text(), j = JSON.parse(t);
      if (!yearsOf(j)) continue;
      store.set(key, t);
      return mergeFn(j);
    } catch { /* try the next one */ }
  }
  return false;
}

// Last good copies from earlier visits.
function restore() {
  for (const [key, fn] of [[FIG_KEY, mergeFigures], [BIZ_KEY, mergeBiz]]) {
    try { fn(JSON.parse(store.get(key) || 'null')); } catch { /* ignore */ }
  }
}
restore();

/* Pulls newer limits.json and business.json. Resolves true if either changed the figures. */
export async function loadFigures() {
  const [a, b] = await Promise.all([pull(FIG_URLS, FIG_KEY, mergeFigures), pull(BIZ_URLS, BIZ_KEY, mergeBiz)]);
  return a || b;
}

/* Years present in both limits and business figures, oldest first. A year published in one file before the other is left out. */
export function years() {
  return Object.keys(FIG).filter(k => BIZ[k]).map(Number).sort((a, b) => a - b);
}

/* Latest such year whose January 1 is on or before today. */
export function defaultYear(today = new Date()) {
  const ys = years();
  return ys.filter(y => new Date(y, 0, 1) <= today).pop() || ys[0];
}

export const Y = year => ({ ...FIG[year], biz: BIZ[year] });
