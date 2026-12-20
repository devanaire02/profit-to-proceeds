// Layout sweep: node tests/sweep.mjs [--quick]
// Every view x 4 entities x 4 window sizes x zoom 100% / 150% (true browser zoom: CSS viewport / 1.5, deviceScaleFactor 1.5),
// then the Review Focus edge inputs. Checks: no horizontal scroll, no overlapping text, no clipped or truncated text.
// Figure URLs are blocked, so the run is offline and repeatable.
import { launch } from './cdp.mjs';
import { serve } from './serve.mjs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { FIG_URLS, BIZ_URLS } from '../js/figures.js';
import { DEFAULTS } from '../js/own.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const quick = process.argv.includes('--quick');
let fails = 0, checks = 0;
const fail = m => { fails++; console.log('FAIL', m); };

const SIZES = [[1720, 1440], [1920, 1430], [1920, 1030], [1366, 768]];
const ZOOMS = [1, 1.5];
const ENTITIES = ['s', 'c', 'llp', 'sole'];
const VIEWS = [['opening', ''], ['own', 'plans'], ['own', 'pay'], ['own', 'qbi'], ['own', 'ilentity'], ['own', 'hsa'], ['own', 'traps'], ['hands', ''], ['before', ''], ['timely', '']];

/* Everything visible on the page: overlap, clip, truncation, horizontal scroll, negative money. */
export const CHECK = `(()=>{
  const bad=[], rects=[];
  const scopes=[document.querySelector('.view:not([hidden])'), document.querySelector('#p-figs'), document.querySelector('#p-price'), document.querySelector('#p-inputs'), document.querySelector('.top'), document.querySelector('.tabs'), document.querySelector('.bar')].filter(Boolean);
  for (const scope of scopes) {
    const w=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT); let n;
    while(n=w.nextNode()){ if(!n.textContent.trim())continue; const p=n.parentElement, cs=getComputedStyle(p);
      if(cs.display==='none'||cs.visibility==='hidden'||p.closest('[hidden]'))continue;
      const r=document.createRange(); r.selectNodeContents(n);
      for(const b of r.getClientRects()) if(b.width>1&&b.height>1) rects.push({b,t:n.textContent.trim().slice(0,22),p}); }
  }
  for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i].b,b=rects[j].b;
    if(a.left<b.right-2&&b.left<a.right-2&&a.top<b.bottom-3&&b.top<a.bottom-3)bad.push('overlap "'+rects[i].t+'" x "'+rects[j].t+'"');}
  for(const r of rects){
    if(r.b.right>innerWidth+1||r.b.left<-1)bad.push('off-screen "'+r.t+'"');
    for(let a=r.p;a&&a!==document.body&&a!==document.documentElement;a=a.parentElement){const cs=getComputedStyle(a);
      if(cs.overflowX!=='visible'||cs.overflowY!=='visible'){const ab=a.getBoundingClientRect(), clamp=cs.webkitLineClamp&&cs.webkitLineClamp!=='none';
        if(r.b.right>ab.right+1||r.b.left<ab.left-1||(!clamp&&(r.b.bottom>ab.bottom+1||r.b.top<ab.top-1)))bad.push('clip "'+r.t+'" in .'+String(a.className).split(' ')[0]);}}
  }
  for(const s of scopes) for(const e of s.querySelectorAll('*')){
    const cs=getComputedStyle(e); if(cs.display==='none'||e.closest('[hidden]'))continue;
    if(cs.webkitLineClamp&&cs.webkitLineClamp!=='none'&&e.scrollHeight>e.clientHeight+1)bad.push('truncated (line clamp) "'+e.textContent.trim().slice(0,28)+'"');
    if(cs.textOverflow==='ellipsis'&&e.scrollWidth>e.clientWidth+1)bad.push('ellipsis "'+e.textContent.trim().slice(0,28)+'"');
    if(e.scrollWidth>e.clientWidth+1&&(cs.overflowX==='hidden'||cs.overflowX==='clip')&&e.clientWidth>0&&e.textContent.trim())bad.push('hidden overflow-x "'+e.textContent.trim().slice(0,28)+'" in .'+String(e.className).split(' ')[0]);
  }
  const de=document.documentElement;
  if(de.scrollWidth>innerWidth+1)bad.push('horizontal scroll: page '+de.scrollWidth+' > '+innerWidth);
  for(const sel of ['main','#page','.panel']){const e=document.querySelector(sel);if(e&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='none')bad.push('horizontal overflow in '+sel+' '+e.scrollWidth+' > '+e.clientWidth);}
  const txt=document.querySelector('.view:not([hidden])').innerText+' '+document.querySelector('#p-figs').innerText;
  const neg=document.querySelector('#v-opening:not([hidden])')?null:txt.match(/[-\\u2212]\\s?\\$\\s?\\d/);
  if(neg)bad.push('negative money in text: '+neg[0]);
  if(/NaN|undefined|Infinity/.test(txt+document.querySelector('#p-price').innerText))bad.push('NaN/undefined in text');
  return [...new Set(bad)].slice(0,6);})()`;

const NOMOTION = `(()=>{const s=document.createElement('style');s.id='nomotion';s.textContent='*,*::before,*::after{transition:none!important;animation:none!important}';document.head.appendChild(s)})()`;

const srv = await serve(root);
const br = await launch();
const page = await br.newPage();
const ev = e => page.eval(e);
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  await page.send('Network.setBlockedURLs', { urls: [...FIG_URLS, ...BIZ_URLS] });
  await page.viewport(1720, 1440);
  await page.goto(srv.url + '/index.html');
  await sleep(800);
  await ev(NOMOTION);

  const base = structuredClone(DEFAULTS);
  const apply = async (patch, ent, tab, sub) => {
    await ev(`window.__ptp.setState(${JSON.stringify({ ...base, ...patch, entity: ent, ownSub: sub || 'plans', tab })});window.__ptp.go(${JSON.stringify(tab)})`);
    await sleep(40);
  };
  const sweep = async (label, patch, entities, sizes, zooms) => {
    let n = 0, bads = 0;
    for (const z of zooms) for (const [w, h] of sizes) {
      await page.viewport(Math.round(w / z), Math.round(h / z), z);
      for (const ent of entities) for (const [tab, sub] of VIEWS) {
        await apply(patch, ent, tab, sub);
        const bad = await ev(CHECK);
        checks++; n++;
        if (bad.length) { bads++; fail(`${label} ${ent}/${tab}${sub ? '/' + sub : ''} at ${w}x${h} zoom ${z * 100}%: ${bad.join(' | ')}`); }
      }
    }
    console.log(`${bads ? 'FAIL' : 'ok  '} ${label}: ${n} combos${bads ? `, ${bads} with defects` : ''}`);
  };

  // 1. The whole matrix on the default client.
  await sweep('default client', {}, ENTITIES, quick ? [[1720, 1440], [1366, 768]] : SIZES, quick ? [1.5] : ZOOMS);

  // 2. Review Focus edge inputs. Smaller matrix: both extremes of the window range, two entities.
  const EDGE = [
    ['price below basis', { price: 1500000 }],
    ['price equals basis', { price: 2000000 }],
    ['thin profit $150,000', { profit: 150000 }],
    ['very thin profit $40,000', { profit: 40000, salary: 30000, spouseSalary: 0 }],
    ['owner 45', { age: 45, spouseAge: 43 }],
    ['owner 61 (catch-up 60 to 63)', { age: 61, spouseAge: 59 }],
    ['owner 66', { age: 66, spouseAge: 64 }],
    ['sale at current age (this year)', { saleAge: 58 }],
    ['sale age before current age', { saleAge: 50 }],
    ['single filer', { filing: 'single' }],
    ['state none', { state: 'none' }],
    ['state California', { state: 'CA' }],
    ['state New York', { state: 'NY' }],
    ['very large numbers', { price: 250000000, profit: 20000000, salary: 400000, basis: 5000000, recap: 20000000 }],
    ['zero basis, recapture above price', { basis: 0, recap: 30000000 }]
  ];
  const edgeSizes = quick ? [[1366, 768]] : [[1920, 1030], [1366, 768]];
  const edgeZooms = quick ? [1.5] : [1, 1.5];
  for (const [label, patch] of EDGE) await sweep('edge: ' + label, patch, ['s', 'c', 'sole'], edgeSizes, edgeZooms);

  // 3. A few content checks on the edge inputs (Review Focus 1 to 4).
  await page.viewport(1720, 1440, 1);
  const T = async (patch, ent, tab, sub) => { await apply(patch, ent, tab, sub); return ev(`document.querySelector('.view:not([hidden])').innerText+' '+document.querySelector('#p-figs').innerText`); };
  const expect = (c, m) => { checks++; if (!c) fail(m); else console.log('ok  ', m); };
  await apply({ price: 1500000 }, 's', 'hands');
  expect(await ev(`[...document.querySelectorAll('#v-hands .lg-row .lg-tax b')].every(e=>e.textContent==='$0')`) && await ev(`[...document.querySelectorAll('#v-hands .lg-row .lg-bar *')].some(e=>e.getBoundingClientRect().width>0)`), 'price at or below basis: every row $0 tax and the bars still draw');
  const thin = await T({ profit: 150000 }, 's', 'own', 'plans');
  expect(/Plans reduced to fit the profit/.test(thin), 'thin profit: a line says the plans were reduced');
  const sale0 = await T({ saleAge: 58 }, 's', 'own', 'plans');
  expect(/Sale this year/.test(sale0), 'sale age at current age: "Sale this year"');
  const sale1 = await T({ saleAge: 50 }, 's', 'own', 'plans');
  expect(/Sale this year/.test(sale1), 'sale age before current age: "Sale this year"');
  const a61 = await T({ age: 61, spouseAge: 59 }, 's', 'own', 'plans');
  const a66 = await T({ age: 66, spouseAge: 64 }, 's', 'own', 'plans');
  const a45 = await T({ age: 45, spouseAge: 43 }, 's', 'own', 'plans');
  expect(a61 !== a66 && a61 !== a45, 'ages 45, 61 and 66 give different plan pages');
  const none = await T({ state: 'none' }, 's', 'hands');
  expect(!/Illinois/.test(none), 'state none: no Illinois wording on the ledger');

  console.log(`\n${checks} checks, ${fails} failed`);
} finally {
  await page.close(); await br.close(); await srv.close();
}
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
