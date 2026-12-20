import test from 'node:test';
import assert from 'node:assert/strict';
import { fmt$, fmtFull, parseMoney } from '../js/format.js';
test('short form rounds into M', () => {
  assert.equal(fmt$(999999, { short: true }), '$1.0M');
  assert.equal(fmt$(594000, { short: true }), '$594K');
  assert.equal(fmt$(14e6), '$14.0M');
  assert.equal(fmt$(250e6), '$250M');
});
test('full dollars and parsing', () => {
  assert.equal(fmtFull(14e6), '$14,000,000');
  assert.equal(parseMoney('15,500,000'), 15500000);
  assert.equal(parseMoney('2.5m'), 2500000);
  assert.equal(parseMoney('600k'), 600000);
  assert.ok(isNaN(parseMoney('abc')));
});
