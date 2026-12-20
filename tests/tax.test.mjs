import test from 'node:test';
import assert from 'node:assert/strict';
import { Y, FIG } from '../js/figures.js';
import { ordTax, fedTax, fedIncrement, payroll, addlMedicare, seTax, niit, qbiDeduction, ilTax } from '../js/tax.js';

const y = Y(2026);
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.01, `${m || ''} got ${a}, want ${b}`);

test('ordTax and fedTax', () => {
  assert.equal(ordTax(100800, y, 'mfj'), 11600);
  assert.equal(fedTax(0, 100000, y, 'mfj'), 165);
  assert.equal(fedTax(-5000, 0, y, 'mfj'), 0);
  assert.equal(ordTax(-1, y, 'mfj'), 0);
});
test('ordTax single uses single brackets', () => {
  const br = FIG[2026].S.br, r = [.10, .12, .22, .24, .32, .35, .37];
  let want = 0, lo = 0;
  const x = 150000;
  for (let i = 0; i < r.length; i++) { const hi = i < br.length ? br[i] : Infinity; if (x > lo) want += (Math.min(x, hi) - lo) * r[i]; lo = hi; }
  near(ordTax(x, y, 'single'), want);
  assert.notEqual(ordTax(x, y, 'single'), ordTax(x, y, 'mfj'));
});
test('fedIncrement', () => {
  near(fedIncrement(267800, 0, 12_000_000, y, 'mfj'), 2_382_705);
  assert.equal(fedIncrement(100000, 0, 0, y, 'mfj'), 0);
});
test('payroll, Medicare, SE', () => {
  assert.deepEqual(payroll(300000, y), { employer: 15789, employee: 15789 });
  assert.equal(payroll(60000, y).employer, 4590);
  assert.equal(addlMedicare(300000, y, 'mfj'), 450);
  assert.equal(addlMedicare(100000, y, 'mfj'), 0);
  const s = seTax(200000, y);
  near(s.tax, 28234.30); near(s.half, 14117.15); near(s.base, 184700);
  assert.equal(seTax(-5, y).tax, 0);
});
test('niit', () => {
  assert.equal(niit(12e6, 12.3e6, y, 'mfj', false), 0);
  assert.equal(niit(100000, 400000, y, 'mfj', true), 3800);
  assert.equal(niit(100000, 200000, y, 'mfj', true), 0);
});
test('qbiDeduction', () => {
  near(qbiDeduction({ qbi: 200000, w2: 0, taxableBeforeQbi: 300000, sstb: false, active: true }, y, 'mfj'), 40000);
  near(qbiDeduction({ qbi: 285271, w2: 300000, taxableBeforeQbi: 900000, sstb: false }, y, 'mfj'), 57054.2);
  near(qbiDeduction({ qbi: 285271, w2: 300000, taxableBeforeQbi: 900000, sstb: true, active: true }, y, 'mfj'), 0);
  near(qbiDeduction({ qbi: 1500, w2: 0, taxableBeforeQbi: 50000, sstb: false, active: true }, y, 'mfj'), 400);
  near(qbiDeduction({ qbi: 200000, w2: 0, taxableBeforeQbi: 478500, sstb: true, active: true }, y, 'mfj'), 10000);
  near(qbiDeduction({ qbi: 100000, w2: 0, taxableBeforeQbi: 100000, netCapGain: 90000, sstb: false }, y, 'mfj'), 2000);
  assert.equal(qbiDeduction({ qbi: 0, w2: 0, taxableBeforeQbi: 50000, sstb: false, active: true }, y, 'mfj'), 0);
});
test('fedTax negative ordinary offsets gain', () => {
  assert.equal(fedTax(-30000, 100000, y, 'mfj'), 0);
  near(fedTax(-30000, 700000, y, 'mfj'), fedTax(0, 670000, y, 'mfj'));
});
test('single filer', () => {
  const S = FIG[2026].S, B = y.biz;
  const want = (S.cg15 - S.cg0) * .15 + 10000 * .20;
  near(fedTax(0, S.cg15 + 10000, y, 'single'), want);
  assert.notEqual(fedTax(0, S.cg15 + 10000, y, 'single'), fedTax(0, S.cg15 + 10000, y, 'mfj'));
  near(niit(100000, B.niit.single + 40000, y, 'single', true), 40000 * .038);
  assert.equal(B.niit.single, 200000);
  near(addlMedicare(B.addlMedicare.single + 50000, y, 'single'), 50000 * .009);
  const r = B.qbi.single;
  near(qbiDeduction({ qbi: 200000, w2: 0, taxableBeforeQbi: r.start + r.width / 2, sstb: true, active: true }, y, 'single'), 100000 * .2 * .5);
  near(qbiDeduction({ qbi: 200000, w2: 0, taxableBeforeQbi: r.start - 1, sstb: false }, y, 'single'), 40000);
});
test('ilTax', () => {
  assert.equal(ilTax(12e6, y, 'IL'), 594000);
  assert.equal(ilTax(12e6, y, 'none'), 0);
  assert.equal(ilTax(-1, y, 'IL'), 0);
});
