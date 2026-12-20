// "When it changes hands": six ways to be paid one sale price. Pure; no rounding inside.
// Every sale tax is an increment over the owner's other income in the sale year (base ordinary taxable).
import { fedIncrement, niit } from './tax.js';

const pos = x => (x > 0 && isFinite(x) ? x : 0);
const $ = n => '$' + Math.round(n).toLocaleString('en-US');
const pct = x => `${+(x * 100).toFixed(2)}%`;

// The 3.8% tax reaches the gain when the owner doesn't materially participate, or on C corporation stock
// (the "work in the business" exclusion, section 1411(c)(4), doesn't reach C corporation stock).
export const niitOn = inp => inp.entity === 'c' || !inp.works;
export const niitLine = inp => niitOn(inp)
  ? (inp.entity === 'c' ? 'the 3.8% net investment income tax applies as well, because the work-in-the-business exclusion does not reach C corporation stock'
    : 'the 3.8% net investment income tax applies as well, because you do not work in the business')
  : 'the 3.8% net investment income tax does not apply, because you work in the business';

// Context shared by every row.
function ctx(inp, y) {
  const f = inp.filing === 'single' ? 'single' : 'mfj', std = y[f === 'single' ? 'S' : 'MFJ'].std;
  const other = pos(inp.otherIncome ?? inp.salary);
  const ilOn = inp.state !== 'none', I = y.biz.il, e = inp.entity;
  const price = pos(inp.price), basis = pos(inp.basis);
  return {
    f, other, base: pos(other - std), ilOn, e,
    ind: ilOn ? I.ind : 0, repl: ilOn ? I.repl : 0, corp: ilOn ? I.corp + I.corpRepl : 0,
    niitOn: niitOn(inp),
    price, basis, gain: pos(price - basis), recap: Math.min(pos(inp.recap), pos(price - basis)),
    pass: e === 's' || e === 'llp'
  };
}

// Tax on a long-term gain of g stacked on the base income, year-one or any later year alike.
function gainTax(c, y, g) {
  const fed = fedIncrement(c.base, 0, g, y, c.f) + niit(g, c.other + g, y, c.f, c.niitOn);
  return { fed, il: g * c.ind };
}

function stock(c, y) {
  const t = gainTax(c, y, c.gain);
  return { fedNow: t.fed, ilNow: t.il, entityNow: 0, later: { fed: 0, il: 0 } };
}

function asset(inp, c, y) {
  if (c.e === 'c') {
    // Two layers: the company pays 21% federal and Illinois 9.5% (deducted federally), then the owner is taxed on the distribution.
    const entityIl = c.gain * c.corp, entityFed = pos(c.gain - entityIl) * y.biz.fedCorp;
    const g = pos(c.price - entityIl - entityFed - c.basis), t = gainTax(c, y, g);
    return { fedNow: t.fed, ilNow: t.il, entityNow: entityIl + entityFed, later: { fed: 0, il: 0 },
      detail: { entityFed, entityIl, ownerGain: g } };
  }
  const ptet = c.pass && !!inp.ptetSale;
  const entityRepl = c.pass ? c.gain * c.repl : 0, entityPtet = ptet ? c.gain * c.ind : 0;
  const entity = entityRepl + entityPtet;
  // Recapture is ordinary income; the entity's Illinois taxes come off the ordinary pass-through (it may go below zero and offset the gain).
  const fed = fedIncrement(c.base, c.recap - entity, c.gain - c.recap, y, c.f)
    + niit(c.gain, c.other + c.gain, y, c.f, c.niitOn);
  return { fedNow: fed, ilNow: ptet ? 0 : c.gain * c.ind, entityNow: entity, later: { fed: 0, il: 0 },
    detail: { entityFed: 0, entityIl: entity } };
}

// An installment sale: cash now, the rest in equal yearly payments of principal.
// Every later year uses the same base income as the sale year (a simplification).
// asset: a sole proprietor's note is an asset sale; recapture is ordinary income in year one (section 453(i))
// and the capital gain follows each payment at the gross-profit ratio (gain - recapture) / price.
function installment(c, y, share, years, asset) {
  const n = Math.max(1, Math.round(years)), s = Math.min(1, pos(share));
  const rec = asset ? c.recap : 0, ratio = c.price > 0 ? (c.gain - rec) / c.price : 0;
  const capNow = c.price * (1 - s) * ratio, capYr = c.price * s * ratio / n;
  const fedNow = fedIncrement(c.base, rec, capNow, y, c.f) + niit(rec + capNow, c.other + rec + capNow, y, c.f, c.niitOn);
  const yr = gainTax(c, y, capYr);
  return { now: { fed: fedNow, il: (rec + capNow) * c.ind }, later: { fed: yr.fed * n, il: yr.il * n }, noteAmount: c.price * s };
}

const reachOf = (c, r, trust = 0) => c.price - trust - r.fedNow - r.ilNow - r.entityNow - r.later.fed - r.later.il;

export function saleRows(inp, y) {
  const c = ctx(inp, y), corpOrS = c.e === 's' || c.e === 'c', hasStock = c.e !== 'sole';
  const rows = [];
  const push = (id, title, sub, r, extra = {}) => rows.push({
    id, title, sub, reach: reachOf(c, r, extra.trust || 0), fedNow: r.fedNow, ilNow: r.ilNow, entityNow: r.entityNow,
    later: r.later, trust: extra.trust || 0, available: extra.available ?? true, note: extra.note || '', ...(r.detail ? { detail: r.detail } : {})
  });
  const over5 = n => n > 5e6 ? ` A note over ${$(5e6)} can carry an interest charge on the deferred tax (section 453A).` : '';
  const stockNote = hasStock ? '' : 'A sole proprietorship has no shares to sell; the business is sold as assets.';

  push('stock', 'Stock sale, all cash', 'You sell your shares; all the gain is taxed this year.', stock(c, y),
    { available: hasStock, note: stockNote || (c.e === 'llp' ? 'Selling a partnership interest can make part of the gain ordinary income (section 751); this treats it all as capital gain.' : '') });

  const a = asset(inp, c, y);
  const B = y.biz;
  push('asset', 'Asset sale', c.e === 'c' ? 'The company sells, pays its own tax, then you are taxed on what it pays out.' : 'The company sells its assets; recapture is taxed as ordinary income.', a,
    { note: c.e === 'c' ? `Two layers: the company pays ${pct(B.fedCorp)} federal${c.ilOn ? ` and Illinois ${pct(B.il.corp + B.il.corpRepl)}` : ''} on all of its gain, then the distribution is taxed to you.`
      : c.pass && inp.ptetSale && c.ilOn ? `The entity pays Illinois ${pct(B.il.ind)} on the gain and deducts it federally, so it comes off the ordinary pass-through. Building depreciation taxed up to 25% is left out.`
      : 'Building depreciation taxed up to 25% is left out.' });

  const sh = inp.noteShare ?? 0, ny = inp.noteYears ?? 1;
  const n = installment(c, y, sh, ny, c.e === 'sole');
  push('note', 'Part as a seller note', 'Part is paid over time; tax follows each payment of principal.',
    { fedNow: n.now.fed, ilNow: n.now.il, entityNow: 0, later: n.later },
    { note: 'Each later year is taxed on the same base income as the sale year. Interest on the note is taxed as ordinary income and is not included.' + over5(n.noteAmount) + (c.e === 'sole' ? ' Recapture is ordinary income in year one; the rest of the gain is taxed as principal is paid.' : ' In an asset deal, recapture is taxed in year one.') });

  const esopC = c.e === 'c';
  const sT = stock(c, y);
  if (esopC) {
    push('esop', 'Sale to an ESOP', 'Section 1042: no tax at closing when the conditions are met.',
      { fedNow: 0, ilNow: 0, entityNow: 0, later: { fed: sT.fedNow, il: sT.ilNow } },
      { note: 'Tax is put off until the replacement stock is sold; none if it is held until death (step-up). The amount shown later is not counted against what reaches you.' });
    rows[rows.length - 1].reach = c.price;
  } else {
    push('esop', 'Sale to an ESOP', 'Taxed as a stock sale; section 1042 requires a C corporation.', sT,
      { available: c.e === 's', note: c.e === 's' ? 'Section 1042 is not open to an S corporation, so this is taxed like a stock sale (often with a seller note). Converting to a C corporation first would change that: you must have held the shares at least 3 years, the company must be a C corporation when you sell, and the ESOP must own at least 30% after. An S corporation ESOP has its own feature: the ESOP\'s share of S corporation income is not taxed (section 512(e)(3)), so a company fully owned by its ESOP pays no federal income tax. Not computed here.' : 'An ESOP requires a corporation.' });
  }

  const cs = Math.min(1, pos(inp.crtShare)), trust = c.price * cs;
  let ct;
  if (c.e === 'sole') {
    // A sole proprietor gives business assets. The gift triggers no recapture and the trust's sale is exempt, so recapture
    // is ordinary income now only on the part you keep and sell; the trust's part comes out later in its payments
    // as ordinary income, like the rest of its gain (the payments are not computed).
    const rec = c.recap * (1 - cs), cap = pos((c.gain - c.recap) * (1 - cs));
    ct = { fed: fedIncrement(c.base, rec, cap, y, c.f) + niit(rec + cap, c.other + rec + cap, y, c.f, c.niitOn), il: (rec + cap) * c.ind };
  } else ct = gainTax(c, y, pos(c.gain * (1 - cs)));
  const crtNote = c.e === 's' ? "A charitable remainder trust can't hold S corporation shares, and giving them ends the S election, so this is usually arranged differently with your advisor team, CPA and estate attorney."
    : c.e === 'llp' ? 'A trust holding an operating partnership interest owes tax on that income at 100%, so this is usually arranged differently with your advisor team, CPA and estate attorney.'
    : (c.e === 'sole' ? 'On the part you keep and sell, recapture is ordinary income in the sale year. The trust\'s part is not taxed at the gift or its sale; its recapture comes back to you later as ordinary income in the trust\'s payments. ' : '') + 'The trust pays you an income stream; that stream and the charitable deduction are not computed. The gift has to come before a binding deal.';
  push('crt', 'Part to a charitable trust first', c.e === 'sole' ? 'Part of the business goes to the trust before the sale, so its part of the gain is not taxed at closing.' : 'Shares go to the trust before the sale, so its share is not taxed at closing.',
    { fedNow: ct.fed, ilNow: ct.il, entityNow: 0, later: { fed: 0, il: 0 } },
    { trust, available: c.e === 'c' || c.e === 'sole', note: crtNote });

  const fy = inp.familyYears ?? 1, f = installment(c, y, 1, fy, c.e === 'sole');
  push('family', 'Your children buy it', 'All of it is a note, paid back over years.',
    { fedNow: f.now.fed, ilNow: f.now.il, entityNow: 0, later: f.later },
    { note: 'Each year is taxed on the same base income as the sale year. Interest is not included.' + over5(f.noteAmount) + (c.e === 'sole' ? ' Recapture is ordinary income in year one.' : '') });

  return rows;
}

// Ideas that call for a conversation more than a calculation. Sibling tools are named; URLs are added by the page.
export function shortCards(inp) {
  const e = inp?.entity;
  return [
    { id: 'freorg', title: 'F reorganization', body: e === 's'
      ? 'A way to sell an S corporation so the buyer is treated as buying assets and gets the step-up, while the company keeps its contracts and tax ID. Set up before the deal by the CPA and attorney.'
      : e === 'sole' ? 'This is an S corporation technique (Rev. Rul. 2008-18). A sole proprietorship is already sold as assets, so the buyer gets the step-up without it.'
      : 'This is an S corporation technique (Rev. Rul. 2008-18). A buyer of a partnership interest gets a similar step-up through section 743(b) when the partnership has a section 754 election; a C corporation is sold as stock or as assets.' },
    { id: 'rollover', title: 'Rollover equity', body: 'Keeping a slice of the company in the buyer\'s new entity. That slice can be tax-deferred, and it is paid later when the buyer sells again.' },
    { id: 'earnout', title: 'Earn-outs', body: 'Part of the price depends on later results. The tax usually follows the payments, and part may be treated as interest. An earn-out tied to staying employed can be taxed as pay.' },
    { id: 'mbo', title: 'Management buyout', body: 'Managers buy the company, often with a seller note and bank debt. It looks like the seller-note row, with the price set by negotiation.', link: 'Every Gain Has an Ending' },
    { id: 'recap', title: 'Recapitalization', body: 'An investor buys part of the company now, and you keep the rest to sell again later. You take some money out and are taxed on the part you sold.' },
    { id: 'buysell', title: 'Buy-sell agreement', body: 'A signed plan for what happens if an owner dies, leaves or becomes disabled. Review it before a sale; it can set the price and the buyer.', link: 'Estate Tax Strategies' }
  ];
}
