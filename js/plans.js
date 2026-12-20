// Plan rules and small pure helpers for "While you own it". No rounding; amounts in dollars, never negative.
const pos = x => (x > 0 && isFinite(x) ? x : 0);

// 401(k) room for one person. Catch-up: 50-59 and 64+ catch50, 60-63 catch6063, none under 50.
// dcRoom is the section 415(c) limit: the lesser of the year's dc limit and 100% of pay. Catch-up sits outside it.
export function planLimits(age, comp, y) {
  const c = pos(comp), deferral = Math.min(y.k401, c);
  const amt = age >= 60 && age <= 63 ? y.catch6063 : age >= 50 ? y.catch50 : 0;
  return { deferral, catchUp: Math.min(amt, pos(c - deferral)), dcRoom: Math.min(y.dc, c) };
}

// SIMPLE IRA deferral room (no section 415(c) link). small: employer with 25 or fewer employees (SECURE 2.0 section 117).
export function simpleLimits(age, comp, y, small = false) {
  const L = small && y.biz?.simpleSmall ? y.biz.simpleSmall : { deferral: y.simple, catch50: y.simpleCatch, catch6063: y.simple6063 };
  const c = pos(comp), deferral = Math.min(L.deferral, c);
  const amt = age >= 60 && age <= 63 ? L.catch6063 : age >= 50 ? L.catch50 : 0;
  return { deferral, catchUp: Math.min(amt, pos(c - deferral)) };
}

// Rough cash balance starting figure by age. An actuary sets the real amount.
export function cbDefault(age) {
  return age < 45 ? 60000 : age < 50 ? 90000 : age < 55 ? 130000 : age < 60 ? 200000 : 260000;
}

// Self-employment tax with wages on the same return.
// ownWages: this person's W-2 wages, which use up the Social Security wage base first (section 1402(b)(1)).
// jointWages: all W-2 wages on the return, which lower the 0.9% additional Medicare threshold (section 1401(b)(2)).
// half is the deductible half; the 0.9% (addl) is not part of it.
export function selfEmployment(net, { ownWages = 0, jointWages = 0 } = {}, y, filing) {
  const base = pos(net) * .9235;
  if (base < 400) return { tax: 0, half: 0, base, addl: 0 };
  const tax = Math.min(base, pos(y.ss.wageBase - ownWages)) * .124 + base * .029;
  const thr = y.biz.addlMedicare[filing === 'single' ? 'single' : 'mfj'];
  return { tax, half: tax / 2, base, addl: pos(base - pos(thr - jointWages)) * .009 };
}

// Plan cost for employees (labeled, editable assumptions in the spec).
// 401(k): safe harbor 3% of pay (or a 4% match); +5% gateway when profit sharing is above safe harbor or a
// cash balance plan is on; +1% more with a cash balance plan. SEP: the owner's rate. SIMPLE: 3% match.
export function staffPlanCost({ staffTotal, k401, sepRate = 0, simple, safeHarbor, gateway, cb }) {
  const t = pos(staffTotal);
  if (!t) return 0;
  if (simple) return t * .03;
  if (sepRate) return t * sepRate;
  if (!k401 && !gateway && !cb) return 0;
  return t * ((k401 ? (safeHarbor === 'match4' ? .04 : .03) : 0) + (gateway ? .05 : 0) + (cb ? .01 : 0));
}

// The same contribution each year, made at each year's end, grown at g until the sale.
export function grownBalance(perYear, years, g) {
  const n = Math.max(0, Math.floor(years || 0)), c = pos(perYear);
  if (!n || !c) return 0;
  return g ? c * ((1 + g) ** n - 1) / g : c * n;
}
