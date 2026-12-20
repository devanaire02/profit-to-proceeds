// Pure tax engine. No rounding inside; callers round for display.
// filing: 'mfj' | 'single'. Every result is in dollars and never negative.
const RATES = [.10, .12, .22, .24, .32, .35, .37];
const pos = x => (x > 0 && isFinite(x) ? x : 0);
// The one place the filing key is mapped: shared limits use MFJ/S, business figures use mfj/single.
const keys = filing => filing === 'single' ? { f: 'S', b: 'single' } : { f: 'MFJ', b: 'mfj' };

export function ordTax(taxable, y, filing) {
  const t = pos(taxable), br = y[keys(filing).f].br;
  let tax = 0, lo = 0;
  for (let i = 0; i < RATES.length && t > lo; i++) {
    const hi = i < br.length ? br[i] : Infinity;
    tax += (Math.min(t, hi) - lo) * RATES[i];
    lo = hi;
  }
  return tax;
}

export function fedTax(ordinaryTaxable, gain, y, filing) {
  const raw = isFinite(ordinaryTaxable) ? ordinaryTaxable : 0, o = pos(raw);
  // Deductions beyond ordinary income offset the gain.
  const g = pos(pos(gain) + Math.min(0, raw)), f = y[keys(filing).f];
  const at = (from, to, rate) => pos(Math.min(to, o + g) - Math.max(from, o)) * rate;
  // The gain sits on top of ordinary income: 0% up to cg0, 15% up to cg15, 20% above.
  const cg = at(0, f.cg0, 0) + at(f.cg0, f.cg15, .15) + at(f.cg15, Infinity, .20);
  return ordTax(o, y, filing) + cg;
}

export function fedIncrement(baseOrdinaryTaxable, addOrdinary, addGain, y, filing) {
  const b = pos(baseOrdinaryTaxable);
  return pos(fedTax(b + (addOrdinary || 0), addGain, y, filing) - fedTax(b, 0, y, filing));
}

export function payroll(wages, y) {
  const w = pos(wages), part = Math.min(w, y.ss.wageBase) * 62 / 1000 + w * 145 / 10000;
  return { employer: part, employee: part };
}

export function addlMedicare(totalWages, y, filing) {
  return pos(totalWages - y.biz.addlMedicare[keys(filing).b]) * 9 / 1000;
}

export function seTax(net, y) {
  const n = pos(net), base = n * .9235;
  const tax = Math.min(base, y.ss.wageBase) * .124 + base * .029;
  return { tax, half: tax / 2, base };
}

export function niit(gain, magi, y, filing, applies) {
  if (!applies) return 0;
  return Math.min(pos(gain), pos(magi - y.biz.niit[keys(filing).b])) * .038;
}

// Section 199A. Scaling and the phase-in use the share of the range already crossed.
export function qbiDeduction({ qbi, w2, ubia = 0, taxableBeforeQbi, netCapGain = 0, sstb, active }, y, filing) {
  const q0 = pos(qbi), t = pos(taxableBeforeQbi), cfg = y.biz.qbi, r = cfg[keys(filing).b];
  const ratio = Math.min(1, pos(t - r.start) / r.width);
  const keep = sstb ? 1 - ratio : 1;
  const q = q0 * keep, wg = pos(w2) * keep, ub = pos(ubia) * keep;
  const base = q * .2, limit = Math.max(wg * .5, wg * .25 + ub * .025);
  let ded;
  if (ratio === 0) ded = base;
  else if (ratio >= 1) ded = Math.min(base, limit);
  else ded = base - ratio * pos(base - limit);
  ded = Math.min(ded, pos(t - netCapGain) * .2);
  if (active && q >= cfg.minQbi) ded = Math.max(ded, cfg.minDed);
  return pos(ded);
}

export function ilTax(amount, y, stateCode) {
  return stateCode === 'IL' ? pos(amount) * y.biz.il.ind : 0;
}
