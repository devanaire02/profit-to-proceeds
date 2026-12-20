// "Before you sign": five gates on one line, from the years before a sale to the year after.
// What is still yours to change sits in gold; what the agreement locks in is grey. Each gate is its own element
// (data-gate) so Present can step through them. Year figures are read from Y(state.year); none are typed here.
import { state, registerView, setPanelFigures, drawer, fmt$, go } from './app.js';
import { Y } from './figures.js';
import { fmtFull, fmtDate, esc } from './format.js';

export const LINKS = {
  gains: ['Every Gain Has an Ending', 'https://devanaire02.github.io/every-gain/'],
  estate: ['Estate Tax Strategies', 'https://devanaire02.github.io/estate-tax-strategies/'],
  limits: ['Limits & Levers', 'https://devanaire02.github.io/limits-and-levers/'],
  hub: ['Estate Planning hub', 'https://devanaire02.github.io/estate-planning/']
};
export const link = k => `<a href="${LINKS[k][1]}" target="_blank" rel="noopener">${esc(LINKS[k][0])}</a>`;
const $ = (r, s) => r.querySelector(s);
const TEAM = 'your advisor team, CPA and estate attorney';
const SW = { you: 'rc', fed: 'rf', il: 'ri' };

/* Each item: id, tag (whose money it touches), title, one short line, and optionally on(ctx)/off(ctx) and a drawer. */
export const giftSource = y => `IRS Rev. Proc. ${y.docs.rp}; P.L. 119-21`;
const GATES = [
  { id: 'years', n: 1, name: 'Years before', sub: 'No buyer yet. The most is still open.', open: true, items: [
    { id: 'gifts', tag: 'you', title: c => c.s.entity === 'sole' ? 'Gifts of part of the business to family' : 'Gifts of shares to family', more: true, text: c => `${fmtFull(c.y.gift.annual)} a year from each giver to each recipient, before any lifetime exemption.` },
    { id: 'aoi', tag: 'you', title: 'Gifts to a charitable trust or donor-advised fund', more: true, text: () => 'Complete before the deal binds, or the gain stays yours: assignment of income.' },
    { id: 'qsbs', tag: 'fed', title: 'QSBS check', text: () => 'C corporation stock only: issue date and holding time decide.',
      on: c => c.s.entity === 'c', off: () => 'Applies to C corporation stock only. Yours is not one.' },
    { id: 'buysell', tag: 'you', title: 'Buy-sell review', more: true, text: () => 'It can set who may buy, at what price and with whose approval.' }
  ] },
  { id: 'loi', n: 2, name: 'Letter of intent', sub: 'Price and structure are named. Not yet binding.', open: true, items: [
    { id: 'freorg', tag: 'fed', title: 'F reorganization', more: true, text: () => 'A holding-company step lets a buyer buy an S corporation as an asset deal.',
      on: c => c.s.entity === 's', off: () => 'Used with S corporations. Not part of this picture for your entity.' },
    { id: 'cbnotice', tag: 'fed', title: 'Cash balance plan end date', more: 'cbwind', text: () => 'Set the date and give participants written notice ahead of it.',
      on: c => !!(c.s.plans && c.s.plans.cb), off: () => 'No cash balance plan in this picture.' },
    { id: 'residency', tag: 'il', title: c => c.il ? 'Illinois residency' : 'Where you live', more: true, text: c => c.il
      ? (c.s.entity === 'sole' ? 'Illinois taxes a resident on the whole gain; a nonresident\'s gain generally follows where the business\'s assets and income are.' : 'Illinois taxes a resident on the whole gain; for a nonresident, it depends on whether shares or assets are sold.')
      : 'A move before a sale is a question for your advisor team.' },
    { id: 'exclusive', tag: 'you', title: 'Exclusivity and price terms', text: () => 'Often one buyer for a set period; price is usually not binding yet.' }
  ] },
  { id: 'signing', n: 3, name: 'Signing', sub: 'The agreement binds. The gain is now yours.', bind: true, items: [
    { id: 'aoi2', tag: 'you', title: 'Gifts no longer move the gain', more: 'aoi', text: c => (c.s.entity === 'sole' ? 'Business assets' : 'Shares') + ' given after signing are still taxed to you.' },
    { id: 'ilentity', tag: 'il', title: c => c.il ? 'Illinois entity tax in the sale year' : 'State entity tax in the sale year', text: c => `The election is ${c.s.ptetSale ? 'on' : 'off'} here. See <a href="#timely" data-go="timely">What's timely</a>.`,
      on: c => c.il && (c.s.entity === 's' || c.s.entity === 'llp'), off: () => 'For an S corporation or partnership in a state that taxes at the entity.' },
    { id: 'alloc', tag: 'fed', title: 'How the price is split', more: true, text: () => 'Equipment, goodwill and other items are taxed differently.' },
    { id: 'note', tag: 'you', title: 'Seller note and escrow terms', text: () => 'Tax follows the payments you actually receive.' }
  ] },
  { id: 'closing', n: 4, name: 'Closing', sub: 'The money moves.', items: [
    { id: 'est', tag: 'fed', title: 'Estimated tax on the gain', text: () => 'Not withheld. Your CPA sets the payment dates.' },
    { id: 'ilsrc', tag: 'il', title: 'Where the gain is reported', text: c => c.s.entity === 'sole' ? 'A resident reports the whole gain to Illinois. A nonresident\'s gain generally follows where the business\'s assets and income are.' : 'A resident reports the whole gain to Illinois. For a nonresident, gain on shares generally follows where you live; an asset sale follows where the business\'s assets and income are.',
      on: c => c.il, off: () => 'No state tax in this picture.' },
    { id: 'hold', tag: 'you', title: 'What is held back', text: () => 'A holdback or escrow is paid later and taxed by the agreement.' }
  ] },
  { id: 'after', n: 5, name: 'After', sub: 'Wind-down and the next plan.', items: [
    { id: 'cbfinal', tag: 'fed', title: 'Finish the cash balance plan', more: 'cbwind', text: () => 'Pay out or roll over balances, then file the final return.',
      on: c => !!(c.s.plans && c.s.plans.cb), off: () => 'No cash balance plan in this picture.' },
    { id: 'track', tag: 'fed', title: 'Track what is still coming', text: () => 'A note or earn-out brings tax with each payment.' },
    { id: 'estate', tag: 'you', title: 'Update the estate plan', text: () => `Wills and trusts are read against the new picture. ${link('hub')}.` }
  ] }
];

const MORE = {
  aoi: c => `<h2>Assignment of income</h2>
    <p class="dw-p">Income is taxed to the person who earned it. If a sale is effectively settled and you then give away ${c.s.entity === 'sole' ? 'part of the business' : 'the shares'}, the IRS and the courts can treat it as though you sold first and gave the cash.</p>
    <p class="dw-p">You are taxed on the gain as if you sold first; a gift to charity still brings a deduction, but the gain itself is not avoided.</p>
    <h3>Where the line tends to sit</h3>
    <ul class="dw-ul"><li>A binding purchase agreement is the clearest line. Gifts that are complete before it stand on firmer ground.</li>
    <li>A gift is complete when the family member, trust, charity or donor-advised fund actually owns ${c.s.entity === 'sole' ? 'what was given: paperwork, an appraisal and a title transfer for the assets come first' : 'the shares: paperwork, an appraisal and a transfer on the company\'s books come first'}.</li>
    <li>A letter of intent usually does not bind, but a gift made once the terms are named gets closer scrutiny.</li>
    ${c.s.entity === 's' ? '<li>Who may hold S corporation shares is limited, so a charitable trust has to be checked against that.</li>' : ''}</ul>
    <p class="dw-p">Where the line sits for your facts is a question for ${TEAM}. Gifts of stock to charity are covered in ${link('gains')}.</p>`,
  gifts: c => `<h2>${c.s.entity === 'sole' ? 'Gifts of part of the business' : 'Gifts of shares'}</h2><p class="dw-p">${c.s.entity === 'sole' ? 'Business assets (or an interest, once the business is set up as an LLC)' : 'Shares'} given before a price exists are valued on the business as it stands then. This year each giver can give ${fmtFull(c.y.gift.annual)} to each recipient without using any lifetime exemption, and the exemption is ${fmtFull(c.y.gift.exemption)} per person.</p><p class="dw-p">${link('estate')} walks through the longer routes: grantor trusts, family partnerships and the rest.</p><p class="dw-src">${esc(giftSource(c.y))} · checked ${esc(fmtDate(c.y.lastVerified))}</p>`,
  buysell: () => `<h2>Buy-sell review</h2><ul class="dw-ul"><li>Who must approve a sale of shares, and who has the first right to buy them.</li><li>Whether the agreement sets a price or a formula, and when it was last updated.</li><li>What happens on death, disability or a co-owner leaving: the same agreement often governs all of it.</li></ul><p class="dw-p">If there are co-owners, they are part of every step before signing. ${TEAM} read it with you.</p>`,
  cbwind: () => `<h2>Ending a cash balance plan</h2>
    <ul class="dw-ul"><li><b>Adopt the end date.</b> The plan is amended or resolved to end on a stated date, and new benefits stop building.</li>
    <li><b>Give notice.</b> Participants get written notice ahead of the date; where the plan is covered, the Pension Benefit Guaranty Corporation does too.</li>
    <li><b>IRS determination.</b> Asking the IRS to confirm the plan's qualified status at termination is optional.</li>
    <li><b>Fund to the full benefit.</b> Accrued benefits become fully vested, and the plan has to hold enough to pay all of them. A shortfall is paid in.</li>
    <li><b>Pay out or roll over.</b> Balances go to participants or to IRAs, then the plan files its final return.</li></ul>
    <p class="dw-p">A contribution is deductible for a tax year if it is paid by that year's return due date, extensions included. The plan year, the business's tax year and the closing date are lined up with that in mind. ${TEAM} run the steps.</p>`,
  freorg: () => `<h2>F reorganization</h2><p class="dw-p">The owners place the S corporation under a new holding company, the old company becomes an LLC, and the buyer purchases the LLC. For tax it is an asset purchase, while the company, its contracts and its tax number carry on.</p><p class="dw-p">It commonly happens just before closing. The timing is about mechanics: the date the subsidiary election takes effect, state filings, and assigning contracts and permits where they cannot simply carry over. ${TEAM} run the sequence.</p>`,
  alloc: () => `<h2>How the price is split</h2><p class="dw-p">An asset sale divides the price among equipment, inventory, goodwill and other items. Equipment that was written off earlier comes back as ordinary income, like pay, without payroll tax. Goodwill is generally taxed as gain.</p><p class="dw-p">The buyer and seller file matching forms for the split, so it is agreed at signing, not after.</p>`,
  residency: c => `<h2>${c.il ? 'Illinois residency' : 'Where you live'}</h2>
    <ul class="dw-ul">${c.il ? (c.s.entity === 'sole' ? '<li>Illinois taxes a resident on the whole gain. For a nonresident, gain on the business\'s assets is generally taxed where those assets and income are.</li>' : '<li>Illinois taxes a resident on the whole gain. For a nonresident, gain on selling shares is generally taxed by the state where you live, while gain on an asset sale (or a deemed asset sale) is generally taxed where the business\'s assets and income are.</li>') : ''}
    <li>Residency on the closing date, and how long you have lived there, matter for the state return.</li>
    <li>A move that happens shortly before a sale is looked at closely.</li></ul>
    <p class="dw-p">Your advisor team and CPA can confirm how it applies, before any move is made.</p>`
};

function ctx() {
  const s = state, y = Y(s.year);
  const il = s.state === 'IL';
  return { s, y, il, passThrough: s.entity === 's' || s.entity === 'llp' };
}
const itemOn = (it, c) => !it.on || it.on(c);

function gateHtml(g, c) {
  const items = g.items.map(it => {
    const on = itemOn(it, c), tag = SW[it.tag];
    const title = typeof it.title === 'function' ? it.title(c) : it.title;
    const body = on ? it.text(c) : it.off(c);
    const key = typeof it.more === 'string' ? it.more : it.id;
    return `<div class="bf-item${on ? '' : ' off'}" data-item="${it.id}" ${on && it.more ? `role="button" tabindex="0" data-more="${key}"` : ''}>
      <div class="bf-h"><i class="sw ${tag}" aria-hidden="true"></i><span class="bf-t">${esc(title)}</span></div><p>${body}</p></div>`;
  }).join('');
  return `<div class="bf-seg ${g.bind ? 'bind' : g.open ? 'open' : 'set'}" aria-hidden="true"></div>
    <div class="bf-n">${g.n}</div><h3 class="bf-name">${esc(g.name)}</h3><p class="bf-sub">${esc(g.sub)}</p>${items}`;
}

function build(root) {
  root.innerHTML = `<div class="bf">
    <div class="bf-head"><p class="kick">Five gates between now and the wire</p><h2>What is still yours to change at each.</h2>
    <p class="bf-lead">The line runs from the years before a sale to the year after. Gold lines mark gates where terms are still open, the heavy rule is the binding agreement, and grey lines are what it has set.</p></div>
    <div class="bf-gates">${GATES.map(g => `<section class="bf-gate" data-gate="${g.id}" aria-label="${esc(g.name)}"></section>`).join('')}</div>
    <div class="bf-key"></div>
    <p class="bf-fine"></p><p class="bf-rel"></p></div>`;
  const hit = e => {
    if (e.target.closest('a')) return;
    const item = e.target.closest('[data-more]');
    if (!item) return;
    const c = ctx(), k = item.dataset.more;
    if (drawer.isOpen && drawer.el.dataset.k === k) { drawer.close(); return; }
    if (!MORE[k]) return;
    const d = drawer.open(MORE[k](c), { anchor: item, title: 'Details' });
    d.classList.add('wide'); d.dataset.k = k;
  };
  root.addEventListener('click', e => {
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); go(g.dataset.go); return; }
    hit(e);
  });
  root.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-more]')) { e.preventDefault(); hit(e); } });
}

function render(root) {
  if (!root.dataset.built) { build(root); root.dataset.built = '1'; }
  const c = ctx();
  for (const g of GATES) $(root, `[data-gate="${g.id}"]`).innerHTML = gateHtml(g, c);
  $(root, '.bf-key').innerHTML = `<span><i class="sw rc"></i>Yours: gifts, plans, terms</span><span><i class="sw rf"></i>Federal tax</span><span><i class="sw ri"></i>${c.il ? 'Illinois' : 'State'} tax</span><span><i class="bf-kopen" aria-hidden="true"></i>Terms still open</span><span><i class="bf-kbind" aria-hidden="true"></i>Binding agreement</span><span><i class="bf-kset" aria-hidden="true"></i>Set by the agreement</span>`;
  $(root, '.bf-fine').innerHTML = `Gift figures: ${esc(giftSource(c.y))} · checked ${esc(fmtDate(c.y.lastVerified))}. The rules above are general; how they apply to your facts is for ${TEAM}.`;
  $(root, '.bf-rel').innerHTML = `<span>Related</span>${link('gains')}${link('estate')}${link('hub')}`;
  const yrs = Math.max(0, Math.round((+c.s.saleAge || 0) - (+c.s.age || 0)));
  setPanelFigures(`<div class="pf"><div class="k">Years to the planned sale</div><div class="pn g">${yrs === 0 ? 'This year' : yrs}</div>
    <p>${yrs === 0 ? 'every gate falls in the next few months' : `sale at ${+c.s.saleAge}, from age ${+c.s.age}`}</p>
    <div class="k">Gift from each giver, each recipient</div><div class="pn">${fmtFull(c.y.gift.annual)}</div>
    <p>a year, before any lifetime exemption</p><p>${esc(giftSource(c.y))} · checked ${esc(fmtDate(c.y.lastVerified))}</p></div>`);
}

registerView('before', render);
