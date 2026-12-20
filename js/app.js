// Page shell: header, tabs, year switch, inputs panel, sources drawer. Views register themselves.
import { FIG, BIZ, loadFigures, defaultYear, years, Y } from './figures.js';
import { DEFAULTS } from './own.js';
import { niitLine } from './sale.js';
import { fmt$, fmtFull, parseMoney, esc, fmtDate } from './format.js';
import { drawer } from './drawer.js';

export { drawer, fmt$ };
export const TABS = [
  ['opening', 'Opening'], ['own', 'While you own it'], ['hands', 'When it changes hands'],
  ['before', 'Before you sign'], ['timely', "What's timely"]
];
export const state = { ...structuredClone(DEFAULTS), year: defaultYear(new Date()), tab: 'opening' };

const views = {};
const $ = s => document.querySelector(s);

export function registerView(id, render) { views[id] = render; if (state.tab === id) render($(`#v-${id}`), state); }
export function setPanelFigures(html) { $('#p-figs').innerHTML = html; }

function renderView() {
  const f = views[state.tab];
  if (f) f($(`#v-${state.tab}`), state);
}
function renderPanelHead() {
  $('#p-price').textContent = fmt$(state.price, { short: true });
  if (!years().includes(state.year)) state.year = defaultYear(new Date());
  $('#years').innerHTML = years().map(y => `<button type="button" class="${+y === state.year ? 'on' : ''}" data-year="${y}" aria-pressed="${+y === state.year}">${y}</button>`).join('');
  const y = FIG[state.year], b = BIZ[state.year];
  $('#foot-src').textContent = `Figures: ${y ? y.source : ''} · checked ${fmtDate(y && y.lastVerified)}${b ? ` · business figures checked ${fmtDate(b.lastVerified)}` : ''}`;
}
function renderTabs() {
  document.body.dataset.tab = state.tab;
  $('#tabs').innerHTML = TABS.map(([id, t]) => `<button type="button" data-tab="${id}" class="${id === state.tab ? 'on' : ''}" aria-current="${id === state.tab}">${t}</button>`).join('');
  for (const [id] of TABS) $(`#v-${id}`).hidden = id !== state.tab;
}

export function setState(patch) {
  Object.assign(state, patch);
  syncInputs();
  renderPanelHead();
  renderView();
}
export function go(tab) {
  if (!TABS.some(t => t[0] === tab)) return;
  state.tab = tab;
  history.replaceState(null, '', '#' + tab);
  drawer.close();
  renderTabs(); renderView();
}

/* inputs in the panel: inline-editable values, rendered once so typing keeps focus */
const FIELDS = [
  ['profit', 'Profit before your pay', 'money'], ['age', 'Your age', 'int'], ['saleAge', 'Planned sale at age', 'int'],
  ['basis', 'What you put in', 'money'],
  ['filing', 'Filing', 'sel', [['mfj', 'Married'], ['single', 'Single']]],
  ['state', 'State', 'sel', [['IL', 'Illinois'], ['CA', 'California'], ['NY', 'New York'], ['none', 'None']]],
  ['price', 'Sale price', 'money']
];
function buildInputs() {
  $('#p-inputs').innerHTML = FIELDS.map(([k, label, kind, opts]) => {
    const id = 'in-' + k;
    const ctl = kind === 'sel'
      ? `<select id="${id}" data-k="${k}" aria-label="${esc(label)}">${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`
      : `<input id="${id}" data-k="${k}" data-kind="${kind}" inputmode="numeric" autocomplete="off" aria-label="${esc(label)}">`;
    return `<label for="${id}">${esc(label)}</label><div>${ctl}</div>`;
  }).join('');
}
function syncInputs() {
  for (const [k, , kind] of FIELDS) {
    const c = $('#in-' + k);
    if (!c || document.activeElement === c) continue;
    c.value = kind === 'money' ? fmtFull(state[k]) : state[k];
  }
}
function onInputChange(e) {
  const c = e.target.closest('[data-k]');
  if (!c) return;
  const k = c.dataset.k;
  if (c.tagName === 'SELECT') return setState({ [k]: c.value });
  const n = c.dataset.kind === 'money' ? parseMoney(c.value) : parseFloat(String(c.value).replace(/[^0-9.]/g, ''));
  if (isFinite(n)) setState({ [k]: Math.min(n, c.dataset.kind === 'int' ? 100 : 1e10) });
}

function fineHtml() {
  const il = Y(state.year).biz && Y(state.year).biz.il;
  const ilTxt = state.state === 'none' || !il ? '' : ` Illinois tax at ${(il.ind * 100).toFixed(2)}% on the gain.`;
  return `<p class="fine">Federal long-term gain tax applies on the gain. The 3.8% net investment income tax reaches the gain only when the owner doesn't materially participate in the business, or on C corporation stock; here, ${niitLine(state).replace(/^the 3\.8% net investment income tax /, 'it ').replace(' as well', '')}.${ilTxt} California and New York appear only as reference lines.</p>`;
}
function sourcesHtml() {
  const y = state.year, f = FIG[y], b = BIZ[y];
  const row = (name, o) => o ? `<div class="srow"><b>${esc(name)}</b><p>${esc(o.source)}</p><small>Checked ${esc(fmtDate(o.lastVerified))}</small></div>` : '';
  return `<h2>Sources, ${y}</h2>${row('Tax and plan limits', f)}${row('Business and sale figures', b)}
    ${fineHtml()}`;
}

function seal() {
  $('#seal').innerHTML = [[46, 12], [36, 12], [26, 12]].map(([r, n], q) => {
    let d = '';
    for (let k = 0; k <= 720; k++) { const a = k / 720 * Math.PI * 2, z = r + 5 * Math.cos(n * a + q * Math.PI); d += (k ? 'L' : 'M') + (z * Math.cos(a)).toFixed(1) + ' ' + (z * Math.sin(a)).toFixed(1); }
    return `<path d="${d}"/>`;
  }).join('');
}

function boot() {
  seal(); buildInputs();
  const h = location.hash.slice(1);
  if (TABS.some(t => t[0] === h)) state.tab = h;
  renderTabs(); syncInputs(); renderPanelHead(); renderView();
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) go(b.dataset.tab); });
  $('#years').addEventListener('click', e => { const b = e.target.closest('[data-year]'); if (b) setState({ year: +b.dataset.year }); });
  $('#p-inputs').addEventListener('change', onInputChange);
  $('#p-inputs').addEventListener('input', e => { if (e.target.tagName === 'INPUT') onInputChange(e); });
  $('#p-inputs').addEventListener('focusout', syncInputs);
  $('#sources').addEventListener('click', e => {
    if (drawer.isOpen) return drawer.close();
    drawer.open(sourcesHtml(), { anchor: e.currentTarget, title: 'Sources' });
  });
  // The Present button is wired in present.js.
  // Newer published figures replace the built-in ones quietly.
  loadFigures().then(changed => { if (changed) { renderPanelHead(); renderView(); } });
  // Print carries the opening and the ledger, so both are drawn first; the open tab is drawn again afterwards.
  window.addEventListener('beforeprint', () => { for (const id of ['opening', 'hands']) if (views[id]) views[id]($(`#v-${id}`), state); });
  window.addEventListener('afterprint', renderView);
  window.__ptp = { state, setState, go };
}
boot();
