// "While you own it": one year of a business owner's money, for four entity types. Pure; no rounding.
// ownYear(inp, y) follows profit (before the owner's and spouse's pay) into floors that add up to the profit.
import { fedTax, payroll, addlMedicare, niit, qbiDeduction, ilTax } from './tax.js';
import { planLimits, simpleLimits, cbDefault, selfEmployment, staffPlanCost, grownBalance } from './plans.js';
export { planLimits, cbDefault } from './plans.js';

// The mock-up client. The page sets year (defaultYear(today)).
export const DEFAULTS = {
  entity: 's', filing: 'mfj', state: 'IL', works: true, sstb: false,
  profit: 900000, salary: 300000, spouseSalary: 60000, age: 58, spouseAge: 56, saleAge: 65,
  payroll: 'spouse', staffCount: 0, staffPay: 55000,
  plans: { k401: true, ps: true, cb: true, sep: false, simple: false, hsa: true },
  cbAmount: null, planFees: 4000, safeHarbor: '3pct', growth: .06,
  price: 14000000, basis: 2000000, recap: 1500000, noteShare: .4, noteYears: 5, crtShare: .2,
  familyYears: 10, ptetSale: true, otherIncome: null
};

const pos = x => (x > 0 && isFinite(x) ? x : 0);
// When costs exceed the profit, these shrink in this order.
const ORDER = ['cb', 'ownerPs', 'spousePs', 'hsa', 'sep', 'simple', 'deferral', 'salary', 'spouseSalary'];
const PAY = new Set(['salary', 'spouseSalary']);
const KIND_REMAINDER = new Set(['passthrough', 'corpTax', 'dividend', 'retained']);

// One pass of the year. caps: upper limits set by the shrink loop.
// fixed: for the "without the contributions" return, keeps staff cost and fees and zeroes the household's own.
function model(inp, y, caps, fixed) {
  const e = inp.entity, f = inp.filing === 'single' ? 'single' : 'mfj', married = f === 'mfj';
  const P = inp.plans || {}, zero = !!fixed, works = !!inp.works, ilOn = inp.state !== 'none';
  const cap = (k, v) => Math.min(pos(v), caps[k] ?? Infinity);
  const live = k => (caps[k] ?? Infinity) > 0;
  const simpleOn = !!P.simple, k401 = !simpleOn && !!P.k401, psOn = !simpleOn && !!P.ps, cbOn = !simpleOn && !!P.cb;
  const sepOn = !simpleOn && !k401 && !psOn && !!P.sep;
  const anyPlan = simpleOn || k401 || psOn || cbOn || sepOn;
  const pass = e === 'sole' || e === 'llp';
  const profit = pos(inp.profit);
  const staffTotal = inp.payroll === 'staff' ? pos(inp.staffCount) * pos(inp.staffPay) : 0;
  const fees = fixed ? fixed.fees : anyPlan ? Math.min(pos(inp.planFees), profit) : 0;
  const sal = e === 'sole' ? 0 : cap('salary', inp.salary);
  const sp = married && inp.payroll !== 'solo' ? cap('spouseSalary', inp.spouseSalary) : 0;
  const cbLive = cbOn && live('cb');
  const small = 1 + (sp ? 1 : 0) + (inp.payroll === 'staff' ? pos(inp.staffCount) : 0) <= 25;   // SECURE 2.0 section 117
  const psRate = cbLive ? .06 : .25;   // section 404(a)(7): with a cash balance plan, profit sharing above 6% of pay counts against the limit

  // Spouse: a W-2 employee in every entity.
  const spouse = { def: 0, catchUp: 0, ps: 0, sep: 0, simpleMatch: 0 };
  if (!zero && sp) {
    const pay = Math.min(sp, y.comp);
    if (simpleOn) {
      const l = simpleLimits(inp.spouseAge, sp, y, small);
      Object.assign(spouse, { def: l.deferral, catchUp: l.catchUp, simpleMatch: .03 * pay });
    } else {
      const l = planLimits(inp.spouseAge, sp, y);
      if (k401) Object.assign(spouse, { def: l.deferral, catchUp: l.catchUp });
      if (psOn) spouse.ps = cap('spousePs', Math.min(psRate * pay, l.dcRoom - spouse.def));
      if (sepOn) spouse.sep = Math.min(.25 * pay, l.dcRoom);
    }
  }
  const spouseEmp = spouse.ps + spouse.sep + spouse.simpleMatch;
  const ownerW2 = pass ? 0 : sal;
  const pay = payroll(ownerW2, y).employer + payroll(sp, y).employer;
  const staffCost = fixed ? fixed.staffCost : staffPlanCost({
    staffTotal, k401, simple: simpleOn, sepRate: sepOn ? .25 : 0, safeHarbor: inp.safeHarbor,
    gateway: (psOn && live('ownerPs')) || cbLive, cb: cbLive
  });

  // Sole owner and partner: self-employment earnings set the plan room.
  let seNet = 0, distShare = 0, se = { tax: 0, half: 0, base: 0, addl: 0 };
  if (e === 'sole') seNet = profit - sp - payroll(sp, y).employer - spouseEmp - staffCost - fees;
  // Illinois replacement tax: 1.5% of an S corporation's or partnership's income each year (deductible federally).
  const replRate = ilOn && (e === 's' || e === 'llp') ? y.biz.il.repl : 0;
  let ilRepl = 0;
  if (e === 'llp') {
    const base = profit - sal - sp - payroll(sp, y).employer - spouseEmp - staffCost - fees;
    ilRepl = pos(base) * replRate;
    distShare = base - ilRepl;
    seNet = sal + (works ? pos(distShare) : 0);
  }
  if (pass) se = selfEmployment(seNet, { ownWages: 0, jointWages: sp }, y, f);
  const comp = pass ? pos(seNet - se.half) : sal;   // earned income before the owner's own contributions

  const own = { def: 0, catchUp: 0, ps: 0, cb: 0, sep: 0, simpleMatch: 0, hsa: 0 };
  if (!zero) {
    const capPay = Math.min(comp, y.comp);
    const deferCap = e === 'sole' ? caps.deferral ?? Infinity : Infinity;
    if (simpleOn) {
      const l = simpleLimits(inp.age, comp, y, small);
      own.def = Math.min(l.deferral, deferCap); own.catchUp = Math.min(l.catchUp, Math.max(0, deferCap - own.def));
      own.simpleMatch = cap('simple', .03 * capPay);
    } else {
      const l = planLimits(inp.age, comp, y);
      if (k401) { own.def = Math.min(l.deferral, deferCap); own.catchUp = Math.min(l.catchUp, Math.max(0, deferCap - own.def)); }
      if (cbOn) own.cb = cap('cb', Math.min(inp.cbAmount ?? cbDefault(inp.age), pass ? comp : Infinity));
      // Sole/partner: pay for the plan is earned income less the owner's own contributions, so 25% of it is 20%.
      const psBase = pass ? pos(comp - own.cb) / (1 + psRate) : capPay;
      if (psOn) own.ps = cap('ownerPs', Math.min(psRate * Math.min(psBase, y.comp), l.dcRoom - own.def));
      if (sepOn) own.sep = cap('sep', Math.min(.25 * Math.min(pass ? comp / 1.25 : capPay, y.comp), l.dcRoom));
    }
    if (P.hsa) own.hsa = cap('hsa', married ? y.hsa.fam : y.hsa.self);
  }
  const ownEmp = own.ps + own.cb + own.sep + own.simpleMatch + own.hsa;

  // Floors (in picture order) and what's left.
  const fl = [];
  const add = (id, label, amount, kind) => { if (amount > 0) fl.push({ id, label, amount, kind }); };
  add('salary', e === 'llp' ? 'Your guaranteed payment' : 'Your salary', sal, 'salary');
  add('spouseSalary', "Spouse's salary", sp, 'salary');
  if (e === 'sole') add('ownerDeferral', simpleOn ? 'Your SIMPLE deferral' : 'Your 401(k) deferral', own.def + own.catchUp, 'plan');
  add('ownerPs', 'Your profit sharing', own.ps, 'plan');
  add('spousePs', "Spouse's profit sharing", spouse.ps, 'plan');
  add('sep', 'SEP contributions', own.sep + spouse.sep, 'plan');
  add('simpleMatch', 'SIMPLE match', own.simpleMatch + spouse.simpleMatch, 'plan');
  add('cb', 'Cash balance plan', own.cb, 'plan');
  add('hsa', 'Health savings account', own.hsa, 'plan');
  add('staffPlan', 'Plan cost for employees', staffCost, 'plan');
  add('payroll', pass ? "Payroll tax on spouse's pay" : "Payroll tax (company's half)", pay, 'payroll');
  add('seTax', 'Self-employment tax', se.tax, 'payroll');
  add('fees', 'Plan fees', fees, 'fees');

  let remainder;
  if (e === 'sole') remainder = seNet - se.tax - own.def - own.catchUp - ownEmp;
  else if (e === 'llp') remainder = distShare - ownEmp - se.tax;
  else {
    const base = profit - sal - sp - spouseEmp - ownEmp - staffCost - pay - fees;
    if (e === 's') ilRepl = pos(base) * replRate;
    remainder = base - ilRepl;
  }
  add('ilRepl', 'Illinois replacement tax', ilRepl, 'corpTax');
  const left = pos(remainder);

  const corp = { taxable: 0, fed: 0, il: 0 };
  let dividend = 0;
  if (e === 'c') {
    const B = y.biz.il;
    corp.taxable = left;
    corp.il = ilOn ? left * (B.corp + B.corpRepl) : 0;   // Illinois 7% + 2.5% replacement, deducted federally
    corp.fed = pos(left - corp.il) * y.biz.fedCorp;
    dividend = pos(left - corp.il - corp.fed);
    fl.push({ id: 'corpTaxFed', label: 'Federal company tax', amount: corp.fed, kind: 'corpTax' });
    if (corp.il > 0) fl.push({ id: 'corpTaxIl', label: 'Illinois company tax', amount: corp.il, kind: 'corpTax' });
    fl.push({ id: 'dividend', label: 'Paid to you as a dividend', amount: dividend, kind: 'dividend' });
  } else {
    fl.push({ id: 'passthrough', label: e === 'sole' ? 'Left to you' : e === 'llp' ? 'Your share left over' : 'Passes through to you', amount: left, kind: 'passthrough' });
  }

  // The household's return.
  const rothOwner = !pass && !simpleOn && ownerW2 > y.rothCatchWage ? own.catchUp : 0;
  const rothSpouse = !simpleOn && sp > y.rothCatchWage ? spouse.catchUp : 0;
  const w2Pretax = (pass ? 0 : own.def + own.catchUp - rothOwner) + spouse.def + spouse.catchUp - rothSpouse;
  const ownerDeductible = pass ? own.def + own.catchUp + own.ps + own.cb + own.sep + own.simpleMatch : 0;
  const wages = ownerW2 + sp;
  const passIncome = e === 's' ? left : e === 'llp' ? sal + distShare : e === 'sole' ? seNet : 0;
  const agi = wages - w2Pretax + passIncome - (pass ? se.half + ownerDeductible + own.hsa : 0) + dividend;
  const std = y[f === 'single' ? 'S' : 'MFJ'].std;
  let qInc = 0;
  if (e === 's') qInc = left;
  if (e === 'sole') qInc = seNet - se.half - ownerDeductible;
  if (e === 'llp') { const tot = sal + distShare; qInc = tot > 0 ? distShare - (se.half + ownerDeductible) * distShare / tot : 0; }
  const qbi = e === 'c' ? 0 : qbiDeduction({
    qbi: qInc, w2: wages + staffTotal, taxableBeforeQbi: pos(agi - std), netCapGain: 0, sstb: !!inp.sstb, active: works
  }, y, f);
  const nii = dividend + (works ? 0 : e === 's' ? left : e === 'llp' ? pos(distShare) : 0);
  const fed = fedTax(agi - dividend - std - qbi, dividend, y, f) + niit(nii, agi, y, f, true)
    + addlMedicare(wages, y, f) + se.addl;
  const il = ilOn ? ilTax(pos(agi), y, 'IL') : 0;   // CA/NY are reference lines only; the math stays Illinois

  return {
    floors: fl, remainder, overflow: -remainder, staffCost, fees, se, corp, qbi, qbiIncome: pos(qInc),
    taxableBeforeQbi: pos(agi - std), qbiW2: wages + staffTotal,
    taxNow: { fed, il }, roth: rothOwner + rothSpouse,
    intoPlans: own.def + own.catchUp + spouse.def + spouse.catchUp + ownEmp + spouseEmp,
    amounts: { cb: own.cb, ownerPs: own.ps, spousePs: spouse.ps, hsa: own.hsa, sep: own.sep, simple: own.simpleMatch,
               deferral: e === 'sole' ? own.def + own.catchUp : 0, salary: sal, spouseSalary: sp },
    flags: { cbOn, psOn, simpleOn, sepOn, k401 }
  };
}

export function ownYear(inp, y) {
  const caps = {}, reduced = new Set();
  let r = model(inp, y, caps);
  for (const k of ORDER) {
    for (let i = 0; i < 60 && r.overflow > 0.005; i++) {
      const cur = r.amounts[k];
      if (!(cur > 0)) break;
      // Pay carries the company's 7.65% payroll tax with it.
      caps[k] = Math.max(0, cur - r.overflow / (PAY.has(k) && inp.entity !== 'sole' ? 1.0765 : 1));
      reduced.add(k);
      r = model(inp, y, caps);
    }
  }
  const without = model(inp, y, caps, { staffCost: r.staffCost, fees: r.fees });
  const taxPutOff = pos(without.taxNow.fed + without.corp.fed + without.taxNow.il + without.corp.il
    - (r.taxNow.fed + r.corp.fed + r.taxNow.il + r.corp.il));
  const years = Math.max(0, (inp.saleAge ?? 0) - (inp.age ?? 0));

  const notes = [], F = r.flags, e = inp.entity, $ = n => '$' + Math.round(n).toLocaleString('en-US');
  const NAMES = { cb: 'the cash balance plan', ownerPs: 'profit sharing', spousePs: 'profit sharing', hsa: 'the health savings account',
    sep: 'the SEP', simple: 'the SIMPLE match', deferral: F.simpleOn ? 'your SIMPLE deferral' : 'your 401(k) deferral' };
  const cut = [...new Set(ORDER.filter(k => reduced.has(k) && !PAY.has(k)).map(k => NAMES[k]))];
  if (cut.length) notes.push(`Plans reduced to fit the profit: ${cut[0]}${cut.length > 1 ? ' first, then ' + cut.slice(1).join(', then ') : ''}.`);
  if ([...reduced].some(k => PAY.has(k))) notes.push('Pay reduced to fit the profit, after the plans.');
  if (r.overflow > 0.005) notes.push('Costs are larger than the profit even with plans and pay reduced.');
  if (F.cbOn && F.psOn && r.amounts.cb > 0) notes.push('The cash balance plan limits profit sharing to 6% of pay.');
  if (F.cbOn && inp.cbAmount == null && r.amounts.cb > 0) notes.push('The cash balance amount is a rough starting figure for this age; an actuary sets the real amount.');
  if (r.roth > 0) notes.push(`Catch-up contributions on pay over ${$(y.rothCatchWage)} go in as Roth (after tax), so they don't lower this year's tax.`);
  if (inp.plans?.simple && (inp.plans.k401 || inp.plans.ps || inp.plans.cb || inp.plans.sep)) notes.push("A SIMPLE IRA can't sit alongside another plan in the same year, so the others are left out.");
  if (inp.plans?.sep && !F.simpleOn && (F.k401 || F.psOn)) notes.push('A SEP is left out when a 401(k) or profit sharing plan is on.');
  if (e === 'llp' && inp.works) notes.push("How self-employment tax applies to an LLC member's share is unsettled law; this treats an active member's share as self-employment income.");
  if ((e === 's' || e === 'llp') && inp.state !== 'none') notes.push('Illinois entity tax (the pass-through entity election) is worked out in its own section.');
  if (e === 'c') notes.push('Reasonable pay cuts both ways for a C corporation: pay that looks too low or too high can be challenged.');
  if ((e === 's' || e === 'llp') && !inp.works) notes.push('Without work in the business, the pass-through income is investment income for the 3.8% tax.');

  const floors = r.floors;
  const of = kinds => floors.filter(x => kinds.includes(x.kind)).reduce((s, x) => s + x.amount, 0);
  return {
    floors,
    intoPlans: r.intoPlans,
    employerCost: floors.filter(x => !KIND_REMAINDER.has(x.kind) && x.kind !== 'salary').reduce((s, x) => s + x.amount, 0),
    payrollCost: of(['payroll']),
    // What comes out of profit before what is left (used for a sole proprietor, who has no pay).
    setAside: { plans: floors.filter(x => x.kind === 'plan' && x.id !== 'staffPlan').reduce((s, x) => s + x.amount, 0),
      staff: r.staffCost, fees: of(['fees']), payroll: (floors.find(x => x.id === 'payroll') || { amount: 0 }).amount, seTax: r.se.tax },
    passThrough: of(['passthrough']),
    qbi: r.qbi,
    qbiIncome: r.qbiIncome,
    taxableBeforeQbi: r.taxableBeforeQbi,
    qbiW2: r.qbiW2,
    taxNow: r.taxNow,
    taxPutOff,
    planBalanceAtSale: grownBalance(r.intoPlans, years, inp.growth ?? 0),
    se: r.se,
    corp: r.corp,
    notes
  };
}
