// Present mode: the presenter sets the pace. Opening (own-it door, then changes-hands door) -> Which plan fits
// (floors build one by one) -> the ledger (rows appear one at a time, stock first) -> Before you sign (gate by gate).
// Beats only fade existing elements in (class pv-hide); nothing is re-rendered, nothing runs on a timer.
// A step can't start until the last one has finished its transition (the `busy` flag).
import { state, setState, go, drawer, fmt$ } from './app.js';
import { Y } from './figures.js';
import { ownYear } from './own.js';
import { saleRows } from './sale.js';
import { displayFloors } from './opening.js';
import { fmtFull } from './format.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const SALE_IDS = ['stock', 'asset', 'note', 'esop', 'crt', 'family'];
const GUARD = 1200;   // only releases `busy` if a transition event never arrives; it never starts a step

let session = 0, active = false, busy = false, full = false, beat = 0, beats = [], prevTab = 'opening', prevSub, observer = null, raf = 0, bar;

/* ---------- beats ---------- */
function buildBeats() {
  // counts come from what is on screen, so a beat never points at a missing element
  go('own'); const nF = $$('#ow-bld .floor').length; go('hands'); const nR = $$('#v-hands .lg-row').length; go('before'); const nG = $$('#v-before [data-gate]').length; go('opening');
  const n = nF, b = [{ tab: 'opening', kind: 'own', k: 0 }, { tab: 'opening', kind: 'hands', k: 1 }];
  for (let i = 0; i < n; i++) b.push({ tab: 'own', kind: 'floor', k: i, of: n });
  for (let i = 0; i < nR; i++) b.push({ tab: 'hands', kind: 'row', k: i, of: nR });
  for (let i = 0; i < nG; i++) b.push({ tab: 'before', kind: 'gate', k: i, of: nG });
  return b;
}
// What each tab reveals, in order. Elements are looked up live so a re-render never leaves stale references.
const SETS = {
  opening: () => $$('#v-opening .door.r > *'),
  own: () => $$('#ow-bld .floor'),
  hands: () => $$('#v-hands .lg-row'),
  before: () => $$('#v-before [data-gate]')
};
const shown = (b, i) => b.tab === 'opening' ? b.k >= 1 : i <= b.k;   // opening: only the right door waits

/* ---------- reveal ---------- */
// Sets the hidden/shown class on every element of the tab; returns the ones whose state actually changed.
function applyReveal(b, showAll) {
  const changed = [];
  SETS[b.tab]().forEach((el, i) => {
    const hide = !(showAll || shown(b, i));
    el.dataset.pv = '1';
    if (el.classList.contains('pv-hide') !== hide) { el.classList.toggle('pv-hide', hide); changed.push(el); }
  });
  return changed;
}
function clearAll() {
  $$('.pv-hide,[data-pv]').forEach(el => { el.classList.remove('pv-hide'); delete el.dataset.pv; });
  const m = $('main'); if (m) m.classList.remove('pv-out');
}
function wait(els, prop = 'opacity') {
  els = els.filter(e => e && e.isConnected);
  if (reduced() || !els.length) return Promise.resolve();
  return new Promise(res => {
    let left = els.length, done = false;
    const off = [];
    const fin = () => { if (done) return; done = true; clearTimeout(t); off.forEach(f => f()); res(); };
    const t = setTimeout(fin, GUARD);
    for (const el of els) {
      const f = e => { if (e.target === el && e.propertyName === prop && --left <= 0) fin(); };
      const c = e => { if (e.target === el && --left <= 0) fin(); };
      el.addEventListener('transitionend', f); el.addEventListener('transitioncancel', c);
      off.push(() => { el.removeEventListener('transitionend', f); el.removeEventListener('transitioncancel', c); });
    }
  });
}

/* ---------- captions: every number comes from the live model ---------- */
const txt = (sel, el) => { const n = el.querySelector(sel); return n ? n.textContent.replace(/\s+/g, ' ').trim() : ''; };
function caption(b) {
  const y = Y(state.year);
  if (b.kind === 'own') {
    const o = ownYear(state, y), put = Math.round(o.taxPutOff / 1000) * 1000;
    return `While you own it: ${fmt$(state.profit)} of profit this year. ${fmt$(o.intoPlans)} goes into plans${o.taxPutOff >= 500 ? `, and about ${fmt$(put)} of tax is put off.` : '.'}`;
  }
  if (b.kind === 'hands') {
    const rows = saleRows(state, y), r = rows.find(x => x.id === 'stock' && x.available) || rows.find(x => x.available);
    return r ? `When it changes hands: one price of ${fmt$(state.price, { short: true })}. Sold as stock, ${fmt$(r.reach, { short: true })} reaches you after tax.` : `When it changes hands: one price of ${fmt$(state.price, { short: true })}.`;
  }
  if (b.kind === 'floor') {
    const f = displayFloors(ownYear(state, y).floors)[b.k];
    if (!f) return '';
    const a = fmtFull(f.amount), tail = ` Floor ${b.k + 1} of ${b.of}.`, lab = f.label.toLowerCase();
    const by = { salary: `${f.label}: ${a} of this year's profit, paid as pay.`, plan: `${f.label}: ${a} of this year's profit, put into plans.`,
      payroll: `${a} of this year's profit goes to ${lab}.`, corpTax: `${a} of this year's profit goes to ${lab}.`, st: `${a} of this year's profit goes to ${lab}.`,
      fees: `${a} of this year's profit goes to plan fees.`, passthrough: `${a} of this year's profit passes through to you.`,
      dividend: `${a} of this year's profit reaches you as a dividend.`, retained: `${a} of this year's profit stays in the company.` };
    return (by[f.kind] || `${f.label}: ${a}.`) + tail;
  }
  if (b.kind === 'row') {
    const id = SALE_IDS[b.k], r = saleRows(state, y).find(x => x.id === id), el = $(`#v-hands .lg-row[data-row="${id}"]`);
    const title = el ? txt('.lg-t', el) : id;
    if (!r) return title;
    if (!r.available) return `${title}: not open for this entity, shown in grey.`;
    return `${title}: ${fmt$(r.reach, { short: true })} reaches you, with ${fmt$(r.fedNow + r.ilNow + r.entityNow, { short: true })} of tax now${r.later.fed + r.later.il > 0 ? ` and ${fmt$(r.later.fed + r.later.il, { short: true })} later` : ''}.`;
  }
  const g = $$('#v-before [data-gate]')[b.k];
  return g ? `Gate ${b.k + 1} of ${b.of}, ${txt('.bf-name', g)}. ${txt('.bf-sub', g)}` : '';
}

/* ---------- the bar ---------- */
function paintBar() {
  const b = beats[beat];
  $('#pb-cap').textContent = full ? 'Full view. Everything on this page is shown at once.' : caption(b);
  $('#pb-count').textContent = full ? 'Full view' : `${beat + 1} / ${beats.length}`;
  $('#pb-back').disabled = !full && beat === 0;
  $('#pb-next').disabled = !full && beat === beats.length - 1;
  document.body.classList.toggle('pfull', full);
  const f = $('#pb-full'); f.textContent = full ? 'Back to steps' : 'Full view'; f.setAttribute('aria-pressed', full);
}

/* ---------- moving ---------- */
async function show(i, { instant = false } = {}) {
  const b = beats[i], tabChange = state.tab !== b.tab, my = session;
  beat = i;
  if (tabChange) {
    const m = $('main');
    if (!reduced() && !instant) { m.classList.add('pv-out'); await wait([m]); if (my !== session) return; }
    go(b.tab); applyReveal(b, full); m.scrollTop = 0;
    paintBar();
    void m.offsetWidth; m.classList.remove('pv-out');
    if (!reduced() && !instant) { await wait([m]); }
  } else {
    const ch = applyReveal(b, full);
    paintBar();
    await wait(ch);
  }
}
async function run(fn) {
  if (!active || busy) return;
  busy = true;
  try { await fn(); } finally { busy = false; }
}

export const present = {
  start() {
    if (active) return;
    drawer.close();
    prevTab = state.tab; prevSub = state.ownSub;
    if (state.ownSub !== 'plans') state.ownSub = 'plans';
    session++; beats = buildBeats(); beat = 0; full = false; active = true;
    if (state.ownSub !== 'plans') state.ownSub = 'plans';
    go('opening'); applyReveal(beats[0], false);   // before the class below, so the first beat is set without a transition
    void document.body.offsetHeight;
    document.body.classList.add('present'); bar.hidden = false; paintBar(); $('main').scrollTop = 0;
    window.scrollTo(0, 0);
    observer.observe($('#page'), { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  },
  step(d) {
    return run(async () => {
      const to = beat + d;
      if (full) { full = false; if (to < 0 || to >= beats.length) { await show(beat); return; } return show(to); }
      if (to < 0 || to >= beats.length) return;
      return show(to);
    });
  },
  full() { return run(async () => { full = !full; await show(beat); }); },
  exit() {
    if (!active) return;
    session++; active = false; busy = false; full = false;
    observer.disconnect(); cancelAnimationFrame(raf);
    clearAll();
    document.body.classList.remove('present', 'pfull'); bar.hidden = true;
    drawer.close();
    if (prevSub !== state.ownSub) setState({ ownSub: prevSub });
    go(prevTab);
  },
  jump(i) { return run(() => show(Math.max(0, Math.min(beats.length - 1, i)), { instant: true })); },
  info() { return { active, busy, full, beat, count: beats.length, edges: beats.map((x, i) => i + 1 < beats.length && beats[i + 1].tab !== x.tab ? i : -1).filter(i => i >= 0) }; }
};

/* the seal and name in the top bar go back to this tool's start: leave Present, keep the inputs */
document.getElementById('home')?.addEventListener('click', e => {
  e.preventDefault();
  present.exit();
  go('opening');
  const m = document.querySelector('main'); if (m) m.scrollTop = 0;
  window.scrollTo(0, 0);
});

/* a render in the middle of a beat (new figures arriving) resets classes: put the beat back, no animation */
function reapply() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    if (!active || busy) return;
    observer.disconnect();
    applyReveal(beats[beat], full);
    observer.observe($('#page'), { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  });
}

/* ---------- wiring ---------- */
const FWD = new Set(['ArrowRight', ' ', 'PageDown']), BACK = new Set(['ArrowLeft', 'PageUp']);
function onKey(e) {
  if (!active || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target, typing = t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
  if (typing) return;
  let act = null;
  if (FWD.has(e.key)) act = () => present.step(1);
  else if (BACK.has(e.key)) act = () => present.step(-1);
  else if (e.key === 'f' || e.key === 'F') act = () => present.full();
  else if (e.key === 'Escape') act = () => present.exit();
  if (!act) return;
  e.preventDefault(); e.stopPropagation();
  if (!e.repeat) act();
}
function onClick(e) {
  if (!active || e.button !== 0 || e.target.closest('#pbar')) return;
  const t = e.target;
  if (t.closest('[data-go],[data-sub]')) { e.preventDefault(); e.stopPropagation(); return; }   // no leaving the story
  if (t.closest('a,button,input,select,textarea,label,.drawer')) return;
  if (!t.closest('#page,.panel')) return;
  e.preventDefault(); e.stopPropagation();   // a click on a row or note advances instead of opening its drawer
  present.step(1);
}

function boot() {
  bar = document.createElement('div');
  bar.id = 'pbar'; bar.hidden = true; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Present');
  bar.innerHTML = `<p id="pb-cap" aria-live="polite"></p><span id="pb-count"></span>
    <div class="pb-btns"><button id="pb-back" type="button">Back</button><button id="pb-next" type="button">Next</button><button id="pb-full" type="button">Full view</button><button id="pb-exit" type="button">Exit</button></div>`;
  $('footer.bar').before(bar);
  observer = new MutationObserver(reapply);
  bar.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    b.blur();
    ({ 'pb-back': () => present.step(-1), 'pb-next': () => present.step(1), 'pb-full': () => present.full(), 'pb-exit': () => present.exit() })[b.id]();
  });
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('click', onClick, true);
  $('#present').addEventListener('click', () => present.start());
  window.__ptp = Object.assign(window.__ptp || {}, { present });
}
boot();
