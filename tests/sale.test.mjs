import test from 'node:test';
import assert from 'node:assert/strict';
import { Y } from '../js/figures.js';
import { DEFAULTS } from '../js/own.js';
import { saleRows, shortCards, niitOn, niitLine } from '../js/sale.js';

const y = Y(2026);
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.01, `${m || ''} got ${a}, want ${b}`);
const inp = (o = {}) => ({ ...DEFAULTS, year: 2026, ...o, plans: { ...DEFAULTS.plans, ...(o.plans || {}) } });
const row = (rows, id) => rows.find(r => r.id === id);

test('row order', () => {
  assert.deepEqual(saleRows(inp(), y).map(r => r.id), ['stock', 'asset', 'note', 'esop', 'crt', 'family']);
});

test('stock sale', () => {
  const r = row(saleRows(inp(), y), 'stock');
  near(r.fedNow, 2382705); near(r.ilNow, 594000); near(r.entityNow, 0); near(r.reach, 11023295);
});

test('asset sale without Illinois entity tax', () => {
  const r = row(saleRows(inp({ ptetSale: false }), y), 'asset');
  near(r.fedNow, 2560182.5); near(r.ilNow, 594000); near(r.entityNow, 180000); near(r.reach, 10665817.5);
});

test('asset sale with Illinois entity tax', () => {
  const r = row(saleRows(inp({ ptetSale: true }), y), 'asset');
  near(r.fedNow, 2340402.5); near(r.ilNow, 0); near(r.entityNow, 774000); near(r.reach, 10885597.5);
});

test('seller note', () => {
  const r = row(saleRows(inp(), y), 'note');
  near(r.fedNow, 1422705); near(r.ilNow, 356400);
  near(r.later.fed, 873525); near(r.later.il, 237600); near(r.reach, 11109770);
  assert.match(r.note, /453A/);
});

test('charitable trust first', () => {
  const r = row(saleRows(inp(), y), 'crt');
  near(r.trust, 2800000); near(r.fedNow, 1902705); near(r.ilNow, 475200); near(r.reach, 8822095);
});

test('family purchase', () => {
  const r = row(saleRows(inp(), y), 'family');
  near(r.fedNow, 0); near(r.ilNow, 0);
  near(r.later.fed, 2227050); near(r.later.il, 594000); near(r.reach, 11178950);
  assert.match(r.note, /same/i);
});

test('ESOP: C corporation (section 1042) and S corporation', () => {
  const c = row(saleRows(inp({ entity: 'c' }), y), 'esop');
  near(c.fedNow, 0); near(c.ilNow, 0); assert.equal(c.available, true); near(c.reach, 14000000);
  assert.ok(c.later.fed > 0 && c.later.il > 0);
  const s = row(saleRows(inp({ entity: 's' }), y), 'esop');
  near(s.fedNow, 2382705);
  assert.match(s.note, /C corporation/);
});

// C corporation asset sale, worked by hand (2026, married, Illinois, works in the business):
//   gain = 14,000,000 - 2,000,000 = 12,000,000
//   company Illinois 9.5%      = 12,000,000 x .095              = 1,140,000
//   company federal 21%        = (12,000,000 - 1,140,000) x .21 = 10,860,000 x .21 = 2,280,600
//   company taxes              = 1,140,000 + 2,280,600           = 3,420,600
//   distribution               = 14,000,000 - 3,420,600          = 10,579,400
//   owner gain                 = 10,579,400 - 2,000,000          = 8,579,400
//   base ordinary taxable      = 300,000 - 32,200                = 267,800
//   owner federal on the gain  = 345,900 x .15 + (267,800 + 8,579,400 - 613,700) x .20
//                              = 51,885 + 8,233,500 x .20 = 51,885 + 1,646,700 = 1,698,585
//   NIIT (always on, C corp)   = 8,579,400 x .038                = 326,017.2
//   owner Illinois 4.95%       = 8,579,400 x .0495               = 424,680.3
//   fedNow = 1,698,585 + 326,017.2 = 2,024,602.2
//   reach  = 14,000,000 - 3,420,600 - 2,024,602.2 - 424,680.3 = 8,130,117.5
test('C corporation asset sale: two layers of tax', () => {
  const r = row(saleRows(inp({ entity: 'c' }), y), 'asset');
  near(r.entityNow, 3420600); near(r.fedNow, 2024602.2); near(r.ilNow, 424680.3); near(r.reach, 8130117.5);
});

test('price below basis: nothing negative, reach is the price', () => {
  for (const entity of ['s', 'c', 'llp', 'sole']) {
    const rows = saleRows(inp({ price: 1500000, basis: 2000000, entity }), y);
    for (const r of rows) {
      assert.ok(r.fedNow >= 0 && r.ilNow >= 0 && r.entityNow >= 0, `${entity} ${r.id}`);
      assert.ok(r.later.fed >= 0 && r.later.il >= 0, `${entity} ${r.id} later`);
    }
    near(row(rows, 'stock').reach, 1500000, entity);
  }
});

test('no state: every Illinois amount is zero; single filer differs', () => {
  for (const entity of ['s', 'c']) {
    for (const r of saleRows(inp({ state: 'none', entity }), y)) {
      assert.equal(r.ilNow, 0, r.id); assert.equal(r.later.il, 0, r.id);
      if (entity === 's') assert.equal(r.entityNow, 0, r.id);
    }
  }
  const asset = row(saleRows(inp({ state: 'none', entity: 'c' }), y), 'asset');
  near(asset.entityNow, 12000000 * .21);   // federal 21% only
  const mfj = row(saleRows(inp(), y), 'stock').fedNow;
  const single = row(saleRows(inp({ filing: 'single' }), y), 'stock').fedNow;
  assert.notEqual(mfj, single);
});

test('not working in the business turns the 3.8% tax on', () => {
  const on = row(saleRows(inp({ works: false }), y), 'stock').fedNow;
  assert.ok(on > row(saleRows(inp(), y), 'stock').fedNow);
});

test('ledger rows keep the price: reach never exceeds the price', () => {
  for (const r of saleRows(inp(), y)) assert.ok(r.reach <= 14000000 + 0.01, r.id);
});

test('F reorganization card is an S corporation technique', () => {
  const f = e => shortCards(inp({ entity: e })).find(c => c.id === 'freorg').body;
  assert.match(f('s'), /S corporation so the buyer is treated as buying assets/);
  assert.match(f('llp'), /S corporation technique/);
  assert.match(f('llp'), /754/);
});

test('short cards', () => {
  const cards = shortCards(inp());
  assert.deepEqual(cards.map(c => c.id), ['freorg', 'rollover', 'earnout', 'mbo', 'recap', 'buysell']);
  for (const c of cards) {
    assert.ok(c.title && c.body);
    assert.ok(!/\b(need|should|recommended)\b/i.test(c.title + ' ' + c.body), c.id);
    assert.ok(!/fidelity|pwm/i.test(c.title + ' ' + c.body + (c.link || '')), c.id);
  }
});

test('charitable trust: not available for S corporation or partnership, with the reason', () => {
  const s = row(saleRows(inp({ entity: 's' }), y), 'crt');
  assert.equal(s.available, false); near(s.trust, 2800000);
  assert.match(s.note, /can't hold S corporation shares/);
  const l = row(saleRows(inp({ entity: 'llp' }), y), 'crt');
  assert.equal(l.available, false); assert.match(l.note, /100%/);
  assert.equal(row(saleRows(inp({ entity: 'c' }), y), 'crt').available, true);
  const so = row(saleRows(inp({ entity: 'sole' }), y), 'crt');
  assert.equal(so.available, true); assert.match(so.note, /ordinary income/);
});

// Sole proprietor seller note (defaults, 2026): asset installment.
//   gain 12,000,000; recapture 1,500,000; capital part 10,500,000; ratio = 10,500,000 / 14,000,000 = .75
//   year-one capital gain = 14,000,000 x .6 x .75 = 6,300,000; later gain per year = 5,600,000 x .75 / 5 = 840,000
//   ordTax (married 2026): 2,480 + 9,120 + 24,332 + 46,116 + 34,848 + 89,687.5 = 206,583.5 through 768,700, then 37%
//   ordTax(267,800) = 2,480 + 9,120 + 24,332 + 56,400 x .24 = 49,468
//   ordTax(1,767,800) = 206,583.5 + 999,100 x .37 = 576,250.5; recapture increment = 526,782.5
//   year-one gain sits above 613,700, all at 20% = 1,260,000; fedNow = 1,786,782.5
//   ilNow = (1,500,000 + 6,300,000) x .0495 = 386,100
//   each later year: 51,885 + (267,800 + 840,000 - 613,700) x .20 = 51,885 + 98,820 = 150,705; x 5 = 753,525
//   later il = 4,200,000 x .0495 = 207,900
//   reach = 14,000,000 - 1,786,782.5 - 386,100 - 753,525 - 207,900 = 10,865,692.5
test('sole proprietor seller note: recapture taxed in year one', () => {
  const r = row(saleRows(inp({ entity: 'sole' }), y), 'note');
  assert.equal(r.available, true);
  near(r.fedNow, 1786782.5); near(r.ilNow, 386100); near(r.later.fed, 753525); near(r.later.il, 207900); near(r.reach, 10865692.5);
});

// Sole proprietor family purchase: year one is the recapture only.
//   fedNow = 526,782.5 (above); ilNow = 1,500,000 x .0495 = 74,250
test('sole proprietor family purchase is available and taxes recapture now', () => {
  const r = row(saleRows(inp({ entity: 'sole' }), y), 'family');
  assert.equal(r.available, true); near(r.fedNow, 526782.5); near(r.ilNow, 74250);
  assert.ok(r.later.fed > 0);
});

// Final review fixes.
// Sole proprietor charitable trust (defaults, 2026): the gift triggers no recapture and the trust's sale is exempt.
// You keep 80%: recapture kept = 1,500,000 x .8 = 1,200,000 (ordinary, year one); capital gain kept = 10,500,000 x .8 = 8,400,000.
//   ordTax(1,467,800) = 206,583.5 + 699,100 x .37 = 465,250.5; less ordTax(267,800) 49,468 = 415,782.5
//   gain all above 613,700 at 20% = 1,680,000 -> fedNow 2,095,782.5
//   ilNow = (1,200,000 + 8,400,000) x .0495 = 475,200; reach = 14,000,000 - 2,800,000 - 2,095,782.5 - 475,200 = 8,629,017.5
//   The trust's share of recapture comes out later in the payouts as ordinary income, like its gain: not computed.
test('sole proprietor charitable trust: recapture taxed now only on the part you keep', () => {
  const r = row(saleRows(inp({ entity: 'sole' }), y), 'crt');
  near(r.fedNow, 2095782.5); near(r.ilNow, 475200); near(r.reach, 8629017.5);
  near(r.later.fed, 0); near(r.later.il, 0);
  assert.ok(!/share/i.test(r.sub + ' ' + r.note), r.sub + ' | ' + r.note);
  assert.match(r.note, /ordinary income/); assert.match(r.note, /payments/);
});

test('C corporation asset note: rates from the figures, no 25% line', () => {
  const r = row(saleRows(inp({ entity: 'c' }), y), 'asset');
  assert.ok(!/25%/.test(r.note), r.note);
  assert.match(r.note, /21%/); assert.match(r.note, /9\.5%/);
  const y2 = { ...y, biz: { ...y.biz, fedCorp: .2, il: { ...y.biz.il, corp: .08 } } };
  const r2 = row(saleRows(inp({ entity: 'c' }), y2), 'asset');
  assert.match(r2.note, /20%/); assert.match(r2.note, /10\.5%/);
  assert.ok(!/Illinois/.test(row(saleRows(inp({ entity: 'c', state: 'none' }), y), 'asset').note));
  const s2 = row(saleRows(inp({ entity: 's' }), { ...y, biz: { ...y.biz, il: { ...y.biz.il, ind: .05 } } }), 'asset');
  assert.match(s2.note, /Illinois 5%/);
});

test('F reorganization card: interest buyer wording; sole owners get their own line', () => {
  const f = e => shortCards(inp({ entity: e })).find(c => c.id === 'freorg').body;
  assert.match(f('llp'), /buyer of a partnership interest/);
  assert.ok(!/partnership/i.test(f('sole')), f('sole'));
  assert.match(f('sole'), /already|asset/i);
});

test('net investment income tax line follows the inputs', () => {
  assert.equal(niitOn(inp()), false);
  assert.equal(niitOn(inp({ works: false })), true);
  assert.equal(niitOn(inp({ entity: 'c' })), true);
  assert.match(niitLine(inp()), /does not apply/);
  assert.match(niitLine(inp({ works: false })), /applies/);
  assert.match(niitLine(inp({ entity: 'c' })), /applies as well.*C corporation/);
});
