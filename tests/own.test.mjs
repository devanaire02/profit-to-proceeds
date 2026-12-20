import test from 'node:test';
import assert from 'node:assert/strict';
import { Y } from '../js/figures.js';
import { seTax } from '../js/tax.js';
import { ownYear, DEFAULTS, planLimits, cbDefault } from '../js/own.js';
import { selfEmployment, simpleLimits } from '../js/plans.js';

const y = Y(2026);
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.01, `${m || ''} got ${a}, want ${b}`);
const inp = (o = {}) => ({ ...DEFAULTS, year: 2026, ...o, plans: { ...DEFAULTS.plans, ...(o.plans || {}) } });
const floor = (r, id) => r.floors.find(f => f.id === id);
const sum = r => r.floors.reduce((s, f) => s + f.amount, 0);
const OFF = { k401: false, ps: false, cb: false, sep: false, simple: false, hsa: false };

test('defaults (S corporation)', () => {
  const r = ownYear(inp(), y);
  assert.deepEqual(r.floors.map(f => [f.id, f.kind]), [
    ['salary', 'salary'], ['spouseSalary', 'salary'], ['ownerPs', 'plan'], ['spousePs', 'plan'],
    ['cb', 'plan'], ['hsa', 'plan'], ['payroll', 'payroll'], ['fees', 'fees'], ['ilRepl', 'corpTax'], ['passthrough', 'passthrough']]);
  const want = { salary: 300000, spouseSalary: 60000, ownerPs: 18000, spousePs: 3600, cb: 200000, hsa: 8750, payroll: 20379, fees: 4000, ilRepl: 4279.065, passthrough: 280991.935 };
  for (const [id, v] of Object.entries(want)) near(floor(r, id).amount, v, id);
  near(r.passThrough, 280991.935);
  near(r.intoPlans, 295350);
  near(sum(r), 900000);
  near(r.payrollCost, 20379);
  assert.ok(r.notes.some(n => /cash balance plan limits profit sharing to 6% of pay/i.test(n)));
  assert.ok(r.taxNow.fed > 0 && r.taxNow.il > 0);
  near(r.qbi, 280991.935 * .2, 'QBI deduction');
});

test('profit sharing without cash balance: 25% of pay, within the $72,000 limit (catch-up sits outside it)', () => {
  const r = ownYear(inp({ plans: { cb: false } }), y);
  near(floor(r, 'ownerPs').amount, 47500);   // 72,000 - 24,500
  near(floor(r, 'spousePs').amount, 15000);  // 25% of 60,000
  assert.equal(floor(r, 'cb'), undefined);
  assert.ok(!r.notes.some(n => /6% of pay/.test(n)));
});

test('planLimits catch-up by age', () => {
  assert.equal(planLimits(61, 300000, y).catchUp, 11250);
  assert.equal(planLimits(45, 300000, y).catchUp, 0);
  assert.equal(planLimits(66, 300000, y).catchUp, 8000);
  assert.equal(planLimits(55, 300000, y).catchUp, 8000);
  assert.deepEqual(planLimits(58, 300000, y), { deferral: 24500, catchUp: 8000, dcRoom: 72000 });
  assert.equal(planLimits(58, 20000, y).deferral, 20000);
  assert.equal(planLimits(58, 20000, y).catchUp, 0);
});

test('cbDefault by age', () => {
  assert.deepEqual([44, 45, 49, 50, 54, 55, 59, 60, 70].map(cbDefault), [60000, 90000, 90000, 130000, 130000, 200000, 200000, 260000, 260000]);
});

test('sole proprietor, solo 401(k)', () => {
  const r = ownYear(inp({ entity: 'sole', payroll: 'solo', profit: 500000, plans: { cb: false, hsa: false } }), y);
  near(floor(r, 'ownerDeferral').amount, 32500);
  near(floor(r, 'ownerPs').amount, 47500);
  near(r.intoPlans, 80000);
  assert.equal(floor(r, 'salary'), undefined);
  assert.equal(floor(r, 'spouseSalary'), undefined);
  assert.ok(floor(r, 'seTax').amount > 0);
  near(sum(r), 500000);
});

test('partnership: SE tax on a 300,000 guaranteed payment', () => {
  const r = ownYear(inp({ entity: 'llp', payroll: 'solo', works: false, plans: OFF }), y);
  near(r.se.tax, 30912.45);
  near(floor(r, 'seTax').amount, 30912.45);
  assert.equal(floor(r, 'salary').amount, 300000);
  // An active member's share is taxed too.
  assert.ok(ownYear(inp({ entity: 'llp', payroll: 'solo', works: true, plans: OFF }), y).se.tax > 30912.45);
  assert.ok(r.notes.some(n => /investment income for the 3\.8% tax/.test(n)));
  assert.ok(ownYear(inp({ entity: 'llp' }), y).notes.some(n => /unsettled/i.test(n)));
});

test('selfEmployment: wages already paid reduce the Social Security base and the 0.9% threshold', () => {
  const plain = selfEmployment(200000, {}, y, 'mfj'), ref = seTax(200000, y);
  near(plain.tax, ref.tax); near(plain.half, ref.half); assert.equal(plain.addl, 0);
  const w = selfEmployment(200000, { ownWages: 100000, jointWages: 100000 }, y, 'mfj');
  near(w.tax, (184500 - 100000) * .124 + 184700 * .029);
  near(w.addl, (184700 - 150000) * .009);
  assert.equal(selfEmployment(300, {}, y, 'mfj').tax, 0);
});

test('C corporation: company tax and dividend', () => {
  // profit - salaries - employer plans - employer payroll - fees = 500,000
  const profit = 500000 + 360000 + 20379 + 4000;
  const r = ownYear(inp({ entity: 'c', profit, plans: { ps: false, cb: false, hsa: false } }), y);
  near(floor(r, 'corpTaxFed').amount, 95025);
  near(floor(r, 'corpTaxIl').amount, 47500);
  assert.equal(floor(r, 'corpTax'), undefined);
  assert.match(floor(r, 'corpTaxFed').label, /Federal/); assert.match(floor(r, 'corpTaxIl').label, /Illinois/);
  near(floor(r, 'dividend').amount, 357475);
  assert.equal(floor(r, 'corpTaxFed').kind, 'corpTax');
  assert.equal(floor(r, 'dividend').kind, 'dividend');
  near(r.corp.il, 47500); near(r.corp.fed, 95025);
  assert.equal(r.qbi, 0);
  near(sum(r), profit);
  assert.ok(r.notes.some(n => /reasonable pay/i.test(n)));
});

test('thin profit: plans shrink first, nothing negative', () => {
  const r = ownYear(inp({ profit: 150000 }), y);
  for (const f of r.floors) assert.ok(f.amount >= 0, `${f.id} ${f.amount}`);
  assert.ok(sum(r) <= 150000 + 0.01, `sum ${sum(r)}`);
  assert.ok(!floor(r, 'cb'), 'cash balance gone');
  assert.ok(r.notes.some(n => /reduced to fit the profit/i.test(n)));
  // A milder squeeze cuts only the cash balance.
  const m = ownYear(inp({ profit: 514729 }), y);
  near(floor(m, 'cb').amount, 100000);
  near(floor(m, 'ownerPs').amount, 18000);
  near(m.passThrough, 0);
  assert.equal(floor(m, 'ilRepl'), undefined);
  assert.ok(m.notes.some(n => /reduced to fit the profit/i.test(n)));
});

test('thin profit for each entity', () => {
  for (const entity of ['sole', 'llp', 'c']) {
    const r = ownYear(inp({ entity, profit: 150000 }), y);
    for (const f of r.floors) assert.ok(f.amount >= 0, `${entity} ${f.id} ${f.amount}`);
    assert.ok(sum(r) <= 150000 + 0.01, `${entity} sum ${sum(r)}`);
  }
});

test('plan balance at the sale', () => {
  assert.equal(ownYear(inp({ saleAge: 58 }), y).planBalanceAtSale, 0);
  assert.equal(ownYear(inp({ saleAge: 50 }), y).planBalanceAtSale, 0);
  const r = ownYear(inp(), y);
  near(r.planBalanceAtSale, 295350 * (1.06 ** 7 - 1) / .06);
  near(ownYear(inp({ growth: 0 }), y).planBalanceAtSale, 295350 * 7);
});

test('tax put off = full return with vs without the contributions', () => {
  const r = ownYear(inp(), y);
  assert.ok(r.taxPutOff > 0);
  // Roth catch-up (pay over 150,000) and the QBI offset keep it below a flat 37% + 4.95%.
  assert.ok(r.taxPutOff < r.intoPlans * (.37 + .0495));
  assert.ok(r.notes.some(n => /Roth/.test(n)));
  assert.equal(ownYear(inp({ plans: OFF }), y).taxPutOff, 0);
});

test('state none drops Illinois; CA keeps Illinois math; single uses self HSA', () => {
  const none = ownYear(inp({ state: 'none' }), y);
  assert.equal(none.taxNow.il, 0);
  assert.equal(floor(none, 'ilRepl'), undefined);
  near(none.passThrough, 285271);
  assert.equal(ownYear(inp({ entity: 'c', state: 'none' }), y).corp.il, 0);
  assert.equal(ownYear(inp({ state: 'CA' }), y).taxNow.il, ownYear(inp(), y).taxNow.il);
  const s = ownYear(inp({ filing: 'single' }), y);
  near(floor(s, 'hsa').amount, 4400);
  assert.equal(floor(s, 'spouseSalary'), undefined);
});

test('employees: safe harbor, gateway and cash balance benefit', () => {
  const r = ownYear(inp({ payroll: 'staff', staffCount: 4, staffPay: 55000 }), y);
  near(floor(r, 'staffPlan').amount, 220000 * (.03 + .05 + .01));
  const m = ownYear(inp({ payroll: 'staff', staffCount: 4, safeHarbor: 'match4', plans: { ps: false, cb: false } }), y);
  near(floor(m, 'staffPlan').amount, 220000 * .04);
});

test('SEP and SIMPLE', () => {
  const sep = ownYear(inp({ plans: { ...OFF, sep: true } }), y);
  near(floor(sep, 'sep').amount, 72000 + 15000);
  const simple = ownYear(inp({ plans: { ...OFF, simple: true } }), y);
  // 25 or fewer employees: small-employer SIMPLE limits (SECURE 2.0 section 117).
  near(simple.intoPlans, 18100 + 3850 + 9000 + 18100 + 3850 + 1800);
  const solo = ownYear(inp({ payroll: 'solo', plans: { ...OFF, simple: true } }), y);
  near(solo.intoPlans - 9000, 21950, 'owner-only SIMPLE deferral, age 58');
  near(simpleLimits(58, 300000, y, true).deferral + simpleLimits(58, 300000, y, true).catchUp, 21950);
  near(simpleLimits(58, 300000, y).deferral + simpleLimits(58, 300000, y).catchUp, 21000);
  const big = ownYear(inp({ payroll: 'staff', staffCount: 30, plans: { ...OFF, simple: true } }), y);
  near(big.intoPlans, 17000 + 4000 + 9000 + 17000 + 4000 + 1800, 'over 25 employees: standard limits');
});

test('Illinois replacement tax: S corporation and partnership, not sole owners', () => {
  const r = ownYear(inp(), y);
  near(sum(r), 900000);
  const llp = ownYear(inp({ entity: 'llp' }), y);
  assert.ok(floor(llp, 'ilRepl').amount > 0);
  near(sum(llp), 900000);
  assert.equal(floor(ownYear(inp({ entity: 'sole' }), y), 'ilRepl'), undefined);
  assert.equal(floor(ownYear(inp({ entity: 'c' }), y), 'ilRepl'), undefined);
  // Partnership base: income after the guaranteed payment, spouse pay and payroll, fees.
  const p = ownYear(inp({ entity: 'llp', payroll: 'solo', works: false, plans: OFF }), y);
  near(floor(p, 'ilRepl').amount, 600000 * .015);
  near(p.passThrough, 600000 * .985 - 30912.45);
});

// Final review fixes.
test('C corporation with no state: no Illinois company floor, floors still sum', () => {
  const r = ownYear(inp({ entity: 'c', state: 'none' }), y);
  assert.equal(floor(r, 'corpTaxIl'), undefined);
  assert.ok(floor(r, 'corpTaxFed').amount > 0);
  near(sum(r), 900000);
  for (const yr of [2026, 2027]) near(sum(ownYear(inp({ entity: 'c' }), Y(yr))), 900000, 'c ' + yr);
});

test('shrink note names only what was reduced, in order', () => {
  const only = ownYear(inp({ entity: 'c', profit: 150000, plans: { cb: false, ps: false } }), y);
  const n = only.notes.find(x => /^Plans reduced/.test(x));
  assert.ok(n, only.notes.join(' | '));
  assert.ok(!/cash balance|profit sharing/i.test(n), n);
  assert.match(n, /health savings/i);
  const all = ownYear(inp({ profit: 150000 }), y).notes.find(x => /^Plans reduced/.test(x));
  assert.ok(all.indexOf('cash balance') < all.indexOf('profit sharing') && all.indexOf('profit sharing') < all.indexOf('health savings'), all);
  const cbOnly = ownYear(inp({ profit: 514729 }), y).notes.find(x => /^Plans reduced/.test(x));
  assert.match(cbOnly, /cash balance plan/); assert.ok(!/profit sharing|health/.test(cbOnly), cbOnly);
});

test('sole proprietor: what comes out of profit, without pay', () => {
  const r = ownYear(inp({ entity: 'sole' }), y), s = r.setAside;
  near(s.plans, r.floors.filter(f => f.kind === 'plan' && f.id !== 'staffPlan').reduce((t, f) => t + f.amount, 0));
  near(s.seTax, r.se.tax); near(s.fees, floor(r, 'fees').amount); near(s.payroll, floor(r, 'payroll').amount);
});
