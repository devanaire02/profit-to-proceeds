// Opening (mock-up B): two doors. Left, while you own it: one year's profit stacked into floors.
// Right, when it changes hands: one sale price walked down to what reaches you.
import { state, setState, go, registerView } from './app.js';
import { Y } from './figures.js';
import { ownYear } from './own.js';
import { saleRows } from './sale.js';
import { fmt$, fmtFull, esc } from './format.js';

const PAY = [['solo', 'On your own'], ['spouse', 'You and your spouse'], ['staff', 'With employees']];
const SALE = [['stock', 'Stock sale'], ['asset', 'Asset sale'], ['note', 'Seller note'], ['esop', 'ESOP'], ['family', 'Family']];
const INSIDE_OWN = 'Which plan fits · Cash balance · S corporation salary · QBI deduction · Illinois entity tax · Family on payroll · Traps';
const INSIDE_HANDS = 'Who buys · Stock or assets · F reorganization · Notes and earn-outs · ESOP and §1042 · Family · Before you sign · Buy-sell';
const MINUS = '−';
const SHORT = { ownerPs: 'profit sharing', spousePs: 'profit sharing', hsa: 'health savings', sep: 'SEP', simpleMatch: 'SIMPLE match',
  staffPlan: 'staff plan cost', ownerDeferral: '401(k)', payroll: 'payroll tax', seTax: 'self-employment tax', fees: 'plan fees', ilRepl: 'Illinois replacement tax' };
const PAYK = new Set(['payroll']);   // same meaning, so these may share a band; Illinois tax and fees never merge across colours
const TINY = .06;   // a floor under this share of the profit is gathered with its neighbours so labels never collide

const $ = (r, s) => r.querySelector(s);
const sum = a => a.reduce((s, x) => s + x, 0);
const join = names => names.length < 2 ? names[0] : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- left door: floors ---------- */
export function displayFloors(floors) {
  const total = sum(floors.map(f => f.amount)) || 1, out = [];
  let grp = null;
  const flush = () => {
    if (!grp) return;
    const it = grp.items;
    if (it.length === 1) out.push({ ...it[0] });
    else {
      const names = [...new Set(it.map(f => SHORT[f.id] || f.label.toLowerCase()))];
      out.push({ id: 'g:' + it.map(f => f.id).join(','), kind: grp.g === 'plan' ? 'plan' : 'payroll', amount: sum(it.map(f => f.amount)),
        label: names.length > 2 ? (grp.g === 'plan' ? 'Smaller plans' : 'Smaller pay items') : cap1(join(names)), title: it.map(f => `${f.label} ${fmtFull(f.amount)}`).join(' · ') });
    }
    grp = null;
  };
  for (let f of floors) {
    if (f.id === 'ilRepl' || f.id === 'corpTaxIl') f = { ...f, kind: 'st' };   // Illinois tax: state colour
    const g = f.kind === 'plan' ? 'plan' : PAYK.has(f.kind) ? 'pay' : null;
    if (g && f.amount / total < TINY) { if (grp && grp.g === g) grp.items.push(f); else { flush(); grp = { g, items: [f] }; } }
    else { flush(); out.push({ ...f }); }
  }
  flush();
  return out;
}
export const FCLS = { salary: 's', plan: 'p', payroll: 't', corpTax: 't', st: 'i', fees: 'f', passthrough: 'k', dividend: 'd', retained: 'k' };

export function syncFloors(bld, floors) {
  const items = displayFloors(floors), total = sum(items.map(f => f.amount)) || 1;
  const keep = new Set(items.map(f => f.id));
  [...bld.children].forEach(el => { if (!keep.has(el.dataset.k)) el.remove(); });
  items.forEach((f, i) => {
    let el = bld.querySelector(`:scope > [data-k="${CSS.escape(f.id)}"]`);
    if (!el) {
      el = document.createElement('div'); el.dataset.k = f.id;
      el.innerHTML = '<i class="bd"></i><span class="lbl"></span><span class="amt"></span>';
      if (bld.dataset.live) el.classList.add('new');
      el.addEventListener('animationend', () => el.classList.remove('new'));
    }
    // column-reverse: first floor sits at the bottom
    if (bld.children[i] !== el) bld.insertBefore(el, bld.children[i] || null);
    el.className = 'floor ' + (FCLS[f.kind] || 's') + (el.classList.contains('new') ? ' new' : '');
    el.style.flexGrow = (f.amount / total * 100).toFixed(3);
    el.title = f.title || f.label;
    $(el, '.lbl').textContent = f.label;
    $(el, '.amt').textContent = fmtFull(f.amount);
  });
  bld.dataset.live = '1';
}

function renderLeft(root, o) {
  const profit = state.profit;
  $(root, '#o-profit').textContent = fmt$(profit);
  $(root, '#o-plans').textContent = fmt$(o.intoPlans);
  const tax = state.state === 'none' ? 'federal tax' : 'federal and Illinois tax';
  const put = Math.round(o.taxPutOff / 1000) * 1000;
  const warn = o.notes.filter(n => /^(Plans|Pay) reduced|^Costs are larger/.test(n));
  $(root, '#o-note').textContent = (o.taxPutOff >= 500 ? `About ${fmt$(put)} of ${tax} put off this year.` : 'No tax put off this year.') + (warn.length ? ' ' + warn.join(' ') : '');
  $(root, '#o-empty').hidden = profit > 0;
  syncFloors($(root, '#bld'), o.floors);
  for (const b of root.querySelectorAll('[data-pay]')) {
    const on = b.dataset.pay === state.payroll;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
  }
}

/* ---------- right door: waterfall ---------- */
function effectiveSale(rows) {
  const ok = id => { const r = rows.find(x => x.id === id); return r && r.available; };
  return ok(state.sale || 'stock') ? (state.sale || 'stock') : ['stock', 'asset', 'note', 'family'].find(ok) || 'asset';
}
function saleNote(rows, row) {
  const find = id => rows.find(r => r.id === id);
  const cmp = (other, what) => {
    if (!other || !other.available) return '';
    const d = other.reach - row.reach;
    return Math.abs(d) < 500 ? '' : ` ${what} leaves about ${fmt$(Math.abs(d), { short: true })} ${d < 0 ? 'less' : 'more'}.`;
  };
  if (row.id === 'stock') return `${row.sub}${cmp(find('asset'), 'An asset sale')}`;
  const against = find('stock') && find('stock').available ? find('stock') : find('asset');
  const d = against ? row.reach - against.reach : 0;
  const tail = against && Math.abs(d) >= 500 ? ` Compared with ${against.id === 'stock' ? 'an all-cash stock sale' : 'an asset sale'}, about ${fmt$(Math.abs(d), { short: true })} ${d < 0 ? 'less' : 'more'} reaches you.` : '';
  return row.sub + tail;
}
function columns(row, sel, price) {
  const gain = Math.max(0, state.price - state.basis);
  const pct = (x, d = 1) => gain > 0 ? `${+(x / gain * 100).toFixed(d)}% of gain`.replace(/^(\d+)%/, '$1.0%') : '';
  const later = row.later.fed + row.later.il;
  const counted = Math.abs(row.reach - (price - row.trust - row.fedNow - row.ilNow - row.entityNow - later)) < 1;
  const yrs = sel === 'note' ? state.noteYears : sel === 'family' ? state.familyYears : 0;
  const c = [];
  let top = price;
  c.push({ k: 'price', top: price, h: price, cls: 'price', v: fmt$(price, { short: true }), vc: 'on', l: 'Price', s: '' });
  const drop = (k, x, cls, l, s, vc) => { c.push({ k, top, h: x, cls, v: x > 0 ? MINUS + fmt$(x, { short: true }) : '$0', vc, l, s }); top -= x; };
  drop('fed', row.fedNow, 'fed', 'Federal', pct(row.fedNow), 'irs');
  drop('il', row.ilNow, 'il', 'Illinois', pct(row.ilNow, 2), 'st');
  if (row.entityNow > 0) {
    // Copper is federal, ivory is Illinois: a C corporation's own tax is split; a pass-through entity's tax is all Illinois.
    const d = row.detail || {}, ef = d.entityFed || 0, ei = d.entityFed != null ? d.entityIl || 0 : row.entityNow;
    const co = state.entity === 'c';
    if (ef > 0) drop('entFed', ef, 'fed', co ? 'Company federal' : 'Entity federal', pct(ef), 'irs');
    if (ei > 0) drop('entIl', ei, 'il', co ? 'Company Illinois' : 'Entity Illinois', pct(ei, 2), 'st');
  }
  if (later > 0) {
    c.push({ k: 'later', top: counted ? top : price, h: later, cls: 'later', segs: [row.later.fed, row.later.il],
      v: (counted ? MINUS : '') + fmt$(later, { short: true }), vc: 'irs', l: counted ? 'Taxed later' : 'Put off',
      s: counted && yrs ? `over ${Math.round(yrs)} years` : counted ? '' : 'not counted below' });
    if (counted) top -= later;
  }
  c.push({ k: 'reach', top: row.reach, h: row.reach, cls: 'reach', v: fmt$(row.reach, { short: true }), vc: 'gold', l: 'Reaches you', s: '' });
  return c;
}
function syncCols(wf, cols, max) {
  const keep = new Set(cols.map(c => c.k));
  [...wf.children].forEach(el => { if (!keep.has(el.dataset.k)) el.remove(); });
  const pc = x => (Math.max(0, x) / max * 86);
  cols.forEach((c, i) => {
    let el = wf.querySelector(`:scope > [data-k="${c.k}"]`);
    if (!el) {
      el = document.createElement('div'); el.className = 'col'; el.dataset.k = c.k;
      el.innerHTML = '<div class="b"></div><div class="v"></div><div class="l"></div>';
      if (wf.dataset.live) el.classList.add('new');
      el.addEventListener('animationend', () => el.classList.remove('new'));
    }
    if (wf.children[i] !== el) wf.insertBefore(el, wf.children[i] || null);
    const b = $(el, '.b'), bottom = pc(c.top - c.h), h = pc(c.h);
    b.className = 'b ' + c.cls;
    b.style.bottom = bottom + '%'; b.style.height = `max(${h}%, 2px)`;
    if (c.segs) b.innerHTML = `<i class="lf" style="flex:${c.segs[0]}"></i><i class="li" style="flex:${c.segs[1]}"></i>`; else b.innerHTML = '';
    const v = $(el, '.v');
    v.className = 'v ' + c.vc; v.textContent = c.v;
    v.style.bottom = `calc(${bottom + Math.max(h, 0)}% + .5rem)`;
    $(el, '.l').innerHTML = `${esc(c.l)}${c.s ? `<br><small>${esc(c.s)}</small>` : ''}`;
  });
  wf.style.setProperty('--n', cols.length);
  wf.dataset.live = '1';
}
function renderRight(root, rows) {
  const sel = effectiveSale(rows), row = rows.find(r => r.id === sel);
  for (const b of root.querySelectorAll('[data-sale]')) {
    const r = rows.find(x => x.id === b.dataset.sale), on = b.dataset.sale === sel, off = !r || !r.available;
    b.classList.toggle('on', on); b.classList.toggle('off', off);
    b.setAttribute('aria-pressed', on); b.setAttribute('aria-disabled', off);
    b.title = off && r ? r.note : '';
  }
  $(root, '#h-price').textContent = fmt$(state.price, { short: true });
  $(root, '#h-reach').textContent = fmt$(row.reach, { short: true });
  $(root, '#h-note').textContent = saleNote(rows, row);
  syncCols($(root, '#wf'), columns(row, sel, Math.max(state.price, 0)), Math.max(state.price, 1));
}

/* ---------- build once, update in place ---------- */
function build(root) {
  root.innerHTML = `<div class="two">
<section class="door l" aria-label="While you own it">
  <div class="hd"><p class="kick">While you own it</p><h1>Where this year's profit goes.</h1></div>
  <p class="sub">Each year's profit is either taxed now or put into plans the business sponsors.</p>
  <div class="seg3" role="group" aria-label="Who is on payroll">${PAY.map(([k, t]) => `<button type="button" data-pay="${k}">${t}</button>`).join('')}</div>
  <div class="row"><div class="side">
    <div class="lab">This year's profit, before your pay</div><div class="n ink" id="o-profit"></div>
    <div class="lab">Into plans</div><div class="n gold" id="o-plans"></div>
    <p id="o-note"></p></div>
    <div class="bld" id="bld" role="img" aria-label="One year of profit split into pay, plans, taxes and what passes through"></div>
    <p class="empty" id="o-empty" hidden>No profit to follow.</p></div>
  <button class="inside" type="button" data-go="own"><b>Inside</b><span>${INSIDE_OWN}</span><span class="ar" aria-hidden="true">&rarr;</span></button>
</section>
<section class="door r" aria-label="When it changes hands">
  <div class="hd"><p class="kick">When it changes hands</p><h1>What a sale price leaves you.</h1></div>
  <p class="sub">One price, paid once. How the deal is built decides how much stays with you.</p>
  <div class="seg3" role="group" aria-label="How the sale is paid">${SALE.map(([k, t]) => `<button type="button" data-sale="${k}">${t}</button>`).join('')}</div>
  <div class="row"><div class="side">
    <div class="lab">Sale price</div><div class="n" id="h-price"></div>
    <div class="lab">Reaches you</div><div class="n gOn" id="h-reach"></div>
    <p id="h-note"></p></div>
    <div class="wf" id="wf"></div></div>
  <button class="inside" type="button" data-go="hands"><b>Inside</b><span>${INSIDE_HANDS}</span><span class="ar" aria-hidden="true">&rarr;</span></button>
</section></div>`;
  root.addEventListener('click', e => {
    const p = e.target.closest('[data-pay]'); if (p) return setState({ payroll: p.dataset.pay });
    const s = e.target.closest('[data-sale]'); if (s) { if (s.getAttribute('aria-disabled') !== 'true') setState({ sale: s.dataset.sale }); return; }
    const g = e.target.closest('[data-go]'); if (g) go(g.dataset.go);
  });
}

export function renderOpening(root) {
  if (!root.dataset.built) { build(root); root.dataset.built = '1'; }
  const y = Y(state.year);
  renderLeft(root, ownYear(state, y));
  renderRight(root, saleRows(state, y));
}

registerView('opening', renderOpening);
