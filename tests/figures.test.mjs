import test from 'node:test';
import assert from 'node:assert/strict';
import { FIG, BIZ, BIZ_URLS, FIG_URLS, mergeFigures, mergeBiz, loadFigures, defaultYear, years, Y } from '../js/figures.js';

test('defaultYear follows today', () => {
  assert.equal(defaultYear(new Date('2026-12-20')), 2026);
  assert.equal(defaultYear(new Date('2027-01-02')), 2027);
});

test('built-in 2026 and 2027 figures', () => {
  assert.equal(Y(2026).k401, 24500);
  assert.equal(Y(2026).dc, 72000);
  assert.equal(Y(2026).ss.wageBase, 184500);
  assert.equal(Y(2026).biz.qbi.mfj.start, 403500);
  assert.equal(Y(2027).dc, 75000);
  assert.equal(Y(2027).biz.qbi.mfj.start, 416600);
  assert.equal(Y(2026).biz.salt.cap, 40400);
  assert.equal(Y(2027).biz.salt.phaseStart, 510050);
  assert.ok(FIG[2026].docs && FIG[2026].source && FIG[2026].lastVerified);
});

test('urls', () => {
  assert.equal(BIZ_URLS[0], 'https://devanaire02.github.io/figures/business.json');
  assert.match(BIZ_URLS[1], /^https:\/\/raw\.githubusercontent\.com\/devanaire02\/figures\/main\/business\.json$/);
  assert.equal(FIG_URLS[0], 'https://devanaire02.github.io/figures/limits.json');
});

test('mergeFigures rejects out-of-range values', () => {
  const bad = { ...JSON.parse(JSON.stringify(FIG[2026])), lastVerified: '2026-12-30', k401: 1 };
  assert.equal(mergeFigures({ 2026: bad }), false);
  assert.equal(mergeFigures({ years: { 2026: bad } }), false);
  assert.equal(FIG[2026].k401, 24500);
});

test('mergeFigures rejects bad shape and bad text', () => {
  const v = JSON.parse(JSON.stringify(FIG[2026]));
  v.lastVerified = '2026-12-30';
  delete v.dc;
  assert.equal(mergeFigures({ years: { 2026: v } }), false);
  const w = JSON.parse(JSON.stringify(FIG[2026]));
  w.lastVerified = '2026-12-30'; w.source = '<script>';
  assert.equal(mergeFigures({ years: { 2026: w } }), false);
});

test('mergeFigures accepts a valid newer copy and a new year', () => {
  const ok = JSON.parse(JSON.stringify(FIG[2027]));
  ok.lastVerified = '2026-12-30';
  ok.k401 = 24500;
  assert.equal(mergeFigures({ years: { 2028: ok } }), true);
  assert.ok(FIG[2028]);
  // Without a 2028 business.json year the default stays on the latest year both files have.
  assert.equal(defaultYear(new Date('2028-02-01')), 2027);
  BIZ[2028] = JSON.parse(JSON.stringify(BIZ[2027]));
  assert.equal(defaultYear(new Date('2028-02-01')), 2028);
  delete BIZ[2028];
  delete FIG[2028];
});

test('mergeBiz validates and merges', () => {
  const ok = JSON.parse(JSON.stringify(BIZ[2027]));
  ok.lastVerified = '2026-12-31';
  assert.equal(mergeBiz({ years: { 2028: ok } }), true);
  assert.ok(BIZ[2028]);
  delete BIZ[2028];
  const bad = JSON.parse(JSON.stringify(BIZ[2026]));
  bad.lastVerified = '2026-12-31'; bad.il.corp = 'x';
  assert.equal(mergeBiz({ years: { 2026: bad } }), false);
});

test('loadFigures is safe with no network or storage', async () => {
  const f = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('blocked'); };
  try { assert.equal(await loadFigures(), false); } finally { globalThis.fetch = f; }
});

const later = o => { o.lastVerified = '2026-12-31'; return o; };

test('null is rejected where a number is required, allowed where built-in is null', () => {
  const v = later(JSON.parse(JSON.stringify(FIG[2026]))); v.dc = null;
  assert.equal(mergeFigures({ years: { 2026: v } }), false);
  const w = later(JSON.parse(JSON.stringify(FIG[2027]))); w.ss.maxFRA = null; w.k401 = 25600;
  assert.equal(mergeFigures({ years: { 2027: w } }), true);
  assert.equal(FIG[2027].k401, 25600);
  FIG[2027].k401 = 25500; FIG[2027].lastVerified = '2026-12-17';
});

test('nested typos are rejected', () => {
  const b = later(JSON.parse(JSON.stringify(BIZ[2026]))); b.qbi.mfj.start = 40350;
  assert.equal(mergeBiz({ years: { 2026: b } }), false);
  const m = later(JSON.parse(JSON.stringify(FIG[2026]))); m.MFJ.br[0] = 2480;
  assert.equal(mergeFigures({ years: { 2026: m } }), false);
  const s = later(JSON.parse(JSON.stringify(FIG[2026]))); s.ss.wageBase = 18450;
  assert.equal(mergeFigures({ years: { 2026: s } }), false);
  assert.equal(BIZ[2026].qbi.mfj.start, 403500);
  assert.equal(FIG[2026].MFJ.br[0], 24800);
});

test('a legitimate 2027-style change passes', () => {
  const b = later(JSON.parse(JSON.stringify(BIZ[2027]))); b.qbi.mfj.start = 417000; b.salt.cap = 41000;
  assert.equal(mergeBiz({ years: { 2027: b } }), true);
  assert.equal(BIZ[2027].qbi.mfj.start, 417000);
  BIZ[2027].qbi.mfj.start = 416600; BIZ[2027].salt.cap = 40804; BIZ[2027].lastVerified = '2026-12-20';
});

test('years and the default year use only years in both figure sets', () => {
  FIG[2091] = JSON.parse(JSON.stringify(FIG[2027]));
  try {
    assert.ok(!years().includes(2091));
    assert.ok(years().every(k => FIG[k] && BIZ[k]));
    const last = Math.max(...years());
    assert.equal(defaultYear(new Date('2091-06-01')), last);
    assert.ok(Y(defaultYear(new Date('2091-06-01'))).biz);
  } finally { delete FIG[2091]; }
});
