// "When it changes hands" (mock-up C, the ledger): one price, six ways to be paid, on one dollar scale.
// Rows come from saleRows(); every figure is read from the year's figures. Text never sits on a hatch.
import { state, setState, registerView, setPanelFigures, drawer, fmt$ } from './app.js';
import { Y } from './figures.js';
import { saleRows, shortCards, niitLine } from './sale.js';
import { ownYear } from './own.js';
import { fmtFull, fmtDate, esc, parseMoney } from './format.js';

const LINKS = {
  gains: ['Every Gain Has an Ending', 'https://devanaire02.github.io/every-gain/'],
  estate: ['Estate Tax Strategies', 'https://devanaire02.github.io/estate-tax-strategies/'],
  limits: ['Limits & Levers', 'https://devanaire02.github.io/limits-and-levers/'],
  hub: ['Estate Planning hub', 'https://devanaire02.github.io/estate-planning/']
};
const link = k => `<a href="${LINKS[k][1]}" target="_blank" rel="noopener">${esc(LINKS[k][0])}</a>`;
const CARD_LINK = { 'Every Gain Has an Ending': 'gains', 'Estate Tax Strategies': 'estate' };
const IDS = ['stock', 'asset', 'note', 'esop', 'crt', 'family'];
const pos = x => (x > 0 && isFinite(x) ? x : 0);
const pct = (x, d = 1) => `${+(x * 100).toFixed(d)}%`;
const $ = (r, s) => r.querySelector(s);
let openId = null;

/* ---------- words for each way to sell ---------- */
const SHORT = {
  stock: () => "Simplest. Buyers often pay less for stock, since they take on the company's past.",
  asset: () => 'What many buyers ask for. Past equipment write-offs come back taxed as ordinary income, like pay, without payroll tax.',
  note: () => "Tax follows the payments. You carry the buyer's risk until it is paid.",
  esop: e => e === 'c' ? 'Tax waits until you sell the replacement securities.' : 'Taxed like a stock sale; section 1042 is for C corporations.',
  crt: e => e === 'sole' ? 'The trust sells its part without tax and pays you; its recapture comes back to you as ordinary income in the payments.' : 'The trust sells its share without tax and pays you; the rest goes to charity.',
  family: () => "Keeps it in the family, paid from the company's own profits."
};
/* the short line on a greyed row: a whole sentence (the drawer keeps the full note) */
const SHORT_OFF = {
  crt: e => e === 's' ? "A charitable remainder trust can't hold S corporation shares, and giving them ends the S election."
    : 'A trust holding an operating partnership interest owes tax on that income at 100%.'
};
const TRADES = {
  stock: () => ({
    after: 'One gain, taxed this year at capital-gain rates. The simplest tax picture of the six.',
    timing: 'All cash at closing.',
    control: 'It ends at closing: the buyer takes the company as it is.',
    risk: "Buyers often pay less for stock, since they inherit the company's past; expect indemnities or an escrow.",
    complexity: 'Fewest moving parts.',
    family: "Fits when the family is not staying on; the same price reaches everyone who owns shares."
  }),
  asset: () => ({
    after: "Recapture is taxed as ordinary income and an entity-level tax can apply; a C corporation's sale is taxed twice.",
    timing: 'All cash at closing.',
    control: 'The buyer chooses which assets to take and which liabilities to leave.',
    risk: 'Less inherited past for the buyer, so the price tends to hold; contracts, permits and leases may call for new consents.',
    complexity: 'More paper than a stock sale: the price is spread across asset classes and some contracts have to be re-signed.',
    family: "Nothing stays in the family: the buyer takes the assets, so relatives who work in the business depend on the buyer's terms."
  }),
  note: () => ({
    after: 'Tax follows each payment of principal, so the gain spreads over the years you are paid. Interest is ordinary income. Above $5 million, an interest charge can apply to the deferred tax (section 453A).',
    timing: `${pct(state.noteShare, 0)} of the price comes over ${Math.max(1, Math.round(state.noteYears))} years; the rest at closing.`,
    control: 'You are a lender to the buyer: expect security, covenants and a say if the business is sold again.',
    risk: "You carry the buyer's credit risk until the note is paid; if the business struggles, payments can stop or be renegotiated.",
    complexity: "Moderate: note terms, security, and agreement with the buyer's bank.",
    family: 'Same as a stock sale.'
  }),
  esop: e => ({
    after: e === 'c' ? 'No tax at closing when the section 1042 conditions are met; tax waits until the replacement securities are sold, and none if they are held until death.'
      : 'Taxed like a stock sale; the section 1042 deferral is not open to an S corporation.',
    timing: "Often part cash and part seller note, since the plan borrows against the company's future cash flow.",
    control: 'Employees own through a trust. You can stay on as an officer or director for a while; a trustee votes the shares.',
    risk: "The company has to fund the purchase and later repurchases from its own cash flow.",
    complexity: 'The most involved of the six: valuation, a trustee, plan documents and a lender.',
    family: 'Employees, rather than family, become the owners.'
  }),
  crt: e => ({
    after: (e === 'sole' ? 'The trust sells its part of the business without tax. Recapture on the part you keep is taxed this year; the trust\'s recapture comes back to you as ordinary income in its payments.' : 'The trust sells its shares without tax at the sale.') + ' You receive payments from it, taxed as they come, and the rest goes to charity. The payments and the charitable deduction are not computed here.',
    timing: 'Income over years or a lifetime instead of one payment.',
    control: 'The gift cannot be undone; a trustee manages the money.',
    risk: 'A sale agreed before the gift can pull the gain back to you (assignment of income).',
    complexity: 'High: trust documents, an appraisal and a timeline set with your advisor team, CPA and estate attorney.',
    family: 'What remains at the end goes to charity, not to heirs; some families set up a separate plan to replace it.'
  }),
  family: e => ({
    after: 'Tax follows each payment of principal; interest is ordinary income.',
    timing: `Paid back over ${Math.max(1, Math.round(state.familyYears))} years from the company's profits.`,
    control: 'Your children run the company while you hold a note against it.',
    risk: 'Repayment rides on how the business does; the price has to be one you can support.',
    complexity: `Moderate: a sale to family comes with a price you can support and special rules if ${e === 'sole' ? 'what you sold is' : 'the shares are'} resold within two years (section 453(e)).`,
    family: 'Keeps the company in the family.'
  })
};
const CONDS = {
  stock: ['The company is a corporation or the interest is a share or unit that can be sold.', 'The buyer accepts the company with its past, usually with warranties and an escrow.'],
  asset: ['The buyer and seller agree how the price is spread across asset classes (Form 8594).', 'Recapture is the part of the price above tax cost that comes from past depreciation; the amount is an input here.', 'Building depreciation taxed up to 25% is left out.'],
  note: ['The buyer has to be creditworthy; most sellers ask for security and a personal guarantee.', 'Dealer real estate has its own installment rules (section 453(l)).', 'Interest on the note is taxed as ordinary income and is not included here.'],
  esop: ['Section 1042 applies to a C corporation, a three-year holding period and an ESOP that owns at least 30% after the sale.', 'Replacement securities of U.S. operating companies are bought within 12 months after the sale.', 'An S corporation ESOP is taxed like a stock sale. Converting to a C corporation first would change that and is not computed here.'],
  crt: ['The gift comes before a binding sale agreement.', 'An S corporation cannot be held by this kind of trust, and the gift ends the S election; a partnership interest has its own trust tax. Those rows are shown greyed.', 'The income stream and the charitable deduction are not computed here.'],
  family: ['The price is supportable, usually with a valuation.', 'The note carries a fair interest rate.', 'Special rules apply if the family buyer resells within two years.']
};
const SRC = {
  stock: 'IRC sections 1(h) and 1411; Illinois Income Tax Act, 35 ILCS 5/201.',
  asset: 'IRC sections 1245, 1250 and 1060; sections 1(h) and 1411; for a C corporation, section 11; 35 ILCS 5/201 and the replacement tax in the same section.',
  note: 'IRC section 453 (installment method), section 453(i) (recapture in the year of sale) and section 453A (interest charge on large notes).',
  esop: 'IRC section 1042; for S corporation owners, section 1361.',
  crt: 'IRC sections 664, 170 and 1361; Palmer v. Commissioner and Rev. Rul. 78-197: when a gift followed by a sale is taxed to the donor.',
  family: 'IRC section 453(e) (resales by related buyers), sections 483 and 1274 (interest).'
};
const PTET_SRC = 'IRS Notice 2020-75 (entity-level state tax deduction); Illinois pass-through entity tax, 35 ILCS 5/201(p); Public Acts 104-0453 and 104-0468.';

/* ---------- inputs by row ---------- */
const INPUTS = {
  asset: [['recap', 'Recapture (taxed as ordinary income)', 'money', 'dw-recap']],
  note: [['noteShare', 'Share paid as a note', 'pct', 'dw-share'], ['noteYears', 'Years to pay it', 'int', 'dw-years']],
  crt: [['crtShare', 'Share given to the trust first', 'pct', 'dw-crt']],
  family: [['familyYears', 'Years to pay it', 'int', 'dw-fyears']]
};
const passThrough = () => (state.entity === 's' || state.entity === 'llp') && state.state !== 'none';
function inputValue(k, kind) {
  const v = state[k];
  return kind === 'money' ? fmtFull(v) : kind === 'pct' ? String(+(v * 100).toFixed(2)) : String(v);
}
function inputsHtml(id) {
  const out = (INPUTS[id] || []).map(([k, label, kind, dom]) =>
    `<label for="${dom}">${esc(label)}</label><div class="dw-f"><input id="${dom}" data-k="${k}" data-kind="${kind}" inputmode="numeric" autocomplete="off" value="${esc(inputValue(k, kind))}" aria-label="${esc(label)}">${kind === 'pct' ? '<span>%</span>' : kind === 'int' ? '<span>years</span>' : ''}</div>`);
  if (id === 'asset' && passThrough())
    out.push(`<label for="dw-ptet">The entity pays Illinois tax in the sale year</label><div class="dw-f"><input id="dw-ptet" class="dw-sw" type="checkbox" data-k="ptetSale" ${state.ptetSale ? 'checked' : ''}></div>`);
  return out.length ? `<div class="dw-in">${out.join('')}</div>` : '';
}
function readInput(t) {
  const k = t.dataset.k;
  if (!k) return null;
  if (t.type === 'checkbox') return { [k]: t.checked };
  const raw = String(t.value);
  if (t.dataset.kind === 'money') { const n = parseMoney(raw); return isFinite(n) ? { [k]: Math.min(n, 1e10) } : null; }
  const n = parseFloat(raw.replace(/[^0-9.]/g, ''));
  if (!isFinite(n)) return null;
  if (t.dataset.kind === 'pct') return { [k]: Math.min(100, n) / 100 };
  return { [k]: Math.max(1, Math.min(40, Math.round(n))) };
}

/* ---------- the numbers for one row ---------- */
const later = r => r.later.fed + r.later.il;
const taxNow = r => r.fedNow + r.ilNow + r.entityNow;
const isEsopC = r => r.id === 'esop' && state.entity === 'c';
function gainOf() { return pos(state.price - state.basis); }
function rowTitle(r) {
  if (r.id === 'note') return r.title.replace(/^Part/, pct(state.noteShare, 0));
  if (r.id === 'crt') return r.title.replace(/^Part/, pct(state.crtShare, 0));
  return r.title;
}
function bar(r, price) {
  const w = x => (pos(x) / Math.max(price, 1) * 100).toFixed(3);
  const seg = (cls, x) => x > 0 ? `<i class="${cls}" style="width:${w(x)}%"></i>` : '';
  const d = r.detail || {};
  const fed = r.entityNow > 0 && d.entityFed != null ? [r.fedNow + d.entityFed, r.ilNow + d.entityIl] : [r.fedNow, r.ilNow + r.entityNow];
  const sum = r.reach + r.trust + fed[0] + fed[1] + later(r);
  const showLater = sum <= price * 1.0005;
  if (isEsopC(r)) return seg('rc', r.reach) + (later(r) > 0 ? `<i class="lf ov" style="width:${w(later(r))}%"></i>` : '');
  return seg('rc', r.reach) + seg('rk', r.trust) + seg('rf', fed[0]) + seg('ri', fed[1]) + (showLater ? seg('lf', r.later.fed) + seg('li', r.later.il) : '');
}
function reachSub(r) {
  if (r.id === 'note') return 'plus interest';
  if (r.id === 'crt') return '+ trust income';
  if (r.id === 'family') return `over ${Math.max(1, Math.round(state.familyYears))} years`;
  if (isEsopC(r)) return 'reinvested';
  return '';
}
function taxSub(r) {
  if (isEsopC(r)) return 'tax waits';
  return later(r) > 0 ? `+ ${fmt$(later(r), { short: true })} later` : '';
}
function taxCell(r) {
  const d = r.detail || {}, il = state.state !== 'none';
  const ef = r.entityNow > 0 && d.entityFed != null ? d.entityFed : 0, ei = r.entityNow > 0 ? (d.entityIl != null ? d.entityIl : r.entityNow) : 0;
  const L = [];
  const line = (cls, x, lab) => L.push(`<div class="lt ${cls}"><b>${fmt$(x, { short: true })}</b><small>${lab}</small></div>`);
  if (r.fedNow > 0 || (ef === 0 && !(il && r.ilNow > 0) && ei === 0)) line('c', r.fedNow, 'federal');
  if (ef > 0) line('c', ef, "company's federal");
  if (il && (r.ilNow > 0 || (r.fedNow === 0 && ei === 0 && ef === 0 && L.length === 0))) line('i', r.ilNow, 'Illinois');
  if (ei > 0) line('i', ei, ef > 0 ? "company's Illinois" : 'Illinois (entity)');
  return L.join('') + (taxSub(r) ? `<small class="ls">${esc(taxSub(r))}</small>` : '');
}
function rowHtml(r, price) {
  return `<div class="lg-w"><div class="lg-t">${esc(rowTitle(r))}</div><div class="lg-s">${esc(r.sub)}</div></div>
    <div class="lg-bar" aria-hidden="true">${bar(r, price)}</div>
    <div class="lg-reach"><b>${fmt$(r.reach, { short: true })}</b>${reachSub(r) ? `<small>${esc(reachSub(r))}</small>` : ''}</div>
    <div class="lg-tax">${taxCell(r)}</div>
    <div class="lg-trade">${esc(r.available ? SHORT[r.id](state.entity) : (SHORT_OFF[r.id] ? SHORT_OFF[r.id](state.entity) : r.note))}</div>`;
}

/* ---------- the drawer ---------- */
const kv = list => `<dl class="dw-kv">${list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
function worked(r, y) {
  const gain = gainOf(), il = state.state !== 'none';
  const list = [['Sale price', fmtFull(state.price)]];
  if (r.id === 'crt' && r.trust > 0) list.push(['Given to the trust first', fmtFull(r.trust)]);
  list.push(['Federal tax now', fmtFull(r.fedNow)]);
  if (il) list.push(['Illinois tax now', fmtFull(r.ilNow)]);
  if (r.entityNow > 0) list.push([r.detail && r.detail.entityFed > 0 ? "The company's own tax" : 'Entity-level Illinois tax', fmtFull(r.entityNow)]);
  if (later(r) > 0) list.push([isEsopC(r) ? 'Tax that waits (not counted)' : 'Tax later, as you are paid', fmtFull(later(r))]);
  list.push(['Reaches you', `<b>${fmtFull(r.reach)}</b>`]);
  const n = Math.max(1, Math.round(r.id === 'family' ? state.familyYears : state.noteYears));
  let extra = '';
  if (r.id === 'stock' || (r.id === 'esop' && state.entity !== 'c'))
    extra = `One gain of ${fmt$(gain, { short: true })} (the price less the ${fmt$(state.basis, { short: true })} you put in), taxed this year.`;
  else if (r.id === 'asset' && r.detail && state.entity === 'c')
    extra = `The company pays ${fmt$(r.detail.entityFed, { short: true })} federal and ${fmt$(r.detail.entityIl, { short: true })} Illinois on the sale, then you are taxed on the ${fmt$(r.detail.ownerGain, { short: true })} it pays out.`;
  else if (r.id === 'asset') {
    const rec = Math.min(pos(state.recap), gain);
    extra = `Of the ${fmt$(gain, { short: true })} gain, ${fmt$(rec, { short: true })} is recapture taxed as ordinary income and ${fmt$(gain - rec, { short: true })} is taxed at capital-gain rates.`;
  } else if (r.id === 'note') {
    const s = Math.min(1, pos(state.noteShare));
    extra = `${fmt$(state.price * (1 - s), { short: true })} is paid at closing. ${fmt$(state.price * s, { short: true })} comes as principal over ${n} years, about ${fmt$(state.price * s / n, { short: true })} a year, taxed as it arrives.`;
  } else if (r.id === 'crt')
    extra = state.entity === 'sole'
      ? `${fmt$(r.trust, { short: true })} of the business's assets go to the trust before the sale. On the part you keep, ${fmt$(Math.min(pos(state.recap), gain) * (1 - Math.min(1, pos(state.crtShare))), { short: true })} of recapture is taxed as ordinary income this year and ${fmt$((gain - Math.min(pos(state.recap), gain)) * (1 - Math.min(1, pos(state.crtShare))), { short: true })} at capital-gain rates; the trust's recapture comes back later in its payments.`
      : `${fmt$(r.trust, { short: true })} of the shares go to the trust before the sale. Tax applies to the other ${fmt$(gain * (1 - Math.min(1, pos(state.crtShare))), { short: true })} of gain.`;
  else if (r.id === 'family')
    extra = `All ${fmt$(state.price, { short: true })} is a note paid over ${n} years, about ${fmt$(state.price / n, { short: true })} a year, taxed as it arrives.`;
  else if (isEsopC(r))
    extra = 'No tax at closing. The stock-sale tax waits until the replacement securities are sold, and none if they are held until death.';
  return `${kv(list)}${extra ? `<p class="dw-p">${extra}</p>` : ''}`;
}
function ptetBlock(rows, y) {
  if (!passThrough()) {
    return `<h3>Illinois entity tax in the sale year</h3><p class="dw-p">${state.state === 'none' ? 'With no state tax chosen, there is no Illinois entity tax to compare.' : state.entity === 'c' ? 'A C corporation pays its own Illinois tax, so there is no election to compare.' : 'A sole proprietorship has no entity, so the tax is on your own return.'}</p>`;
  }
  const on = saleRows({ ...state, ptetSale: true }, y).find(r => r.id === 'asset');
  const off = saleRows({ ...state, ptetSale: false }, y).find(r => r.id === 'asset');
  const d = on.reach - off.reach;
  const col = r => [fmtFull(r.fedNow), fmtFull(r.ilNow), fmtFull(r.entityNow), `<b>${fmtFull(r.reach)}</b>`];
  const a = col(on), b = col(off);
  const rowsT = [['Federal tax now', 0], ['Illinois on your return', 1], ['Illinois paid by the entity', 2], ['Reaches you', 3]];
  return `<h3>Illinois entity tax in the sale year</h3>
    <p class="dw-p">The entity pays Illinois ${pct(y.biz.il.ind, 2)} on the gain and deducts it federally, so it comes off the ordinary pass-through. The ${pct(y.biz.il.repl)} replacement tax is paid either way. The switch is the box above.</p>
    <table class="dw-t"><thead><tr><th></th><th>With the election</th><th>Without the election</th></tr></thead><tbody>${
      rowsT.map(([l, i]) => `<tr><th scope="row">${l}</th><td>${a[i]}</td><td>${b[i]}</td></tr>`).join('')}</tbody></table>
    <p class="dw-p">${Math.abs(d) < 1 ? 'The election makes no difference to what reaches you at these figures.' : `With the election, about ${fmt$(Math.abs(d), { short: true })} ${d > 0 ? 'more' : 'less'} reaches you in the sale year.`}</p>
    <p class="dw-src">${esc(PTET_SRC)}</p>`;
}
function liveHtml(r, rows, y) {
  const t = TRADES[r.id](state.entity);
  const dims = [['After-tax', t.after], ['Timing', t.timing], ['Control', t.control], ['Risk', t.risk], ['Complexity', t.complexity], ['Family', t.family]];
  const b = y.biz;
  const gl = (r.id === 'note' || r.id === 'family') ? `<p class="dw-p">Installment sales of stock in more depth: ${link('gains')}.</p>`
    : r.id === 'crt' ? `<p class="dw-p">Gifts of stock to charity in more depth: ${link('gains')}. Trust planning more broadly: ${link('estate')}.</p>` : '';
  return `${r.available ? '' : `<div class="dw-flag"><b>Greyed out</b><span>${esc(r.note)}</span></div>`}
    <h3>How it works</h3><p class="dw-p">${esc(r.sub)}</p>${r.available && r.note ? `<p class="dw-p">${esc(r.note)}</p>` : ''}${gl}
    <h3>The worked number</h3>${worked(r, y)}
    ${r.id === 'asset' ? ptetBlock(rows, y) : ''}
    <h3>What it trades</h3><dl class="dw-tr">${dims.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <h3>Conditions</h3><ul class="dw-ul">${CONDS[r.id].map(c => `<li>${esc(c)}</li>`).join('')}</ul>
    <h3>Sources</h3><p class="dw-src">${esc(SRC[r.id])}</p><p class="dw-src">Figures: ${esc(b.source)} · checked ${esc(fmtDate(b.lastVerified))}.</p>
    <p class="dw-src">Talk it through with your advisor team, CPA and estate attorney before acting; this is an illustration, not advice.</p>`;
}
function openRow(id, rowEl, rows, y) {
  const r = rows.find(x => x.id === id);
  if (!r) return;
  const el = drawer.open(`<h2>${esc(rowTitle(r))}</h2>${inputsHtml(id)}<div class="dw-live">${liveHtml(r, rows, y)}</div>`, { anchor: rowEl, title: rowTitle(r) });
  el.classList.add('wide');
  el.addEventListener('input', e => { const p = readInput(e.target); if (p) setState(p); });
  openId = id;
  syncSel();
}
function refreshDrawer(rows, y) {
  if (!drawer.isOpen || !openId) return;
  const r = rows.find(x => x.id === openId), el = drawer.el;
  if (!r || !el) return;
  const live = $(el, '.dw-live');
  if (live) live.innerHTML = liveHtml(r, rows, y);
  for (const i of el.querySelectorAll('input[data-k]')) {
    if (document.activeElement === i) continue;
    if (i.type === 'checkbox') i.checked = !!state[i.dataset.k]; else i.value = inputValue(i.dataset.k, i.dataset.kind);
  }
}
function syncSel() {
  if (!drawer.isOpen) openId = null;
  for (const el of document.querySelectorAll('#v-hands .lg-row')) el.classList.toggle('sel', el.dataset.row === openId);
}

/* ---------- panel on the right ---------- */
function panel(rows, y) {
  const r = rows.find(x => x.id === openId) || rows.find(x => x.available) || rows[0];
  let plans = 0;
  try { plans = ownYear(state, y).intoPlans; } catch { plans = 0; }
  const il = state.state !== 'none';
  const fed = r.fedNow + (r.detail && r.detail.entityFed || 0), ilx = r.ilNow + (r.detail ? r.detail.entityIl || 0 : 0);
  setPanelFigures(`<div class="pf"><div class="k">${esc(rowTitle(r))}</div><div class="pn g">${fmt$(r.reach, { short: true })}</div>
    <p>reaches you, after <span class="c">${fmt$(fed, { short: true })} federal</span>${il ? ` and <span class="i">${fmt$(ilx, { short: true })} Illinois</span>` : ''} tax${later(r) > 0 && !isEsopC(r) ? `, with ${fmt$(later(r), { short: true })} more taxed later` : ''}</p>
    <div class="k">Until then, into plans each year</div><div class="pn">${fmt$(plans, { short: true })}</div></div>`);
}

/* ---------- build once, update in place ---------- */
function build(root) {
  root.innerHTML = `<div class="lg">
    <div class="lg-head"><p class="kick"></p><h2></h2><p class="lg-lead"></p></div>
    <div class="lg-cols" aria-hidden="true"><span>Way to sell</span><span class="lg-gh"></span><span>Reaches you</span><span>Tax now</span><span>What it trades</span></div>
    <div class="lg-rows">${IDS.map(id => `<div class="lg-row" role="button" tabindex="0" data-row="${id}"></div>`).join('')}</div>
    <div class="lg-key"><span><i class="sw rc"></i>Reaches you</span><span><i class="sw rf"></i>Federal tax</span><span class="lg-kil"><i class="sw ri"></i>Illinois tax</span><span><i class="sw lf"></i>Tax later, as you are paid</span><span><i class="sw rk"></i>In a trust that pays you</span></div>
    <p class="lg-fine"></p><p class="lg-ref" hidden></p>
    <section class="lg-more"><h3>Other ways to get there</h3><div class="lg-cards"></div></section>
    <p class="lg-links"></p></div>`;
  const hit = e => {
    const row = e.target.closest('.lg-row');
    if (!row) return;
    const id = row.dataset.row, y = Y(state.year), rows = saleRows(state, y);
    if (drawer.isOpen && openId === id) { drawer.close(); syncSel(); return; }
    openRow(id, row, rows, y);
  };
  root.addEventListener('click', hit);
  root.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('lg-row')) { e.preventDefault(); hit(e); } });
  document.addEventListener('click', () => requestAnimationFrame(syncSel), true);
  document.addEventListener('keyup', e => { if (e.key === 'Escape') syncSel(); });
}

function render(root) {
  if (!root.dataset.built) { build(root); root.dataset.built = '1'; }
  const y = Y(state.year), rows = saleRows(state, y), price = pos(state.price), gain = gainOf();
  $(root, '.lg-head .kick').textContent = 'One price, six ways to be paid';
  $(root, '.lg-head h2').textContent = 'What each one leaves you.';
  $(root, '.lg-lead').textContent = `Every row is the same ${fmt$(price, { short: true })}. What changes is who buys, when you are paid, and how much tax comes due at closing.`;
  $(root, '.lg-gh').textContent = `Where the ${fmt$(price, { short: true })} goes`;
  for (const r of rows) {
    const el = $(root, `.lg-row[data-row="${r.id}"]`);
    el.classList.toggle('off', !r.available);
    el.setAttribute('aria-label', `${rowTitle(r)}: reaches you ${fmt$(r.reach, { short: true })}, tax now ${fmt$(taxNow(r), { short: true })}${r.available ? '' : ', not open for this entity'}`);
    el.innerHTML = rowHtml(r, price);
  }
  const b = y.biz;
  const e = state.entity, ilOn = state.state !== 'none'; $(root, '.lg-kil').hidden = !ilOn;
  const bits = ['Federal long-term gain rates apply to the gain'];
  bits.push(niitLine(state));
  if (ilOn) bits.push(`Illinois taxes the gain at ${pct(b.il.ind, 2)}`);
  let fine = bits.join('; ') + '.';
  if (e === 'c') fine += ` In an asset sale the company pays federal tax at ${pct(b.fedCorp, 0)}${ilOn ? ` and Illinois at ${pct(b.il.corp + b.il.corpRepl, 1)}` : ''}, and you are taxed again on what it pays out.`;
  else {
    if (ilOn && (e === 's' || e === 'llp')) fine += ` In an asset sale, the entity also pays a ${pct(b.il.repl)} Illinois replacement tax.`;
    fine += ` The asset sale adds ${fmt$(Math.min(pos(state.recap), gain), { short: true })} of recapture taxed as ordinary income.`;
  }
  $(root, '.lg-fine').innerHTML = `${esc(fine)} Figures: ${esc(b.source)} · checked ${esc(fmtDate(b.lastVerified))}.`;
  const ref = $(root, '.lg-ref'), rate = b.ref && b.ref[state.state];
  ref.hidden = !(state.state === 'CA' || state.state === 'NY') || !rate;
  if (!ref.hidden) {
    const name = state.state === 'CA' ? 'California' : 'New York';
    ref.textContent = `${name} reference: its top rate is ${pct(rate)}, which on a ${fmt$(gain, { short: true })} gain would be about ${fmt$(gain * rate, { short: true })} of ${name} tax. The rows above stay on Illinois rates.`;
  }
  $(root, '.lg-cards').innerHTML = shortCards(state).map(c => {
    const k = CARD_LINK[c.link];
    return `<article><h4>${esc(c.title)}</h4><p>${esc(c.body)}</p>${k ? `<p class="lg-go">${link(k)}</p>` : ''}</article>`;
  }).join('');
  $(root, '.lg-links').innerHTML = `Related: ${link('gains')} · ${link('estate')} · ${link('limits')} · ${link('hub')}`;
  syncSel();
  refreshDrawer(rows, y);
  panel(rows, y);
}

registerView('hands', render);
