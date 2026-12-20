// "What's timely": what changed that touches a sale or a business's yearly math, for the year chosen.
// Numbers come from Y(state.year) (limits.json and business.json). Facts that are law, not yearly figures, are words
// kept in LAW below with their own source and check date, so they can move into the shared figures later.
import { state, registerView, setPanelFigures } from './app.js';
import { FIG, Y } from './figures.js';
import { fmtFull, fmtDate, esc } from './format.js';
import { link, giftSource } from './before.js';

/* ===================== LAW (not yearly figures) =====================
   Each carries its source and the date it was last checked. Keep together. */
const LAW = {
  qbi: { source: 'P.L. 119-21 §70105 (IRC §199A made permanent, wider phase-in, minimum deduction)', lastVerified: '2026-12-20' },
  qsbs: { source: 'P.L. 119-21 §70431 (IRC §1202 for stock issued after July 4, 2025)', lastVerified: '2026-12-20',
    tiers: [['three years', '50%'], ['four years', '75%'], ['five years', '100%']], cap: '$15 million, indexed for inflation', assets: '$75 million' },
  ilpte: { source: 'Illinois Public Acts 104-0453 and 104-0468; 35 ILCS 5/201(p)', lastVerified: '2026-12-20' },
  ilqsbs: { source: 'Illinois Public Act 104-0468; 35 ILCS 5/203 (federally excluded small business stock gain added back, tax years ending on or after December 31, 2026)', lastVerified: '2026-12-20' },
  bonus: { source: 'P.L. 119-21 §70301 (IRC §168(k): 100% bonus depreciation restored)', lastVerified: '2026-12-20' }
};
/* ================================================================ */

/* Section numbers inside each year's Rev. Proc. (the Rev. Proc. and notice numbers come from the year's figures, y.docs). */
const SEC = { 2026: { qbi: '§.26' }, 2027: { qbi: '§3.28' } };
const TEAM = 'your advisor team, CPA and estate attorney';
const pct = (x, d = 2) => `${+(x * 100).toFixed(d)}%`;

function items(c) {
  const { y, b, py, yr } = c;
  const mfj = c.s.filing !== 'single';
  const qbiNow = mfj ? b.qbi.mfj : b.qbi.single, qbiWas = py && py.biz ? (mfj ? py.biz.qbi.mfj : py.biz.qbi.single) : null;
  const list = [];
  list.push({ id: 'qbi', kind: 'New law and this year\'s figures', title: 'The business income deduction is permanent', source: [{ source: `IRS Rev. Proc. ${y.docs.rp} ${(SEC[yr] || {}).qbi || ''}; P.L. 119-21 §70105`.replace(/ ;/, ';'), lastVerified: b.lastVerified }],
    body: `Owners of pass-through businesses keep the deduction on qualified business income. The range over which it phases in or out is wider than before (${fmtFull(qbiNow.width)}), and a minimum deduction of ${fmtFull(b.qbi.minDed)} applies to owners who materially participate in the business, once their qualified income reaches ${fmtFull(b.qbi.minQbi)}. How it applies to you depends on your income and kind of work.`,
    figs: [[mfj ? 'Starts to narrow above (joint)' : 'Starts to narrow above (single)', qbiNow.start, qbiWas && qbiWas.start]] });
  list.push({ id: 'qsbs', kind: 'New law', title: 'Small business stock: three tiers for newly issued stock', source: [LAW.qsbs, LAW.ilqsbs],
    body: `For C corporation stock issued after July 4, 2025, gain left out of tax grows with the holding time: ${LAW.qsbs.tiers.map(t => `${t[1]} at ${t[0]}`).join(', ')}. The cap per issuer is ${LAW.qsbs.cap}, and the company's gross assets have to be under ${LAW.qsbs.assets} when the stock is issued. Only C corporation stock qualifies. Illinois adds the federally excluded gain back for tax years ending on or after December 31, 2026 (Public Act 104-0468), so Illinois still taxes it at ${pct(b.il.ind)}. ${link('gains')} covers the tests in full.`,
    figs: [] });
  list.push({ id: 'ilpte', kind: 'New law', title: 'Illinois entity tax election, open each year', source: [LAW.ilpte],
    body: `S corporations and partnerships can elect to pay Illinois tax at the entity, at ${pct(b.il.ind)}. Public Act 104-0453 removed the end date, so the election is available each year while the federal cap on state and local tax deductions applies. Public Act 104-0468 added a second base option for partnerships, for tax years ending on or after December 31, 2026. The business generally deducts that tax, which is how it sits outside the individual deduction cap. This picture includes it in the sale year when the switch is on.`,
    figs: [['Illinois rate on the income', b.il.ind, py && py.biz && py.biz.il.ind, 'pct']] });
  list.push({ id: 'salt', kind: 'This year\'s figures', title: 'State and local tax deduction cap', source: [{ source: 'P.L. 119-21 §70120 (IRC §164(b)(7))', lastVerified: b.lastVerified }],
    body: `The cap on deducting state and local taxes on a personal return is higher than it was, and it phases down for higher incomes. The higher cap returns to $10,000 in 2030, and the phase-down never takes it below $10,000. A tax paid by the business itself, as in the Illinois election, sits outside this cap.`,
    figs: [['Cap', b.salt.cap, py && py.biz && py.biz.salt.cap], ['Phase-down starts above', b.salt.phaseStart, py && py.biz && py.biz.salt.phaseStart]] });
  list.push({ id: 'bonus', kind: 'New law', title: '100% bonus depreciation is back', source: [LAW.bonus],
    body: `Qualifying equipment acquired after January 19, 2025 can be deducted in full in the first year. In a sale, the earlier write-offs come back as ordinary income, like pay, without payroll tax. That is the recapture line in the asset-sale picture.`,
    figs: [] });
  list.push({ id: 'plans', kind: 'This year\'s figures', title: `Plan limits for ${yr}`, source: [{ source: `IRS Notice ${y.docs.notice}`, lastVerified: y.lastVerified }],
    body: `What can go into plans each year sets how much of a profitable year reaches a plan before a sale. ${link('limits')} has the full table, with the catch-up ages.`,
    figs: [['401(k) deferral', y.k401, py && py.k401], ['Defined benefit, yearly benefit limit', y.db, py && py.db], ['Total additions limit', y.dc, py && py.dc]] });
  list.push({ id: 'gift', kind: 'This year\'s figures', title: `Gifting limits for ${yr}`, source: [{ source: giftSource(y), lastVerified: y.lastVerified }],
    body: `Shares given before a price exists use the yearly exclusion first, then the lifetime exemption. ${link('estate')} walks through the routes.`,
    figs: [['Yearly exclusion, each recipient', y.gift.annual, py && py.gift && py.gift.annual], ['Lifetime exemption, each person', y.gift.exemption, py && py.gift && py.gift.exemption]] });
  return list;
}

function figHtml([label, now, was, kind]) {
  const f = v => kind === 'pct' ? pct(v) : fmtFull(v);
  const wasHtml = was != null && was !== now ? `<small>was ${f(was)} last year</small>` : was != null ? '<small>same as last year</small>' : '';
  return `<div class="tm-f"><span>${esc(label)}</span><b>${f(now)}</b>${wasHtml}</div>`;
}

function rowHtml(it) {
  const src = it.source.map(s => `${esc(s.source)} · checked ${esc(fmtDate(s.lastVerified))}`).join('<br>');
  return `<article class="tm-row" data-item="${it.id}"><div class="tm-w"><span class="tm-k">${esc(it.kind)}</span><h3>${esc(it.title)}</h3><p>${it.body}</p></div>
    <div class="tm-figs">${it.figs.map(figHtml).join('')}</div><p class="tm-src">${src}</p></article>`;
}

function build(root) {
  root.innerHTML = `<div class="tm"><div class="tm-head"><p class="kick"></p><h2></h2><p class="tm-lead"></p></div><div class="tm-rows"></div><p class="tm-fine"></p></div>`;
}

function render(root) {
  if (!root.dataset.built) { build(root); root.dataset.built = '1'; }
  const s = state, y = Y(s.year), b = y.biz;
  const prevYear = Math.max(...Object.keys(FIG).map(Number).filter(k => k < s.year), -Infinity);
  const py = isFinite(prevYear) ? Y(prevYear) : null;
  const c = { s, y, b, py, yr: s.year };
  root.querySelector('.tm-head .kick').textContent = `What is timely in ${s.year}`;
  root.querySelector('.tm-head h2').textContent = 'The rules for a business and its sale.';
  root.querySelector('.tm-lead').textContent = `The figures below belong to the ${s.year} tax year${py ? `, with ${prevYear} beside them where it differs` : ''}. Switch the year at the top to see the other.`;
  root.querySelector('.tm-rows').innerHTML = items(c).map(rowHtml).join('');
  root.querySelector('.tm-fine').innerHTML = `Where each rule applies to your facts is for ${TEAM}. Related: ${link('limits')} · ${link('gains')} · ${link('estate')}.`;
  const mfj = s.filing !== 'single', q = mfj ? b.qbi.mfj : b.qbi.single;
  setPanelFigures(`<div class="pf"><div class="k">${s.year}: business income deduction narrows above</div><div class="pn g">${fmtFull(q.start)}</div>
    <p>${mfj ? 'joint filers' : 'single filers'}, taxable income</p>
    <div class="k">State and local tax deduction cap</div><div class="pn">${fmtFull(b.salt.cap)}</div>
    <p>phases down above ${fmtFull(b.salt.phaseStart)}</p></div>`);
}

registerView('timely', render);
