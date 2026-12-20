// "While you own it": six short sections, each a picture on the left, words beside it and figures in the onyx panel.
// Everything shown is read from ownYear() and the year's figures; nothing year-specific is typed here.
import { state, setState, registerView, setPanelFigures } from './app.js';
import { Y } from './figures.js';
import { ownYear, planLimits, cbDefault } from './own.js';
import { simpleLimits, grownBalance } from './plans.js';
import { ordTax, fedTax, niit, payroll } from './tax.js';
import { fmt$, fmtFull, parseMoney, esc } from './format.js';
import { syncFloors } from './opening.js';

export const SUBS = [['plans', 'Which plan fits'], ['pay', 'Salary or distributions'], ['qbi', 'QBI deduction'],
  ['ilentity', 'Illinois entity tax'], ['hsa', 'HSA and family on payroll'], ['traps', 'Traps']];
const ENT = { s: 'An S corporation', llp: 'A partnership or LLC', c: 'A C corporation', sole: 'A sole proprietorship' };
const PLAN_SW = [['k401', '401(k)'], ['ps', 'Profit sharing'], ['cb', 'Cash balance'], ['sep', 'SEP'], ['simple', 'SIMPLE IRA'], ['hsa', 'Health savings']];
const PAYS = [['solo', 'On your own'], ['spouse', 'You and your spouse'], ['staff', 'With employees']];
const pos = x => (x > 0 && isFinite(x) ? x : 0);
const K = n => fmt$(n, { short: true });
const pct = (x, d = 2) => `${+(x * 100).toFixed(d)}%`;
const OFF = { k401: false, ps: false, cb: false, sep: false, simple: false, hsa: false };

/* ---------- small components ---------- */
// Bar rows: label, bar, value. Bars carry the colour meaning; text never sits on a hatch.
function rows(list, max) {
  const m = max || Math.max(1, ...list.map(r => r.v));
  return `<div class="ow-rows">${list.map(r => `<div class="ow-r"><div class="ow-rl">${r.l}</div>
    <div class="hb" aria-hidden="true"><i class="${r.c}" style="width:${Math.max(0, Math.min(100, r.v / m * 100)).toFixed(2)}%"></i></div>
    <div class="ow-rv">${r.t ?? fmtFull(r.v)}</div></div>`).join('')}</div>`;
}
const kv = list => `<dl class="ow-kv">${list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const note = t => `<p class="ow-p">${t}</p>`;
const flag = t => `<div class="ow-flag"><b>Flagged</b><span>${t}</span></div>`;
function figs(list) {
  return list.map(([k, v, c, s]) => `<div class="pf"><div class="k">${k}</div><div class="pn ${c || ''}">${v}</div>${s ? `<p>${s}</p>` : ''}</div>`).join('');
}
const notesFor = (o, re) => { const n = o.notes.filter(x => re.test(x)); return n.length ? `<ul class="ow-notes">${n.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''; };

/* ---------- context for one render ---------- */
function ctxOf(st) {
  const y = Y(st.year), f = st.filing === 'single' ? 'single' : 'mfj';
  const ff = f === 'single' ? 'S' : 'MFJ';
  return { st, y, o: ownYear(st, y), f, ff, married: f === 'mfj', e: st.entity, biz: y.biz, q: y.biz.qbi };
}
const fl = (o, id) => (o.floors.find(x => x.id === id) || { amount: 0 }).amount;

/* ---------- 1. Which plan fits ---------- */
function planTable(c) {
  const { st, y } = c, age = st.age;
  const L = planLimits(age, y.comp, y), sl = simpleLimits(age, y.comp, y, true);
  const cu = L.catchUp, e = c.e;
  const basis = e === 'sole' ? st.profit : Math.max(fl(c.o, 'salary'), 0);
  const simpleMatch = Math.min(sl.deferral + sl.catchUp, .03 * basis);
  const t = [
    ['k401', 'Solo 401(k)', fmt$(L.dcRoom + cu), cu > 0 ? `Includes ${fmt$(cu)} catch-up at your age` : '', 'Only with no employees besides owners and their spouses', 'Deferrals count only with the plan in place by December 31 (a sole proprietor\'s first plan year can wait until the return due date, without extensions); the employer part by the filing deadline, with extensions', 'Form 5500-EZ once assets pass $250,000'],
    ['ps', 'Safe harbor 401(k) with profit sharing', fmt$(L.dcRoom + cu), 'Same limit; profit sharing is 25% of pay (6% with a cash balance plan)', 'A set share of each employee\'s pay, plus more if profit sharing is large', 'Profit sharing: by the tax filing deadline, with extensions. Deferrals count only with the 401(k) in place by December 31; safe harbor notices have their own timing', 'Form 5500 and a yearly nondiscrimination test or safe harbor notice'],
    ['cb', 'Cash balance plan', fmt$(cbDefault(age)), `A rough starting figure at age ${age}; an actuary sets the real amount`, 'A required credit for employees, often 5% to 8% of pay', 'Adopt by the tax filing deadline, with extensions; the actuary sets the amount', 'Form 5500, an actuary\'s report and a yearly valuation'],
    ['sep', 'SEP', fmt$(Math.min(.25 * y.comp, y.dc)), '25% of pay, up to the year\'s limit', 'The same percent of pay for every eligible employee', 'Set up and fund by the tax filing deadline, with extensions', 'Form 5305-SEP; no yearly filing'],
    ['simple', 'SIMPLE IRA', fmt$(sl.deferral + sl.catchUp + simpleMatch), 'Deferral and catch-up, plus a match of 3% of your pay, up to what you defer', `3% match, or 2% of pay for everyone (pay counted up to ${fmt$(y.comp)} on the 2% option)`, 'Set up by October 1 for the year', 'Form 5304-SIMPLE or 5305-SIMPLE; no yearly filing'],
    ['hsa', 'Health savings account', fmt$(c.married ? y.hsa.fam : y.hsa.self), `${c.married ? 'Family' : 'Self-only'} coverage; the limit follows the health plan's coverage. The ${fmt$(y.hsa.catch)} catch-up at 55 and over is extra and isn't in the floors`, 'None required; employer contributions go to everyone alike', 'Fund by the tax filing deadline', 'Form 8889 with your return'],
  ];
  return `<table class="ow-t"><caption>The plans side by side, ${st.year} limits</caption><thead><tr><th>Plan</th><th>Most an owner can put in</th><th>Cost for employees</th><th>Setup deadline</th><th>Paperwork</th></tr></thead><tbody>${
    t.map(r => `<tr class="${st.plans[r[0]] ? 'on' : ''}"><th scope="row">${r[1]}</th><td><b>${r[2]}</b><small>${r[3]}</small></td><td>${r[4]}</td><td>${r[5]}</td><td>${r[6]}</td></tr>`).join('')}</tbody></table>
    <p class="ow-src">Limits: ${esc(y.source)} · checked ${esc(y.lastVerified)}. Pay above ${fmt$(y.comp)} doesn't raise the limits.</p>`;
}
function legend(o) {
  const have = new Set(o.floors.map(f => f.kind));
  const L = [['s', 'Pay', have.has('salary')], ['p', 'Plans and savings', have.has('plan')], ['t', 'Payroll and federal tax', have.has('payroll') || o.floors.some(f => f.id === 'corpTaxFed')],
    ['i', 'Illinois tax', o.floors.some(f => f.id === 'ilRepl' || f.id === 'corpTaxIl')], ['f', 'Plan fees', have.has('fees')], ['k', 'Passes through to you', have.has('passthrough')], ['d', 'Paid to you as a dividend', have.has('dividend')]];
  return `<div class="ow-lg">${L.filter(x => x[2]).map(([k, t]) => `<span><i class="sw ${k}"></i>${t}</span>`).join('')}</div>`;
}
// A sole proprietor has no pay, so nothing sits "on top of pay": say what is set aside from profit instead.
function soleCost(o) {
  const a = o.setAside, parts = [`<b>${fmt$(a.plans)}</b> goes into plans`];
  if (a.staff > 0) parts.push(`<b>${fmt$(a.staff)}</b> to plan cost for employees`);
  if (a.fees > 0) parts.push(`<b>${fmt$(a.fees)}</b> to plan fees`);
  if (a.payroll > 0) parts.push(`<b>${fmt$(a.payroll)}</b> to payroll tax on your spouse's pay`);
  const list = parts.length < 2 ? parts[0] : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
  const all = o.intoPlans - a.plans > 1 ? ` With your spouse's own deferrals from pay, <b>${fmt$(o.intoPlans)}</b> goes into plans in all.` : '';
  return `A sole proprietor has no salary. Of this year's profit, ${list}. Self-employment tax on the profit is <b>${fmt$(a.seTax)}</b>.${all}`;
}
function plansSub(c) {
  const { o, st } = c, bal = o.planBalanceAtSale, yrs = Math.max(0, st.saleAge - st.age);
  const onFloors = o.floors.filter(f => f.kind === 'plan' && f.id !== 'staffPlan').reduce((t, f) => t + f.amount, 0), gap = o.intoPlans - onFloors;
  const gapTxt = gap > 1 ? `, including <b>${fmt$(gap)}</b> of 401(k) or SIMPLE deferrals taken from pay` : '';
  return {
    head: ['Which plan fits', 'Where this year\'s profit goes.', 'Each plan turns part of the year\'s profit into savings for the household. The floors show where this year\'s profit goes, from pay at the bottom to what passes through at the top.'],
    pic: null, floors: o.floors, legend: legend(o),
    txt: note(c.e === 'sole' ? soleCost(o) : `${ENT[c.e]} sponsoring these plans puts <b>${fmt$(o.intoPlans)}</b> into them this year${gapTxt}, and costs <b>${fmt$(o.employerCost)}</b> in contributions, fees and payroll tax on top of pay.`) +
      notesFor(o, /Plans reduced|Pay reduced|Costs are larger|cash balance plan limits|cash balance amount|SIMPLE IRA can|SEP is left|Catch-up/),
    wide: planTable(c),
    figs: figs([['Into plans this year', fmt$(o.intoPlans), 'g', `${fmt$(st.profit)} of profit`], ['Tax put off this year', fmt$(o.taxPutOff), st.state === 'none' ? 'c' : 'n', st.state === 'none' ? 'Federal' : 'Federal and Illinois'],
      ['Plans at the sale', yrs ? K(bal) : 'This year', 'g', yrs ? `If each year's amount grows ${pct(st.growth, 1)} annualized, ${yrs} years` : 'Sale this year']])
  };
}

/* ---------- 2. Salary or distributions ---------- */
function curves(c) {
  const { st, y, e } = c, max = Math.max(st.profit, 1), N = 24, pts = [];
  for (let i = 0; i <= N; i++) {
    const s = max * i / N, r = ownYear({ ...st, salary: s }, y);
    pts.push({ s, tax: r.payrollCost + (e === 'llp' ? r.se.tax : 0), plan: r.intoPlans, qbi: r.qbi });
  }
  const top = Math.max(1, ...pts.flatMap(p => [p.tax, p.plan, p.qbi])) * 1.08;
  const W = 720, H = 520, L = 70, R = 14, T = 14, B = 52, pw = W - L - R, ph = H - T - B;
  const X = s => L + s / max * pw, Yy = v => T + ph - v / top * ph;
  const line = k => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.s).toFixed(1)} ${Yy(p[k]).toFixed(1)}`).join('');
  const cur = Math.min(Math.max(st.salary, 0), max), me = ownYear(st, y);
  const mine = { tax: me.payrollCost + (e === 'llp' ? me.se.tax : 0), plan: me.intoPlans, qbi: me.qbi };
  const grid = [0, .25, .5, .75, 1].map(g => `<line x1="${L}" x2="${W - R}" y1="${Yy(top / 1.08 * g).toFixed(1)}" y2="${Yy(top / 1.08 * g).toFixed(1)}" class="gl"/><text x="${L - 8}" y="${(Yy(top / 1.08 * g) + 4).toFixed(1)}" text-anchor="end">${K(top / 1.08 * g)}</text>`).join('');
  const xs = [0, .25, .5, .75, 1].map(g => `<text x="${X(max * g).toFixed(1)}" y="${H - 28}" text-anchor="${g === 0 ? 'start' : g === 1 ? 'end' : 'middle'}">${K(max * g)}</text>`).join('');
  const dots = ['tax', 'plan', 'qbi'].map(k => `<circle cx="${X(cur).toFixed(1)}" cy="${Yy(mine[k]).toFixed(1)}" r="5" class="d-${k}"/>`).join('');
  const svg = `<svg class="ow-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="How payroll tax, plan room and the QBI deduction change with the owner's salary">
    ${grid}${xs}<text x="${L + pw / 2}" y="${H - 6}" text-anchor="middle" class="ax">${e === 'llp' ? 'Guaranteed payment to you' : 'Salary paid to you'}</text>
    <path d="${line('qbi')}" class="c-qbi"/><path d="${line('tax')}" class="c-tax"/><path d="${line('plan')}" class="c-plan"/>
    <line x1="${X(cur).toFixed(1)}" x2="${X(cur).toFixed(1)}" y1="${T}" y2="${T + ph}" class="cur"/>${dots}</svg>`;
  const key = `<div class="ow-lg col"><span><i class="ln plan"></i>Into plans <b>${fmt$(mine.plan)}</b></span>
    <span><i class="ln tax"></i>${e === 'llp' ? 'Self-employment and payroll tax' : 'Payroll tax, company\'s half'} <b>${fmt$(mine.tax)}</b></span>
    <span><i class="ln qbi"></i>QBI deduction <b>${fmt$(mine.qbi)}</b></span></div>`;
  return { svg, key, mine };
}
function paySub(c) {
  const { o, st, y, e, f } = c;
  if (e === 'sole') {
    const b = o.se.base, ss = Math.min(b, y.ss.wageBase) * .124, mc = b * .029;
    return {
      head: ['Self-employment tax', 'What it takes from a sole proprietor\'s profit.', 'A sole proprietor has no salary. All the profit is self-employment income, and the tax on it replaces payroll tax.'],
      pic: rows([{ l: 'Self-employment tax', v: o.se.tax, c: 't' }, { l: 'Into plans', v: o.intoPlans, c: 'p' }, { l: 'Left to you', v: o.passThrough, c: 'k' }], Math.max(o.se.tax, o.intoPlans, o.passThrough, 1)),
      txt: kv([['Taxed at 92.35% of profit', fmt$(b)], [`Social Security, 12.4% up to ${fmt$(y.ss.wageBase)}`, fmt$(ss)], ['Medicare, 2.9%', fmt$(mc)], ['Half is deductible', fmt$(o.se.half)],
        ...(o.se.addl > 0 ? [['Additional Medicare, 0.9%', fmt$(o.se.addl)]] : [])]) +
        note('Plan contributions lower income tax. They don\'t lower self-employment tax, which is figured before them. Profit sharing works out to 20% of net self-employment earnings.'),
      figs: figs([['Self-employment tax', fmt$(o.se.tax), 'c', 'Federal'], ['Into plans', fmt$(o.intoPlans), 'g', 'This year']])
    };
  }
  if (e === 'c') {
    const wages = fl(o, 'salary') + fl(o, 'spouseSalary'), ord = pos(wages - y[c.ff].std), div = fl(o, 'dividend');
    const divFed = pos(fedTax(ord, div, y, f) - fedTax(ord, 0, y, f)) + niit(div, wages + div, y, f, true);
    const divIl = st.state === 'none' ? 0 : div * y.biz.il.ind, coTax = o.corp.fed + o.corp.il, left = pos(div - divFed - divIl);
    const base = Math.max(o.corp.taxable, 1), total = coTax + divFed + divIl;
    return {
      head: ['Salary or dividends', 'Two ways to be paid, taxed differently.', 'In a C corporation the company pays tax on what it keeps, and a dividend is taxed again when it reaches you. Salary is taxed once, at your rate, but carries payroll tax.'],
      pic: `<div class="ow-lab">What the company keeps, ${fmt$(o.corp.taxable)}</div>` +
        rows([{ l: 'Federal, company', v: o.corp.fed, c: 't' }, { l: 'Illinois, company', v: o.corp.il, c: 'i' }, { l: 'Dividend to you', v: div, c: 'g' }], base) +
        `<div class="ow-lab">Then the dividend, ${fmt$(div)}</div>` +
        rows([{ l: 'Federal, about', v: divFed, c: 't' }, { l: 'Illinois', v: divIl, c: 'i' }, { l: 'Left to you', v: left, c: 'g' }], base),
      txt: note(`Together about <b>${base > 1 ? pct(total / base, 0) : '0%'}</b> of what the company keeps goes to tax before it reaches you. Plans for the owner come out of salary, so more salary means more plan room.`) +
        notesFor(o, /Reasonable pay/),
      figs: figs([['Company tax', fmt$(coTax), st.state === 'none' ? 'c' : 'n', `Federal ${pct(y.biz.fedCorp, 0)}${st.state === 'none' ? '' : ` and Illinois ${pct(y.biz.il.corp + y.biz.il.corpRepl, 1)}`}`], ['Dividend to you', fmt$(div), 'g', 'Before tax on the dividend']])
    };
  }
  const ch = curves(c), ps = e === 's';
  return {
    head: [ps ? 'Salary or distributions' : 'Guaranteed payment or share', ps ? 'Move the salary and watch all three change.' : 'What a fixed payment does to the rest.', ps
      ? 'Salary carries payroll tax and builds plan room. What\'s left passes through and may earn the QBI deduction. Move the salary to see all three change.'
      : 'A guaranteed payment is paid whatever the profit, and counts as earned income for plans. Move it to see the trade.'],
    pic: ch.svg, key: ch.key,
    txt: note(ps
      ? '<b>Reasonable pay.</b> An owner who works in an S corporation is expected to take a reasonable salary for that work before distributions. What counts as reasonable depends on the role, the hours, what others are paid for similar work and the company\'s size. This page gives no target; your CPA and advisor team help set it.'
      : 'How self-employment tax applies to a member\'s share depends on the work done; your CPA decides. For an owner\'s own earnings, profit sharing works out to 20% of net self-employment earnings, and a cash balance plan is tied to pay.') +
      note(ps ? 'Profit sharing is 25% of W-2 pay; the cash balance plan is tied to pay too.' : '') +
      notesFor(o, /Pay reduced|cash balance plan limits|LLC member|investment income/),
    figs: figs([['Payroll tax', fmt$(ch.mine.tax), 'c', ps ? 'Company\'s half' : 'Self-employment and payroll'], ['Into plans', fmt$(ch.mine.plan), 'g', `At pay of ${fmt$(st.salary)}`], ['QBI deduction', fmt$(ch.mine.qbi), 'g', 'Lowers taxable income']])
  };
}

/* ---------- 3. QBI ---------- */
function qbiSub(c) {
  const { st, y, o, e, q, f } = c;
  const head = ['The QBI deduction', 'Up to <b>20%</b> of business income comes off taxable income.', 'The deduction is on qualified business income. Above a threshold it is limited by wages and, for service businesses, phased out.'];
  if (e === 'c') {
    return { head, pic: `<div class="ow-na"><b>Not available</b>The QBI deduction isn't available for a C corporation. The company pays its own tax, and the deduction is for income that passes through to its owners.</div>`,
      txt: note('Dividends from a C corporation are taxed at their own rates, shown in the salary section.'), figs: figs([['QBI deduction', '$0', 'g', 'C corporation']]) };
  }
  const th = q[f], end = th.start + th.width;
  const without = ownYear({ ...st, plans: OFF }, y), inc = o.taxableBeforeQbi, inc0 = without.taxableBeforeQbi;
  const max = Math.max(end * 1.3, inc * 1.06, inc0 * 1.06, 1), P = v => Math.max(0, Math.min(100, v / max * 100));
  const lab = (v, row, t) => `<span class="mk r${row}" style="left:${Math.min(86, Math.max(14, P(v))).toFixed(2)}%">${t}</span>`;
  const pic = `<div class="ow-axis"><div class="mks">${lab(inc0, 2, `Without plans<b>${K(inc0)}</b>`)}${lab(inc, 1, `With plans<b>${K(inc)}</b>`)}</div>
    <div class="trk" aria-hidden="true"><i class="z0" style="width:${P(th.start)}%"></i><i class="z1" style="width:${P(end) - P(th.start)}%"></i><i class="z2"></i>
    <b class="pin" style="left:${P(inc).toFixed(2)}%"></b><b class="pin o" style="left:${P(inc0).toFixed(2)}%"></b></div>
    <div class="ticks${P(end) - P(th.start) < 24 ? ' stag' : ''}"><span style="left:${P(th.start).toFixed(2)}%">Threshold<b>${fmt$(th.start)}</b></span><span style="left:${P(end).toFixed(2)}%">Phase-in ends<b>${fmt$(end)}</b></span></div></div>
    <p class="ow-cap">Taxable income before the deduction, ${f === 'mfj' ? 'married filing jointly' : 'single'}, ${st.year}. The shaded band is the phase-in range.</p>`;
  const full = o.qbiIncome * .2;
  const why = o.qbi < full - 1 ? (inc > th.start ? 'Reduced by the wage limit or the phase-in at this income.' : 'Limited to 20% of taxable income.') : 'The full 20%.';
  const txt = kv([['Qualified business income', fmt$(o.qbiIncome)], ['20% of it', fmt$(full)], ['Your deduction', fmt$(o.qbi)], ['Wage limit: 50% of W-2 wages', fmt$(o.qbiW2 * .5)]]) +
    note(`${why} Inside the phase-in range the wage limit applies partly; above it, fully. The limit is the larger of 50% of W-2 wages, or 25% of wages plus 2.5% of the property's cost basis. A minimum deduction of ${fmt$(q.minDed)} applies if you work in the business and qualified income is at least ${fmt$(q.minQbi)}.`) +
    note(inc0 > th.start && inc <= th.start ? `Plan contributions bring taxable income from ${fmt$(inc0)} down under the threshold.` : inc0 > inc + 1 ? `Plan contributions lower taxable income by ${fmt$(inc0 - inc)}, which can bring it closer to or under the threshold.` : '') +
    (st.sstb ? note('A service business loses the deduction as income moves through the phase-in band, and has none above it.') : '') + notesFor(o, /investment income/);
  return { head, pic, txt, ctl: 'qbi', figs: figs([['QBI deduction', fmt$(o.qbi), 'g', 'Lowers taxable income'], ['Taxable income before it', fmt$(inc), '', `Threshold ${fmt$(th.start)}`]]) };
}

/* ---------- 4. Illinois entity tax ---------- */
function ilSub(c) {
  const { st, y, o, e, f } = c;
  const head = ['Illinois entity tax', 'A way to turn state tax into a business expense.', 'An S corporation or partnership can elect to pay Illinois income tax itself. The tax becomes a business expense, which sidesteps the federal cap on state and local tax deductions.'];
  if (e === 'sole') return { head, pic: `<div class="ow-na"><b>Not available</b>A sole proprietor files on their own return. There is no entity to pay the tax, so the election has no use.</div>`, txt: '', figs: figs([['Federal saving', '$0', 'g', 'Sole proprietor']]) };
  if (e === 'c') return { head, pic: `<div class="ow-na"><b>Not available</b>A C corporation already pays its own Illinois tax, ${pct(y.biz.il.corp, 0)} plus ${pct(y.biz.il.corpRepl, 1)} replacement tax. The pass-through election doesn't apply.</div>`, txt: '', figs: figs([['Company Illinois tax', fmt$(o.corp.il), 'i', 'Already deducted federally']]) };
  if (st.state === 'none') return { head, pic: `<div class="ow-na"><b>Off in this example</b>The state is set to none, so there is no Illinois tax to move to the entity.</div>`, txt: '', figs: figs([['Federal saving', '$0', 'g', 'No Illinois tax']]) };
  const income = o.passThrough + fl(o, 'ilRepl'), tax = income * y.biz.il.ind;
  // With the election the entity's tax is a business deduction: run the same model on profit less that tax (QBI follows).
  const withEl = ownYear({ ...st, profit: Math.max(0, st.profit - tax) }, y), save = pos(o.taxNow.fed - withEl.taxNow.fed);
  const t = pos(o.taxableBeforeQbi - o.qbi), rate = (ordTax(t + 1000, y, f) - ordTax(t, y, f)) / 1000;
  return {
    head,
    pic: rows([{ l: 'Illinois tax the entity pays', v: tax, c: 'i' }, { l: 'Federal tax lowered by deducting it', v: save, c: 'p' }], Math.max(tax, 1)),
    txt: kv([['Income that passes through', fmt$(income)], [`Entity tax at ${pct(y.biz.il.ind)}`, fmt$(tax)], ['Your federal bracket', pct(rate, 0)], ['Federal tax saved, about', fmt$(save)]]) +
      note('The saving is the federal tax without the election minus with it, with the QBI deduction worked again (the entity tax lowers it). It assumes your state and local tax deduction is already used by property tax.') +
      note(`Without the election, state tax paid personally is deductible only up to the cap of ${fmt$(y.biz.salt.cap)} in ${st.year}, which shrinks for higher incomes to as little as $10,000. The owner takes a credit on the Illinois return for what the entity paid, so Illinois tax overall stays the same.`) +
      note(`P.A. 104-0453 removed the end date, so the election is available each year while the federal cap on state and local tax deductions applies. P.A. 104-0468 added a second base option for partnerships, for tax years ending on or after December 31, 2026. The entity still owes the ${pct(y.biz.il.repl, 1)} replacement tax. Your CPA models the election each year.`),
    figs: figs([['Paid by the entity', fmt$(tax), 'i', `${pct(y.biz.il.ind)} of ${K(income)}`], ['Federal tax saved', fmt$(save), 'g', 'About, with QBI worked again']])
  };
}

/* ---------- 5. HSA and family on payroll ---------- */
function hsaSub(c) {
  const { st, y, o, e, married } = c;
  const base = married ? y.hsa.fam : y.hsa.self, cu = st.age >= 55 ? y.hsa.catch : 0;
  const sp = fl(o, 'spouseSalary'), spTax = payroll(sp, y).employer;
  const list = [{ l: `Health savings, ${married ? 'family' : 'self-only'} coverage`, v: base, c: 'p' }, ...(cu ? [{ l: 'Catch-up at 55 and over (not in the floors)', v: cu, c: 'p' }] : [])];
  const spDef = st.plans.k401 && !st.plans.simple && sp > 0 ? (() => { const l = planLimits(st.spouseAge, sp, y); return l.deferral + l.catchUp; })() : 0;
  const fam = married && st.payroll !== 'solo' && sp > 0 ? rows([{ l: 'Spouse\'s salary', v: sp, c: 's' }, { l: 'Company\'s payroll tax on it', v: spTax, c: 't' },
    ...(spDef > 0 ? [{ l: 'Spouse\'s own 401(k) deferral', v: spDef, c: 'p' }] : [])], sp) : note(married ? 'Set "who is on payroll" to you and your spouse to see a spouse on payroll.' : 'A spouse on payroll applies when you\'re married.');
  return {
    head: ['HSA and family on payroll', 'Tax-free money for health costs, and pay for real work.', 'A health savings account is the one plan with tax-free money going in, growing and coming out for health costs. A family member can be on payroll when the work is real.'],
    pic: `<div class="ow-lab">Health savings account, ${st.year}</div>${rows(list, base + cu)}<div class="ow-lab">Spouse on payroll</div>${fam}`,
    txt: (e === 's' ? note('In an S corporation, health savings contributions for an owner with more than 2% of the shares are reported as wages (without Social Security and Medicare tax) and deducted on the personal return. A spouse is treated as an owner of the same shares (§318), so the same rule reaches a spouse on payroll. Your CPA handles the reporting.') : note('The health savings account requires a qualifying high-deductible health plan; the limit is for the calendar year.')) +
      flag('A spouse must have real duties, and children must do real work, be paid a fair amount for it and be documented like any employee. Pay that isn\'t for work is not deductible. Your advisor team and CPA check this first.') +
      note(`A parent-owned sole proprietorship or partnership pays no Social Security and Medicare tax on a child under 18; an S or C corporation does. A child's wages are tax-free federally up to about the standard deduction, ${fmt$(y.S.std)} in ${st.year}.`),
    ctl: 'hsa', figs: figs([['Health savings', fmt$(base), 'g', cu ? `${st.year} limit, plus ${fmt$(cu)} catch-up` : `${st.year} limit`], ['Spouse\'s pay', sp ? fmt$(sp) : '$0', '', sp ? `Company payroll tax ${fmt$(spTax)}` : 'Not on payroll']])
  };
}

/* ---------- 6. Traps ---------- */
function trapsSub(c) {
  const { st, o, e } = c, bal = o.planBalanceAtSale, share = st.profit > 0 ? fl(o, 'salary') / st.profit : 0;
  const years = Math.max(0, st.saleAge - st.age);
  let yr5500 = 0;
  for (let n = 1; n <= years; n++) if (grownBalance(o.intoPlans, n, st.growth ?? 0) > 250000) { yr5500 = n; break; }
  const f5500 = st.payroll === 'staff' ? 'In your numbers: with employees the plan files Form 5500 instead.' : yr5500 ? `In your numbers: plan assets pass $250,000 in year ${yr5500}.` : '';
  const T = [
    ['Late plan setup', '401(k) deferrals count only with the plan in place by December 31; a sole proprietor\'s first plan year can wait until the return due date, without extensions. Safe harbor notices have their own timing. Profit sharing and cash balance plans can be adopted by the filing deadline, with extensions. What runs late is the deferral piece, not the plan.', ''],
    ['Controlled groups', 'Businesses with common ownership can be treated as one employer for plan rules. The staff of the second business may then have to be covered by the first plan.', ''],
    ['Form 5500-EZ over $250,000', 'A plan that covers only the owners and spouses files Form 5500-EZ once its assets pass $250,000. Missing it brings penalties.', f5500],
    ['Pro-rata rule for a backdoor Roth', 'A backdoor Roth conversion is taxed in proportion to all pre-tax IRA money, SEP and SIMPLE balances included. A pre-tax balance makes part of the conversion taxable.', st.plans.sep || st.plans.simple ? 'In your numbers: a SEP or SIMPLE is switched on.' : ''],
    ['SIMPLE IRA two-year rule', 'Money in a SIMPLE IRA can\'t move to another plan or IRA tax-free in the first two years, and an early withdrawal in that window carries a 25% penalty instead of 10%.', st.plans.simple ? 'In your numbers: a SIMPLE IRA is switched on.' : ''],
    ...(e === 's' || e === 'c' ? [['Reasonable pay set too low', e === 'c' ? 'For a C corporation, pay that looks too high can be challenged as a disguised dividend, as well as pay that looks too low.' : 'An owner who works in an S corporation is expected to take a reasonable salary before distributions. Too low invites an adjustment to payroll tax.', e === 's' && st.profit > 0 ? `In your numbers: pay is ${pct(share, 0)} of profit. No target is implied; your CPA sets it.` : '']] : [])
  ];
  return {
    head: ['Where plans trip up', `${T.length === 6 ? 'Six' : 'Five'} places a good plan goes wrong.`, 'Most come down to timing or paperwork.'],
    pic: null, wide: `<div class="ow-cards">${T.map((t, i) => `<article><span>${i + 1}</span><h3>${t[0]}</h3><p>${t[1]}</p>${t[2] ? `<p class="you">${t[2]}</p>` : ''}</article>`).join('')}</div>`,
    txt: '', figs: figs([['Plans at the sale', fmt$(bal), 'g', `Form 5500-EZ line is $250,000`], ['Pay as a share of profit', e === 'sole' ? 'None' : pct(share, 0), '', 'Salary over profit'] ])
  };
}

const BUILD = { plans: plansSub, pay: paySub, qbi: qbiSub, ilentity: ilSub, hsa: hsaSub, traps: trapsSub };

/* ---------- controls (kept between renders so typing and dragging keep focus) ---------- */
const paySeg = () => `<div class="ow-lab">Who is on payroll</div><div class="seg3" role="group" aria-label="Who is on payroll">${PAYS.map(([k, t]) => `<button type="button" data-own-pay="${k}">${t}</button>`).join('')}</div>`;
const sw = list => `<div class="ow-sw" role="group">${list.map(([k, t]) => `<button type="button" data-plan="${k}">${t}</button>`).join('')}</div>`;
function ctlHtml(sub, c) {
  const staff = c.st.payroll === 'staff' ? `<div class="ow-staff"><label>Employees<input data-staff="staffCount" inputmode="numeric" autocomplete="off" aria-label="Number of employees"></label><label>Average pay<input data-staff="staffPay" inputmode="numeric" autocomplete="off" aria-label="Average employee pay"></label></div>` : '';
  if (sub === 'plans') return paySeg() + staff + `<div class="ow-lab">Plans</div>` + sw(PLAN_SW);
  if (sub === 'pay' && (c.e === 's' || c.e === 'llp' || c.e === 'c')) return `<div class="ow-lab">${c.e === 'llp' ? 'Guaranteed payment to you' : 'Salary paid to you'} <b id="ow-salv"></b></div><input type="range" id="ow-sal" min="0" step="5000" aria-label="Owner salary">`;
  if (sub === 'qbi' && c.e !== 'c') return `<div class="ow-sw" role="group"><button type="button" data-flag="works">I work in the business</button><button type="button" data-flag="sstb">Service business</button></div>`;
  if (sub === 'hsa') return paySeg() + staff + sw([['hsa', 'Health savings']]);
  return '';
}
function syncCtl(ctl, c) {
  const st = c.st;
  ctl.querySelectorAll('[data-plan]').forEach(b => { const on = !!st.plans[b.dataset.plan]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  ctl.querySelectorAll('[data-own-pay]').forEach(b => { const on = b.dataset.ownPay === st.payroll; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  ctl.querySelectorAll('[data-flag]').forEach(b => { const on = !!st[b.dataset.flag]; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  ctl.querySelectorAll('[data-staff]').forEach(i => { if (document.activeElement !== i) i.value = i.dataset.staff === 'staffPay' ? fmtFull(st.staffPay) : st.staffCount; });
  const r = ctl.querySelector('#ow-sal');
  if (r) { r.max = Math.max(st.profit, 5000); if (document.activeElement !== r) r.value = Math.min(st.salary, r.max); ctl.querySelector('#ow-salv').textContent = fmtFull(st.salary); }
}

/* ---------- the view ---------- */
function frame(root) {
  root.innerHTML = `<div class="ow">
  <nav class="ow-nav" aria-label="While you own it sections">${SUBS.map(([k, t]) => `<button type="button" data-sub="${k}">${t}</button>`).join('')}</nav>
  <div class="ow-main"><div class="ow-pic"><div class="ow-fl" hidden><div class="bld" id="ow-bld" role="img" aria-label="One year of profit split into pay, plans, taxes and what passes through"></div></div><div class="ow-alt"></div><div class="ow-key"></div></div>
  <div class="ow-col"><div class="ow-head"></div><div class="ow-ctl"></div><div class="ow-txt"></div></div></div>
  <div class="ow-wide"></div></div>`;
  root.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.sub) return setState({ ownSub: t.dataset.sub });
    if (t.dataset.plan) return setState({ plans: { ...state.plans, [t.dataset.plan]: !state.plans[t.dataset.plan] } });
    if (t.dataset.ownPay) return setState({ payroll: t.dataset.ownPay });
    if (t.dataset.flag) return setState({ [t.dataset.flag]: !state[t.dataset.flag] });
  });
  root.addEventListener('input', e => { if (e.target.id === 'ow-sal') setState({ salary: +e.target.value }); });
  root.addEventListener('change', e => {
    const i = e.target.closest('[data-staff]'); if (!i) return;
    const n = parseMoney(i.value); if (isFinite(n)) setState({ [i.dataset.staff]: Math.min(n, 1e7) });
  });
}

export function renderOwn(root, sub = state.ownSub || 'plans') {
  if (!BUILD[sub]) sub = 'plans';
  if (!root.dataset.built) { frame(root); root.dataset.built = '1'; }
  const c = ctxOf(state), r = BUILD[sub](c);
  const $ = s => root.querySelector(s);
  root.querySelectorAll('[data-sub]').forEach(b => { const on = b.dataset.sub === sub; b.classList.toggle('on', on); b.setAttribute('aria-current', on); });
  $('.ow-head').innerHTML = `<p class="kick">${r.head[0]}</p><h2>${r.head[1]}</h2><p class="ow-lead">${r.head[2]}</p>`;
  const key = sub + '|' + ctlHtml(sub, c);
  const ctl = $('.ow-ctl');
  if (ctl.dataset.key !== key) { ctl.innerHTML = ctlHtml(sub, c); ctl.dataset.key = key; }
  syncCtl(ctl, c);
  const fl2 = $('.ow-fl');
  fl2.hidden = !r.floors;
  if (r.floors) syncFloors($('#ow-bld'), r.floors);
  $('.ow-alt').innerHTML = (r.pic || '') + (r.legend || '');
  $('.ow-key').innerHTML = r.key || '';
  root.querySelector('.ow-main').classList.toggle('solo', !r.floors && !r.pic);
  $('.ow-txt').innerHTML = r.txt || '';
  $('.ow-wide').innerHTML = r.wide || '';
  setPanelFigures(r.figs || '');
}

registerView('own', (root, st) => renderOwn(root, st.ownSub));
