// Page shell smoke test: node tests/site.mjs
import { launch } from './cdp.mjs';
import { serve } from './serve.mjs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { FIG_URLS, BIZ_URLS } from '../js/figures.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };

const srv = await serve(root);
const br = await launch();
const page = await br.newPage();
try {
  await page.viewport(1720, 1440);
  await page.goto(srv.url + '/index.html');
  await new Promise(r => setTimeout(r, 1200));
  const ev = e => page.eval(e);

  ok(await ev(`document.querySelectorAll('#seal path').length`) === 3, 'seal has 3 rings');
  const word = await ev(`document.querySelector('.word').textContent.replace(/\\s+/g,' ').trim()`);
  ok(word === 'A.A.I. Research Intelligence', 'wordmark text: ' + word);
  ok(await ev(`document.querySelector('.tool').textContent.trim()`) === 'From Profit to Proceeds', 'tool name');
  const fams = await ev(`[...new Set([...document.querySelectorAll('body, body *')].filter(e=>getComputedStyle(e).display!=='none'&&!['SCRIPT','STYLE'].includes(e.tagName)).map(e=>getComputedStyle(e).fontFamily.split(',')[0].replace(/["']/g,'').trim()))]`);
  ok(fams.every(f => f === 'Newsreader' || f === 'Archivo'), 'fonts only Newsreader/Archivo: ' + fams.join(','));
  ok(await ev(`document.fonts.check('300 16px Newsreader') && document.fonts.check('400 16px Archivo')`), 'fonts loaded');
  ok(await ev(`document.querySelector('.bar span:last-child').textContent`) === 'Educational illustration · Not tax or investment advice · 2026', 'footer text exact');
  const tabs = await ev(`[...document.querySelectorAll('#tabs button')].map(b=>b.textContent)`);
  ok(tabs.includes('While you own it') && tabs.includes('When it changes hands') && !tabs.some(t => /Run it|Leave it/.test(t)), 'tab labels');


  if (!process.env.ONLY_PRESENT) {
  // ---- Opening (mock-up B) ----
  const txt = () => ev(`document.querySelector('#v-opening').innerText`);
  const overlaps = () => ev(`(()=>{const els=[...document.querySelectorAll('#v-opening .floor .lbl, #v-opening .floor .amt, #v-opening .wf .v, #v-opening .wf .l')];
    const r=els.map(e=>({e,b:e.getBoundingClientRect()})).filter(x=>x.b.width>0&&x.b.height>0);const bad=[];
    for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const a=r[i].b,b=r[j].b;
      if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)bad.push(r[i].e.textContent.trim().slice(0,24)+' x '+r[j].e.textContent.trim().slice(0,24));}
    return bad})()`);
  const fits = () => ev(`[...document.querySelectorAll('#v-opening .side .n, #v-opening .floor, #v-opening .col .v')].filter(e=>e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>innerWidth).map(e=>e.className+':'+e.textContent.trim().slice(0,18)).join('|')`);
  const topBlank = async () => ev(`(()=>{const a=document.querySelector('#home').getBoundingClientRect(),b=document.querySelector('.tools').getBoundingClientRect();return [(a.right+b.left)/2,a.y+a.height/2]})()`);
  const clickEl = async sel => { const r = await ev(`(()=>{const b=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`); await page.click(r[0], r[1], { wait: 800 }); };
  const tripleClick = async sel => { const r = await ev(`(()=>{const b=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`); await page.click(r[0], r[1], { count: 3 }); };
  let t = await txt();
  ok(['$900,000', '$295,350', '$14.0M', '$11.0M'].every(x => t.includes(x)), 'opening shows $900,000, $295,350, $14.0M, $11.0M');
  ok(!/Run it|Leave it/.test(t) && /While you own it/i.test(t) && /When it changes hands/i.test(t), 'door headings use the tab names');
  ok(await ev(`getComputedStyle(document.querySelector('.panel')).display`) === 'none', 'inputs panel hidden on the opening');
  await clickEl('[data-sale="asset"]');
  t = await txt();
  ok(t.includes('$10.9M'), 'real click on Asset sale shows $10.9M');
  ok(await ev(`document.querySelector('[data-sale="asset"]').classList.contains('on')`), 'asset button selected');
  await clickEl('[data-pay="solo"]');
  ok(await ev(`window.__ptp.state.payroll`) === 'solo', 'payroll seg sets solo');
  await clickEl('[data-pay="spouse"]');
  t = await txt(); ok(t.includes('$295,350'), 'back to spouse: $295,350');
  for (const kind of ['stock', 'asset', 'note', 'esop', 'family']) {
    await clickEl(`[data-sale="${kind}"]`);
    for (const [w, h] of [[1720, 1440], [1920, 1030], [1920, 1430], [1366, 768]]) {
      await page.viewport(w, h); await new Promise(r => setTimeout(r, 900));
      const bad = await overlaps();
      ok(bad.length === 0, `no text overlap ${kind} at ${w}x${h} ${bad.slice(0, 3).join(' | ')}`);
      { const f = await fits(); ok(f === '', `numbers and labels fit ${kind} at ${w}x${h} ${f}`); }
    }
  }
  await page.viewport(1720, 1440);
  for (const [w, h] of [[1720, 1440], [1920, 1030]]) {
    await page.viewport(w, h); await new Promise(r => setTimeout(r, 500));
    ok(await ev(`(()=>{const l=[...document.querySelectorAll('.door h1')].map(h=>Math.round(h.getBoundingClientRect().height/parseFloat(getComputedStyle(h).lineHeight)));return l.length===2&&l[0]===l[1]&&l[0]===1})()`), `both door headings on one line at ${w}x${h}`);
  }
  // ---- Headlines: kicker over a plain statement, no italics ----
  {
    const views = [['opening', ''], ['own', 'plans'], ['own', 'pay'], ['own', 'qbi'], ['own', 'ilentity'], ['own', 'hsa'], ['own', 'traps'], ['hands', ''], ['before', ''], ['timely', '']];
    for (const [tab, sub] of views) {
      if (sub) await ev(`window.__ptp.setState({ownSub:'${sub}'})`);
      await ev(`window.__ptp.go('${tab}')`); await new Promise(r => setTimeout(r, 500));
      const r = await ev(`(()=>{const v=document.querySelector('#v-${tab}');const hs=[...v.querySelectorAll('h1,h2')].filter(h=>!h.closest('.drawer')&&h.getBoundingClientRect().height>0);
        const out=[];for(const h of hs){const k=(h.previousElementSibling&&h.previousElementSibling.classList.contains('kick'))?h.previousElementSibling:null;
          const bolds=[...h.querySelectorAll('b')];
          out.push({k:!!k&&k.textContent.trim().length>0,kAbove:!!k&&k.getBoundingClientRect().bottom<=h.getBoundingClientRect().top+1,kFam:k?getComputedStyle(k).fontFamily.slice(0,6):'',kw:k?getComputedStyle(k).fontWeight:'',
            em:h.querySelectorAll('em,i').length,wt:getComputedStyle(h).fontWeight,bw:bolds.map(b=>getComputedStyle(b).fontWeight+'/'+getComputedStyle(b).fontStyle+'/'+(getComputedStyle(b).color===getComputedStyle(h).color)),
            ital:[h,...h.querySelectorAll('*'),...(k?[k]:[])].filter(e=>getComputedStyle(e).fontStyle==='italic').length});}
        const lab=[...v.querySelectorAll('.kick,.tool,.lab,.k,button,.n,.pn,.big,.price')].filter(e=>getComputedStyle(e).fontStyle==='italic').length;
        return {n:hs.length,out,lab};})()`);
      const tag = `${tab}${sub ? '/' + sub : ''}`;
      ok(r.n >= 1 && r.out.every(o => o.k && o.kAbove && o.kFam === 'Archiv' && o.kw === '500'), `${tag}: every headline has a kicker above it`);
      ok(r.out.every(o => o.em === 0 && o.ital === 0) && r.lab === 0, `${tag}: no italics or em in headlines, kickers or labels`);
      ok(r.out.every(o => o.wt === '300') && r.out.every(o => o.bw.every(x => x === '500/normal/true')), `${tag}: headline weight 300, bold is Newsreader 500, same colour, not italic`);
    }
    await ev(`window.__ptp.setState({ownSub:'plans'})`); await ev(`window.__ptp.go('opening')`);
  }
  await page.viewport(1720, 1440);
  await clickEl('[data-sale="stock"]');
  const subs = await ev(`[...document.querySelectorAll('#wf .l small')].map(e=>e.textContent)`);
  ok(subs[0] === '19.9% of gain' && subs[1] === '4.95% of gain', 'default sublabels: ' + subs.join(' | '));
  await clickEl('[data-sale="note"]');
  t = await txt(); ok(/Taxed later/.test(t), 'seller note shows tax taxed later');
  // sole owner: stock sale greyed with its note, not selectable
  await ev(`window.__ptp.setState({entity:'sole'})`); await new Promise(r => setTimeout(r, 500));
  ok(await ev(`(()=>{const b=document.querySelector('[data-sale="stock"]');return b.classList.contains('off')&&b.title.length>10&&!b.classList.contains('on')})()`), 'stock greyed for a sole owner, with its note');
  await clickEl('[data-sale="stock"]');
  ok(await ev(`!document.querySelector('[data-sale="stock"]').classList.contains('on')`), 'greyed stock is not selectable');
  // price at or below basis: no negative tax, reach = price
  await ev(`window.__ptp.setState({entity:'s',sale:'stock',price:1500000})`); await new Promise(r => setTimeout(r, 500));
  const vals = await ev(`[...document.querySelectorAll('#wf .v')].map(e=>e.textContent)`);
  ok(vals.slice(1, -1).every(v => v === '$0') && !vals.some(v => /^\u2212/.test(v) && v !== '\u2212$0'), 'price below basis: every tax value is $0 ' + vals.join(','));
  ok(await ev(`document.querySelector('#h-reach').textContent`) === '$1.5M', 'price at or below basis: reaches you = price');
  ok((await overlaps()).length === 0, 'no overlap at low price');
  await ev(`window.__ptp.setState({price:250000000,profit:20000000})`); await new Promise(r => setTimeout(r, 700));
  for (const [w, h] of [[1366, 768], [1720, 1440]]) { await page.viewport(w, h); await new Promise(r => setTimeout(r, 600));
    ok(await fits() === '' && (await overlaps()).length === 0, `huge numbers fit at ${w}x${h}`); }
  await page.viewport(1720, 1440);
  await ev(`window.__ptp.setState({price:14000000,profit:900000,entity:'s',sale:'stock'})`); await new Promise(r => setTimeout(r, 700));
  await page.screenshot(join(root, '.superpowers/sdd/2026-12-20-plan/task-6-shot.png'));
  // final review: entity tax colours on the waterfall and the C corporation floors
  await ev(`window.__ptp.setState({sale:'asset'})`); await new Promise(r => setTimeout(r, 500));
  ok(await ev(`(()=>{const c=k=>document.querySelector('#wf [data-k="'+k+'"] .b');return !document.querySelector('#wf .b.ent')&&!c('entFed')&&c('entIl')&&c('entIl').classList.contains('il')})()`), 'S corp asset sale: the entity tax column is Illinois (state colour)');
  await ev(`window.__ptp.setState({entity:'c',sale:'asset'})`); await new Promise(r => setTimeout(r, 500));
  ok(await ev(`(()=>{const c=k=>document.querySelector('#wf [data-k="'+k+'"] .b');return c('entFed')&&c('entFed').classList.contains('fed')&&c('entIl')&&c('entIl').classList.contains('il')})()`), 'C corp asset sale: company tax split into federal (copper) and Illinois (state colour)');
  ok(await ev(`(()=>{const f=k=>document.querySelector('#bld [data-k="'+k+'"]');return f('corpTaxFed')&&f('corpTaxFed').classList.contains('t')&&f('corpTaxIl')&&f('corpTaxIl').classList.contains('i')})()`), 'C corp floors: federal company tax copper, Illinois company tax state colour');
  await ev(`window.__ptp.setState({entity:'s',sale:'stock'})`); await new Promise(r => setTimeout(r, 500));
  await ev(`window.__ptp.go('own')`);

  // ---- While you own it: 4 entities x 4 sizes x 6 subs, overlap + clip ----
  const OWN_CHECK = `(()=>{
    const rects=[];
    for (const scope of [document.querySelector('#v-own'), document.querySelector('#p-figs')]) {
      const w=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT); let n;
      while(n=w.nextNode()){ if(!n.textContent.trim())continue; const p=n.parentElement, cs=getComputedStyle(p);
        if(cs.display==='none'||cs.visibility==='hidden'||p.closest('[hidden]'))continue;
        const r=document.createRange(); r.selectNodeContents(n);
        for(const b of r.getClientRects()) if(b.width>1&&b.height>1) rects.push({b,t:n.textContent.trim().slice(0,22),p,n}); }
    }
    const bad=[];
    for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){const a=rects[i].b,b=rects[j].b;
      if(a.left<b.right-2&&b.left<a.right-2&&a.top<b.bottom-3&&b.top<a.bottom-3)bad.push('overlap '+rects[i].t+' x '+rects[j].t);}
    for(const r of rects){
      if(r.b.right>innerWidth+1||r.b.left<-1)bad.push('off-screen '+r.t);
      for(let a=r.p;a&&a!==document.body;a=a.parentElement){const cs=getComputedStyle(a);
        if(cs.overflowX!=='visible'||cs.overflowY!=='visible'){const ab=a.getBoundingClientRect(), clamp=cs.webkitLineClamp&&cs.webkitLineClamp!=='none';
          if(r.b.right>ab.right+1||r.b.left<ab.left-1||(!clamp&&(r.b.bottom>ab.bottom+1||r.b.top<ab.top-1)))bad.push('clip '+r.t+' in '+a.className);}}
    }
    return bad.slice(0,6);})()`;
  const SUBS = ['plans', 'pay', 'qbi', 'ilentity', 'hsa', 'traps'];
  let ownAll = '';
  for (const [w, h] of [[1720, 1440], [1920, 1430], [1920, 1030], [1366, 768]]) {
    await page.viewport(w, h);
    for (const ent of ['s', 'llp', 'c', 'sole']) for (const sub of SUBS) {
      await ev(`window.__ptp.setState({tab:'own',entity:${JSON.stringify(ent)},ownSub:${JSON.stringify(sub)}});window.__ptp.go('own')`);
      await new Promise(r => setTimeout(r, 180));
      const len = await ev(`document.querySelector('#v-own').innerText.length`);
      const bad = await ev(OWN_CHECK);
      ok(len > 200 && bad.length === 0, `own ${ent}/${sub} at ${w}x${h}: ${len} chars ${bad.join(' | ')}`);
      if (w === 1720) ownAll += await ev(`document.querySelector('#v-own').innerText + ' ' + document.querySelector('#p-figs').innerText`);
    }
  }
  await page.viewport(1720, 1440);
  ok(!/\b(need|needs|should|recommended|fidelity|pwm)\b/i.test(ownAll), 'own tab copy has none of the banned words');
  await ev(`window.__ptp.setState({entity:'s',ownSub:'plans'});window.__ptp.go('own')`); await new Promise(r => setTimeout(r, 300));
  ok(/limits profit sharing to 6% of pay/i.test(await ev(`document.querySelector('#v-own').innerText`)), 'cash balance on: 6% sentence shown');
  await ev(`window.__ptp.setState({entity:'c',ownSub:'qbi'})`); await new Promise(r => setTimeout(r, 200));
  ok(/isn.t available for a C corporation/i.test(await ev(`document.querySelector('#v-own').innerText`)), 'C corporation: QBI not-available line');
  await ev(`window.__ptp.setState({entity:'sole',ownSub:'ilentity'})`); await new Promise(r => setTimeout(r, 200));
  ok(/no entity|own return/i.test(await ev(`document.querySelector('#v-own').innerText`)), 'sole owner: Illinois entity tax gives the reason');
  await ev(`window.__ptp.setState({entity:'sole',ownSub:'plans'})`); await new Promise(r => setTimeout(r, 200));
  { const st = await ev(`document.querySelector('#v-own').innerText`);
    ok(!/on top of pay/.test(st) && /no salary/.test(st) && /Self-employment tax on the profit/.test(st), 'sole owner: plan cost line has no "on top of pay"'); }
  await ev(`window.__ptp.setState({entity:'c',ownSub:'pay',state:'none'})`); await new Promise(r => setTimeout(r, 200));
  { const ct = await ev(`document.querySelector('#p-figs').innerText`);
    ok(/Federal 21%/.test(ct) && !/Illinois/.test(ct), 'C corp, no state: company tax label has no Illinois: ' + ct.replace(/\s+/g, ' ').slice(0, 80)); }
  await ev(`window.__ptp.setState({state:'IL'})`); await new Promise(r => setTimeout(r, 200));
  // real clicks: sub-nav, plan switch, salary slider
  await ev(`window.__ptp.setState({entity:'s',ownSub:'plans'})`); await new Promise(r => setTimeout(r, 200));
  await clickEl('[data-sub="pay"]');
  ok(await ev(`window.__ptp.state.ownSub`) === 'pay', 'real click on the Salary sub-nav');
  await ev(`window.__ptp.setState({ownSub:'plans'})`); await new Promise(r => setTimeout(r, 200));
  await clickEl('[data-plan="cb"]');
  ok(await ev(`window.__ptp.state.plans.cb`) === false, 'real click switches the cash balance plan off');
  ok(!/limits profit sharing to 6%/i.test(await ev(`document.querySelector('#v-own').innerText`)), '6% sentence gone with cash balance off');
  await ev(`window.__ptp.setState({plans:{k401:true,ps:true,cb:true,sep:false,simple:false,hsa:true},entity:'s',ownSub:'pay'})`); await new Promise(r => setTimeout(r, 200));
  { const r = await ev(`(()=>{const b=document.querySelector('#ow-sal').getBoundingClientRect();return [b.x+b.width*.25,b.y+b.height/2]})()`);
    await page.click(r[0], r[1], { wait: 400 });
    const s = await ev(`window.__ptp.state.salary`); ok(s > 100000 && s < 300000, 'real click on the salary slider moves salary: ' + s); }
  await ev(`window.__ptp.setState({entity:'s',salary:300000,ownSub:'plans'})`);
  await ev(`window.__ptp.go('own')`);

  // ---- When it changes hands (mock-up C): the ledger ----
  await page.viewport(1720, 1440);
  await ev(`window.__ptp.setState({entity:'s',state:'IL',price:14000000,basis:2000000,profit:900000,recap:1500000,ptetSale:true,noteShare:.4,noteYears:5,crtShare:.2,familyYears:10,year:2026});window.__ptp.go('hands')`);
  await new Promise(r => setTimeout(r, 700));
  const hid = () => ev(`[...document.querySelectorAll('#v-hands .lg-row')].map(r=>r.dataset.row)`);
  ok(JSON.stringify(await hid()) === JSON.stringify(['stock', 'asset', 'note', 'esop', 'crt', 'family']), 'ledger: six rows in order');
  const reach = () => ev(`[...document.querySelectorAll('#v-hands .lg-reach b')].map(e=>e.textContent)`);
  ok(JSON.stringify(await reach()) === JSON.stringify(['$11.0M', '$10.9M', '$11.1M', '$11.0M', '$8.8M', '$11.2M']), 'ledger: default reach column ' + (await reach()).join(','));
  ok(await ev(`document.querySelector('.lg-row[data-row="crt"]').classList.contains('off') && !document.querySelector('.lg-row[data-row="asset"]').classList.contains('off')`), 'ledger: charitable trust greyed for an S corporation, asset row not');
  ok(await ev(`getComputedStyle(document.querySelector('.lg-row[data-row="crt"] .lg-t')).color`) !== await ev(`getComputedStyle(document.querySelector('.lg-row[data-row="asset"] .lg-t')).color`) && await ev(`getComputedStyle(document.querySelector('.lg-row[data-row="crt"]')).opacity`) === '1', 'ledger: greyed by colour, not opacity');
  ok(await ev(`document.querySelectorAll('.lg-row[data-row="crt"] .lg-bar i').length>0`), 'ledger: greyed row still draws its bar');
  ok(await ev(`[...document.querySelectorAll('#v-hands a[target="_blank"]')].every(a=>/noopener/.test(a.rel))&&['every-gain','estate-tax-strategies','limits-and-levers','estate-planning'].every(k=>[...document.querySelectorAll('#v-hands a')].some(a=>a.href.includes('devanaire02.github.io/'+k)))`), 'ledger: four sibling links open in a new tab with noopener');
  ok(await ev(`document.querySelector('.lg-ref').hidden`), 'ledger: no CA/NY line for Illinois');
  await clickEl('.lg-row[data-row="asset"]');
  ok(await ev(`!!document.querySelector('.drawer') && /Asset sale/.test(document.querySelector('.drawer').innerText)`), 'ledger: real click on a row opens its drawer');
  ok(await ev(`/after-tax/i.test(document.querySelector('.drawer').innerText)&&/timing/i.test(document.querySelector('.drawer').innerText)&&/control/i.test(document.querySelector('.drawer').innerText)&&/risk/i.test(document.querySelector('.drawer').innerText)&&/complexity/i.test(document.querySelector('.drawer').innerText)&&/family/i.test(document.querySelector('.drawer').innerText)`), 'ledger: drawer has the six trade-offs');
  ok(await ev(`/Without the election/i.test(document.querySelector('.drawer').innerText)&&/With the election/i.test(document.querySelector('.drawer').innerText)`), 'ledger: asset drawer shows the Illinois entity tax before and after');
  { const tb = await topBlank(); await page.click(tb[0], tb[1], { wait: 500 }); }
  ok(await ev(`!document.querySelector('.drawer')`), 'ledger: outside click closes the drawer');
  await clickEl('.lg-row[data-row="asset"]');
  await tripleClick('#dw-recap'); await page.type('1,000,000');
  ok(await ev(`window.__ptp.state.recap`) === 1000000, 'ledger: typed recapture reaches the state');
  { const tb = await topBlank(); await page.click(tb[0], tb[1], { wait: 500 }); }
  ok(await ev(`!!document.querySelector('.drawer')`), 'ledger: drawer stays open on outside click once its input changed');
  const r0 = await reach();
  await page.clickSel('#dw-ptet', { wait: 500 });
  ok(await ev(`window.__ptp.state.ptetSale`) === false && (await reach())[1] !== r0[1], 'ledger: real click on the Illinois entity tax switch changes the asset row');
  { const tb = await topBlank(); await page.click(tb[0], tb[1], { wait: 500 }); }
  ok(await ev(`!!document.querySelector('.drawer')`), 'ledger: drawer stays open after the switch is used');
  await page.clickSel('.drawer .x', { wait: 400 });
  ok(await ev(`!document.querySelector('.drawer')`), 'ledger: Close button closes it');
  await ev(`window.__ptp.setState({recap:1500000,ptetSale:true})`);
  // every drawer, every entity: copy and no clipping
  let hdText = '';
  for (const ent of ['s', 'llp', 'c', 'sole']) {
    await ev(`window.__ptp.setState({entity:${JSON.stringify(ent)}})`); await new Promise(r => setTimeout(r, 200));
    for (const id of ['stock', 'asset', 'note', 'esop', 'crt', 'family']) {
      await clickEl(`.lg-row[data-row="${id}"]`);
      const d = await ev(`document.querySelector('.drawer').innerText`);
      hdText += ' ' + d;
      ok(d.length > 400, `ledger drawer ${ent}/${id}: ${d.length} chars`);
      { const tb = await topBlank(); await page.click(tb[0], tb[1], { wait: 250 }); }
    }
  }
  hdText += ' ' + await ev(`document.querySelector('#v-hands').innerText + ' ' + document.querySelector('#p-figs').innerText`);
  ok(!/\b(need|needs|should|recommended|fidelity|pwm)\b/i.test(hdText), 'ledger copy has none of the banned words');
  ok(/your advisor team/i.test(hdText), 'ledger copy says your advisor team');
  await ev(`window.__ptp.setState({entity:'s'})`);
  await ev(`window.__ptp.setState({state:'CA'})`); await new Promise(r => setTimeout(r, 300));
  ok(await ev(`/California/.test((document.querySelector('.lg-ref')||{}).innerText||'')`), 'ledger: California reference line');
  ok(JSON.stringify(await reach()) === JSON.stringify(['$11.0M', '$10.9M', '$11.1M', '$11.0M', '$8.8M', '$11.2M']), 'ledger: CA leaves the math unchanged');
  await ev(`window.__ptp.setState({state:'NY'})`); await new Promise(r => setTimeout(r, 300));
  ok(await ev(`/New York/.test((document.querySelector('.lg-ref')||{}).innerText||'')`), 'ledger: New York reference line');
  await ev(`window.__ptp.setState({state:'none'})`); await new Promise(r => setTimeout(r, 300));
  ok(await ev(`document.querySelector('.lg-ref').hidden`) && (await ev(`[...document.querySelectorAll('#v-hands .lg-row .lg-tax')].every(e=>!/Illinois/.test(e.innerText))`)), 'ledger: no state, no Illinois tax');
  await ev(`window.__ptp.setState({state:'IL'})`);
  // price at or below basis
  await ev(`window.__ptp.setState({price:1500000})`); await new Promise(r => setTimeout(r, 300));
  ok((await ev(`[...document.querySelectorAll('#v-hands .lg-row .lg-tax b')].map(e=>e.textContent)`)).every(v => v === '$0') && (await reach()).every(v => v === '$1.5M' || v === '$1.2M'), 'ledger: price at or below basis: every row $0 tax ' + (await reach()).join(','));
  ok(await ev(`[...document.querySelectorAll('.lg-row')].every(r=>r.querySelectorAll('.lg-bar i').length>0)`), 'ledger: bars still draw at a low price');
  // big numbers and screens
  await ev(`window.__ptp.setState({price:250000000,profit:20000000,basis:2000000,recap:1500000})`);
  const HF = `(()=>{const rows=[...document.querySelectorAll('#v-hands .lg-row *, #p-figs *')].filter(e=>e.children.length===0&&e.textContent.trim());
    const bad=[];for(const e of rows){const b=e.getBoundingClientRect();if(!b.width)continue;let a=e;
      if(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline')bad.push('wide '+e.textContent.trim().slice(0,20));
      if(b.right>innerWidth+1||b.left<-1)bad.push('off '+e.textContent.trim().slice(0,20));}
    const ts=rows.map(e=>({e,b:e.getBoundingClientRect()})).filter(x=>x.b.width>1);
    for(let i=0;i<ts.length;i++)for(let j=i+1;j<ts.length;j++){const a=ts[i].b,b=ts[j].b;
      if(a.left<b.right-2&&b.left<a.right-2&&a.top<b.bottom-2&&b.top<a.bottom-2)bad.push('overlap '+ts[i].e.textContent.trim().slice(0,14)+' x '+ts[j].e.textContent.trim().slice(0,14));}
    return bad.slice(0,6)})()`;
  for (const [w, h] of [[1720, 1440], [1920, 1430], [1920, 1030], [1366, 768], [911, 512], [1280, 720]]) {
    await page.viewport(w, h); await new Promise(r => setTimeout(r, 400));
    const bad = await ev(HF);
    ok(bad.length === 0, `ledger fits $250M at ${w}x${h} ${bad.join(' | ')}`);
  }
  await page.viewport(1720, 1440);
  await ev(`window.__ptp.setState({price:14000000,profit:900000,entity:'s',state:'IL',basis:2000000})`); await new Promise(r => setTimeout(r, 500));
  await page.screenshot('/private/tmp/claude-501/s/940340560815/scratchpad/hands-1720-v2.png');
  await ev(`window.__ptp.go('own')`);

  // ---- Before you sign, What's timely (Task 9) ----
  {
    const { readFileSync } = await import('node:fs');
    for (const f of ['js/before.js', 'js/timely.js']) {
      const src = readFileSync(join(root, f), 'utf8');
      ok(!/403,500|416,600|40,400|40,804/.test(src), `${f} has no year figures typed in`);
    }
    await ev(`window.__ptp.setState({price:14000000,profit:900000,entity:'s',state:'IL',filing:'mfj',basis:2000000,year:2026})`);
    await ev(`window.__ptp.go('before')`); await new Promise(r => setTimeout(r, 500));
    const gates = await ev(`[...document.querySelectorAll('#v-before [data-gate]')].map(e=>e.dataset.gate)`);
    ok(JSON.stringify(gates) === JSON.stringify(['years', 'loi', 'signing', 'closing', 'after']), 'before: five gates in order ' + gates.join(','));
    ok(await ev(`[...document.querySelectorAll('#v-before [data-gate]')].every(g=>g.querySelectorAll('.bf-item').length>0)`), 'before: every gate has items');
    ok(await ev(`/assignment of income/i.test(document.querySelector('#v-before').innerText)`), 'before: names assignment of income');
    ok(await ev(`[...document.querySelectorAll('#v-before a[target="_blank"]')].every(a=>/noopener/.test(a.rel))&&['every-gain','estate-tax-strategies'].every(k=>[...document.querySelectorAll('#v-before a')].some(a=>a.href.includes('devanaire02.github.io/'+k+'/')))`), 'before: capital gains guide and Estate Tax Strategies links open in a new tab');
    ok(await ev(`!!document.querySelector('#v-before [data-item="qsbs"].off')&&!document.querySelector('#v-before [data-item="freorg"].off')`), 'before: S corp: QSBS greyed, F reorganization open');
    await ev(`window.__ptp.setState({entity:'c'})`); await new Promise(r => setTimeout(r, 300));
    ok(await ev(`!document.querySelector('#v-before [data-item="qsbs"].off')&&!!document.querySelector('#v-before [data-item="freorg"].off')`), 'before: C corp: QSBS open, F reorganization greyed');
    ok(await ev(`getComputedStyle(document.querySelector('#v-before [data-item="freorg"] .bf-t')).color`) !== await ev(`getComputedStyle(document.querySelector('#v-before [data-item="qsbs"] .bf-t')).color`) && await ev(`getComputedStyle(document.querySelector('#v-before [data-item="freorg"]')).opacity`) === '1', 'before: greyed by colour, not opacity');
    await ev(`window.__ptp.setState({entity:'s'})`); await new Promise(r => setTimeout(r, 300));
    ok(await ev(`/Illinois/.test(document.querySelector('#v-before [data-item="residency"]').innerText)&&/resident/i.test(document.querySelector('#v-before [data-item="residency"]').innerText)&&/shares/.test(document.querySelector('#v-before [data-item="residency"]').innerText)&&!/should/.test(document.querySelector('#v-before [data-item="residency"]').innerText)`), 'before: Illinois residency item separates residents, shares and assets');
    // drawer from an item
    await clickEl('#v-before [data-item="cbnotice"]');
    ok(await ev(`!!document.querySelector('.drawer')&&/notice/i.test(document.querySelector('.drawer').innerText)&&/full benefit/i.test(document.querySelector('.drawer').innerText)&&/IRS/.test(document.querySelector('.drawer').innerText)`), 'before: cash balance drawer lists notice, funding to the full benefit, optional IRS determination');
    await page.click(300, 700, { wait: 300 });
    ok(await ev(`!document.querySelector('.drawer')`), 'before: outside click closes the drawer');
    await clickEl('#v-before [data-item="aoi"]');
    ok(await ev(`!!document.querySelector('.drawer')&&/binding/i.test(document.querySelector('.drawer').innerText)`), 'before: assignment-of-income drawer explains the binding deal');
    await page.click(300, 700, { wait: 300 });
    await ev(`window.__ptp.setState({state:'none'})`); await new Promise(r => setTimeout(r, 300));
    ok(await ev(`!/Illinois/.test(document.querySelector('#v-before').innerText)`), 'before: no state, no Illinois wording');
    await ev(`window.__ptp.setState({state:'IL'})`);
    let bt = await ev(`document.querySelector('#v-before').innerText+' '+document.querySelector('#p-figs').innerText`);
    ok(!/\b(need|needs|should|recommended|fidelity|pwm)\b/i.test(bt) && /your advisor team/i.test(bt), 'before: copy has none of the banned words and names your advisor team');

    for (const [w, h] of [[1720, 1440], [1920, 1430]]) {
      await page.viewport(w, h); await new Promise(r => setTimeout(r, 400));
      ok(await ev(`document.querySelector('#v-before .bf-gates').getBoundingClientRect().bottom<=innerHeight`), `before: whole gate row fits the window at ${w}x${h}`);
    }
    await page.viewport(1720, 1440);
    await ev(`window.__ptp.go('timely')`); await new Promise(r => setTimeout(r, 500));
    let tt = await ev(`document.querySelector('#v-timely').innerText+' '+document.querySelector('#p-figs').innerText`);
    ok(tt.includes('$403,500') && tt.includes('$40,400'), 'timely 2026: QBI threshold $403,500 and SALT cap $40,400 from the figures');
    ok(await ev(`document.querySelectorAll('#v-timely .tm-row').length`) >= 7, 'timely: at least seven items');
    ok(await ev(`[...document.querySelectorAll('#v-timely .tm-row')].every(r=>r.querySelector('.tm-src')&&r.querySelector('.tm-src').innerText.trim().length>10)`), 'timely: every item shows its source');
    ok(await ev(`(()=>{const q=n=>document.querySelector('#v-timely [data-item="'+n+'"] .tm-src').innerText;return q('qbi').includes('Rev. Proc. 2025-32')&&!q('qbi').includes('ILCS')&&!q('qbi').includes('Notice')&&q('plans').includes('Notice 2025-67')&&!q('plans').includes('CMS')&&!q('gift').includes('CMS')&&!q('gift').includes('SSA')&&q('salt').includes('70120')})()`), 'timely: each row cites its own source');
    ok(await ev(`/July 4, 2025/.test(document.querySelector('#v-timely').innerText)&&/50%/.test(document.querySelector('#v-timely').innerText)&&/100%/.test(document.querySelector('#v-timely').innerText)&&/104-0453/.test(document.querySelector('#v-timely').innerText)&&/bonus/i.test(document.querySelector('#v-timely').innerText)`), 'timely: QSBS tiers, Illinois P.A. 104-0453 and bonus depreciation');
    ok(await ev(`(()=>{const t=n=>document.querySelector('#v-timely [data-item="'+n+'"]').innerText;return !/permanent/i.test(t('ilpte'))&&/end date/.test(t('ilpte'))&&/104-0468/.test(t('ilpte'))&&/Illinois adds the federally excluded gain back/.test(t('qsbs'))&&/4\.95%/.test(t('qsbs'))})()`), 'timely: Illinois election open each year (not permanent); Illinois adds QSBS gain back');
    await ev(`window.__ptp.setState({year:2027})`); await new Promise(r => setTimeout(r, 400));
    tt = await ev(`document.querySelector('#v-timely').innerText+' '+document.querySelector('#p-figs').innerText`);
    ok(tt.includes('$416,600') && tt.includes('$40,804') , 'timely 2027: $416,600 and $40,804');
    ok(/was \$40,400/.test(tt), 'timely 2027: shows last year for comparison');
    await ev(`window.__ptp.setState({year:2026,filing:'single'})`); await new Promise(r => setTimeout(r, 400));
    ok((await ev(`document.querySelector('#v-timely').innerText`)).includes('$201,750'), 'timely: single filer shows the single threshold');
    await ev(`window.__ptp.setState({filing:'mfj'})`);
    ok(await ev(`[...document.querySelectorAll('#v-timely a[target="_blank"]')].every(a=>/noopener/.test(a.rel))&&['limits-and-levers','every-gain','estate-tax-strategies'].every(k=>[...document.querySelectorAll('#v-timely a')].some(a=>a.href.includes('devanaire02.github.io/'+k+'/')))`), 'timely: sibling links open in a new tab');
    tt = await ev(`document.querySelector('#v-timely').innerText+' '+document.querySelector('#p-figs').innerText`);
    ok(!/\b(need|needs|should|recommended|fidelity|pwm)\b/i.test(tt) && /your advisor team/i.test(tt), 'timely: copy has none of the banned words and names your advisor team');
    // pictures: text never sits on hatch; everything fits
    for (const v of ['before', 'timely']) {
      await ev(`window.__ptp.go(${JSON.stringify(v)})`);
      ok(await ev(`[...document.querySelectorAll('#v-${v} *')].filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&/repeating/.test(getComputedStyle(e).backgroundImage)).length===0`), `${v}: no text over hatch lines`);
      for (const [w, h] of [[1720, 1440], [1920, 1430], [1920, 1030], [1366, 768]]) {
        await page.viewport(w, h); await new Promise(r => setTimeout(r, 400));
        const bad = await ev(`[...document.querySelectorAll('#v-${v} *')].filter(e=>e.children.length===0&&e.textContent.trim()).filter(e=>{const b=e.getBoundingClientRect();return b.width&&(b.right>innerWidth+1||b.left<-1||(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'))}).map(e=>e.textContent.trim().slice(0,24))`);
        ok(bad.length === 0, `${v} fits at ${w}x${h} ${bad.slice(0, 3).join(' | ')}`);
        const ov = await ev(`(()=>{const r=[...document.querySelectorAll('#v-${v} *')].filter(e=>e.children.length===0&&e.textContent.trim()).map(e=>({e,b:e.getBoundingClientRect()})).filter(x=>x.b.width>1&&x.b.height>1);const o=[];for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const a=r[i].b,b=r[j].b;if(a.left<b.right-2&&b.left<a.right-2&&a.top<b.bottom-2&&b.top<a.bottom-2)o.push(r[i].e.textContent.trim().slice(0,14)+' x '+r[j].e.textContent.trim().slice(0,14))}return o.slice(0,4)})()`);
        ok(ov.length === 0, `${v} no text overlap at ${w}x${h} ${ov.join(' | ')}`);
      }
      await page.viewport(1720, 1440); await new Promise(r => setTimeout(r, 400));
      await page.screenshot(`/private/tmp/claude-501/s/940340560815/scratchpad/${v}-1720-v2.png`);
    }
    await ev(`window.__ptp.go('own')`);
  }

  const allowed = new Set([...FIG_URLS, ...BIZ_URLS]);
  const bad = page.requests.filter(u => !u.startsWith(srv.url) && !u.startsWith('data:') && !allowed.has(u));
  ok(bad.length === 0, 'only same-origin plus figures URLs ' + bad.join(' '));
  const errs = page.errors.filter(m => !/Failed to load resource/i.test(m));
  ok(errs.length === 0, 'no console errors ' + errs.join(' | '));

  const y0 = await ev(`window.__ptp.state.year`);
  ok(y0 === 2026, 'default year 2026 (' + y0 + ')');
  const pt = await ev(`(()=>{const b=document.querySelector('#years [data-year="2027"]').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);
  await page.click(pt[0], pt[1], { wait: 300 });
  ok(await ev(`window.__ptp.state.year`) === 2027, 'real click on 2027 sets state.year');

  // sources drawer: opens, outside click closes
  await page.clickSel('#sources');
  ok(await ev(`!!document.querySelector('.drawer') && document.querySelector('.drawer').textContent.includes('2027')`), 'sources drawer opens with year');
  ok(await ev(`(()=>{const t=document.querySelector('.drawer').textContent;return /materially participate/.test(t)&&(window.__ptp.state.works&&window.__ptp.state.entity!=='c'?/does not apply/.test(t):!/does not apply/.test(t))})()`), 'sources drawer: the 3.8% tax line follows the inputs');
  await page.click(300, 700, { wait: 300 });
  ok(await ev(`!document.querySelector('.drawer')`), 'outside click closes drawer');

  // typing in a money field with real mouse and keys
  await ev(`window.__ptp.setState({price:14000000})`);
  ok(await ev(`document.querySelector('#in-price').value`) === '$14,000,000', 'price field shows full dollars');
  await tripleClick('#in-price');
  await page.type('15,500,000');
  await page.clickSel('#in-profit');
  ok(await ev(`window.__ptp.state.price`) === 15500000, 'typed 15,500,000 -> 15500000');
  await tripleClick('#in-price'); await page.type('2.5m');
  await page.clickSel('#in-profit');
  ok(await ev(`window.__ptp.state.price`) === 2500000, 'typed 2.5m -> 2500000');

  // fit: panel numbers don't overflow with huge price
  await ev(`window.__ptp.setState({price:250000000,profit:20000000})`);
  for (const [w, h] of [[1366, 768], [1720, 1440]]) {
    await page.viewport(w, h);
    const over = await ev(`[...document.querySelectorAll('.panel *')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow!=='visible'||e.getBoundingClientRect().right>document.querySelector('.panel').getBoundingClientRect().right+1).length`);
    ok(over === 0, `panel fits at ${w}x${h}`);
  }
  await page.screenshot(join(root, '.superpowers/sdd/2026-12-20-plan/task-5-shot.png'));
  }

  // ---- Present mode (task 10) ----
  const SHOTS = '/private/tmp/claude-501/s/940340560815/scratchpad/';
  await page.viewport(1720, 1440);
  await page.goto(srv.url + '/index.html');
  await new Promise(r => setTimeout(r, 1200));
  const P = () => ev(`(()=>{const p=window.__ptp&&window.__ptp.present;return p?p.info():null})()`);
  const settle = async () => { for (let i = 0; i < 60; i++) { const p = await P(); if (p && !p.busy) return p; await new Promise(r => setTimeout(r, 50)); } return P(); };
  const press = async (k, o = {}) => { const b0 = await P(); await page.key(k, { wait: 0, ...o }); await new Promise(r => setTimeout(r, 60)); // the key event can land a moment after dispatch returns
    let q = await settle(); for (let i = 0; i < 30 && q.beat === b0.beat && q.full === b0.full && q.active === b0.active && !o.same; i++) { await new Promise(r => setTimeout(r, 60)); q = await settle(); } return q; };
  const vis = sel => ev(`[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>getComputedStyle(e).opacity==='1'&&!e.classList.contains('pv-hide')).length`);
  await page.clickSel('#present', { wait: 600 });
  let p = await settle();
  ok(p && p.active && p.beat === 0 && p.count > 15, 'Present button starts Present: beat 1 of ' + (p && p.count));
  ok(await ev(`document.body.classList.contains('present')&&getComputedStyle(document.querySelector('#pbar')).display!=='none'&&getComputedStyle(document.querySelector('#tabs')).display==='none'`), 'bottom bar shown, tabs hidden');
  ok(/1 \/ \d+/.test(await ev(`document.querySelector('#pb-count').textContent`)), 'counter text');
  ok(/\$900,000/.test(await ev(`document.querySelector('#pb-cap').textContent`)), 'caption 1 uses the live profit');
  ok(await ev(`getComputedStyle(document.querySelector('#v-opening .door.r .hd')).opacity`) === '0' && await ev(`getComputedStyle(document.querySelector('#v-opening .door.l .hd')).opacity`) === '1', 'beat 1: own door only');
  p = await press(' ');
  ok(p.beat === 1 && await ev(`getComputedStyle(document.querySelector('#v-opening .door.r .hd')).opacity`) === '1', 'Space: changes-hands door appears');
  ok(/\$14\.0M/.test(await ev(`document.querySelector('#pb-cap').textContent`)), 'caption 2 uses the live price');
  p = await press('PageDown');
  ok(p.beat === 2 && await ev(`document.body.dataset.tab`) === 'own' && await ev(`window.__ptp.state.ownSub`) === 'plans', 'PageDown: Which plan fits');
  const nFl = await ev(`document.querySelectorAll('#ow-bld .floor').length`);
  ok(nFl >= 5 && await vis('#ow-bld .floor') === 1, `first floor only (of ${nFl})`);
  p = await press('ArrowRight');
  ok(p.beat === 3 && await vis('#ow-bld .floor') === 2, 'floors build one by one');
  await page.screenshot(SHOTS + 'present-floors.png');
  p = await press('ArrowLeft');
  ok(p.beat === 2 && await vis('#ow-bld .floor') === 1, 'ArrowLeft goes back one floor');
  p = await press('PageUp'); p = await settle();
  ok(p.beat === 1 && await ev(`document.body.dataset.tab`) === 'opening', 'PageUp back across to the opening');
  p = await press('PageUp');
  ok(p.beat === 0, 'back to beat 1');
  // double press within 50 ms advances one beat
  await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowRight', windowsVirtualKeyCode: 39, code: 'ArrowRight' });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', windowsVirtualKeyCode: 39, code: 'ArrowRight' });
  await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowRight', windowsVirtualKeyCode: 39, code: 'ArrowRight' });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', windowsVirtualKeyCode: 39, code: 'ArrowRight' });
  p = await settle();
  ok(p.beat === 1, 'two arrows within 50 ms advance only one beat (beat ' + (p.beat + 1) + ')');
  // walk every beat; bar never covers content at both sizes
  for (const [w, h] of [[1720, 1440], [1366, 768]]) {
    await page.viewport(w, h);
    await ev(`window.__ptp.present.jump(0)`); await settle();
    let n = (await P()).count, bad = [];
    for (let i = 0; i < n; i++) {
      const r = await ev(`(()=>{const b=document.querySelector('#pbar').getBoundingClientRect(),m=document.querySelector('main');
        const el=[...document.querySelectorAll('.view:not([hidden]) *')].filter(e=>{const s=getComputedStyle(e);return s.display!=='none'&&e.getBoundingClientRect().height>0&&!e.closest('.pv-hide')&&s.opacity!=='0'&&!e.closest('[hidden]')});
        const low=Math.max(0,...el.map(e=>e.getBoundingClientRect().bottom));
        return {low,bar:b.top,scroll:m.scrollHeight-m.clientHeight,top:m.scrollTop}})()`);
      if (r.low > r.bar + 1 || r.scroll > 2) bad.push(i + ':' + JSON.stringify(r));
      if (i < n - 1) { const q = await press('ArrowRight'); if (q.beat !== i + 1) console.log('DROP', i, JSON.stringify(q)); }
    }
    ok(bad.length === 0, `bar does not cover content at ${w}x${h} ${bad.slice(0, 2).join(' ')}`);
    p = await P();
    ok(p.beat === n - 1 && p.beat > 15, `walked to the last beat (${p.beat + 1}/${n}) at ${w}x${h}`);
    ok(await ev(`document.body.dataset.tab`) === 'before' && await vis('#v-before [data-gate]') === 5, 'last beat: all five gates');
  }
  await page.viewport(1720, 1440);
  // ledger mid-way and the screenshots
  await ev(`window.__ptp.present.jump(window.__ptp.present.info().count-1-5-2)`); await settle();
  p = await P();
  ok(await ev(`document.body.dataset.tab`) === 'hands', 'jumped into the ledger');
  const rowsNow = await vis('#v-hands .lg-row');
  ok(rowsNow >= 1 && rowsNow < 6 && await ev(`getComputedStyle(document.querySelector('#v-hands .lg-row[data-row="stock"]')).opacity`) === '1', `ledger rows one at a time, stock first (${rowsNow} of 6)`);
  await page.screenshot(SHOTS + 'present-ledger.png');
  // F = full view, then Esc leaves
  await press('f');
  ok(await vis('#v-hands .lg-row') === 6 && (await P()).full, 'F shows all six rows');
  await ev(`window.__ptp.present.jump(2)`); await settle();   // full view stays on while jumping
  ok(await vis('#ow-bld .floor') === await ev(`document.querySelectorAll('#ow-bld .floor').length`), 'F shows every floor');
  await press('Escape');
  p = await P();
  ok(!p.active && await ev(`!document.body.classList.contains('present')&&document.querySelectorAll('.pv-hide,[data-pv]').length===0`), 'Esc leaves Present, nothing left hidden');
  ok(await ev(`document.body.dataset.tab`) === 'opening' && await ev(`getComputedStyle(document.querySelector('#tabs')).display`) !== 'none', 'Esc returns to the tab view');
  // mouse: Present then a real click on the page advances; Next button works
  await page.clickSel('#present', { wait: 600 }); await settle();
  await page.clickSel('#v-opening .door.l h1', { wait: 150 }); p = await settle();
  ok(p.beat === 1, 'a real click on the page advances one beat');
  await page.clickSel('#pb-next', { wait: 150 }); p = await settle();
  ok(p.beat === 2, 'Next button advances');
  await page.clickSel('#pb-back', { wait: 150 }); p = await settle();
  ok(p.beat === 1, 'Back button goes back');
  await page.clickSel('#pb-exit', { wait: 300 });
  ok(!(await P()).active, 'Exit button leaves');
  await page.screenshot(SHOTS + 'present-tabview.png');
  await page.clickSel('#present', { wait: 600 }); await settle();
  await page.screenshot(SHOTS + 'present-beat1.png');
  await press('Escape');
  // Esc / Exit in the middle of a tab-change fade leaves nothing behind
  const edges = (await P()).edges;
  ok(edges.length === 3 && edges[0] === 1, 'tab-changing beats found from the beat list: ' + edges);
  for (const at of edges) {
    await page.clickSel('#present', { wait: 300 }); await settle();
    await ev(`window.__ptp.present.jump(${at})`); await settle();
    await page.key('ArrowRight', { wait: 0 });
    await new Promise(r => setTimeout(r, 100));
    await page.key('Escape', { wait: 900 });
    ok(await ev(`!document.body.classList.contains('present')&&document.querySelectorAll('.pv-hide,[data-pv],.pv-out').length===0&&document.body.dataset.tab==='opening'&&!window.__ptp.present.info().active`), `Esc 100 ms into a step from beat ${at + 1} leaves a clean tab view`);
  }
  await page.clickSel('#present', { wait: 300 }); await settle();
  await press('ArrowRight'); await page.clickSel('#pb-exit', { wait: 50 }); await page.clickSel('#present', { wait: 900 });
  p = await settle();
  ok(p.active && p.beat === 0 && await ev(`document.querySelector('main').scrollTop===0&&getComputedStyle(document.querySelector('#v-opening .door.r .hd')).opacity==='0'`), 'Exit then Present again starts cleanly at beat 1');
  await press('Escape');
  // reduced motion: no running animations, steps are instant
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await page.clickSel('#present', { wait: 100 });
  let anim = 0, t0 = Date.now();
  for (let i = 0; i < 14; i++) { await page.key('ArrowRight', { wait: 0 }); anim += await ev(`document.getAnimations().filter(a=>a.playState==='running'||a.transitionProperty).length`); }
  ok((await P()).beat === 14 && anim === 0 && !(await P()).busy, 'reduced motion: 14 instant steps, no running animations or transitions');
  await press('Escape');
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  // home: seal and wordmark go to this tool's opening, leave Present, keep inputs
  await ev(`window.__ptp.setState({profit:1234567}); window.__ptp.go('hands')`);
  await page.clickSel('#present', { wait: 600 }); await settle();
  await page.key('ArrowRight', { wait: 300 }); await settle();
  const hb = await ev(`(()=>{const b=document.querySelector('#home .word').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);
  await page.click(hb[0], hb[1], { wait: 800 }); await settle();
  const home = await ev(`({tab:window.__ptp.state.tab, profit:window.__ptp.state.profit, present:document.body.classList.contains('present'), stray:document.querySelectorAll('.pv-hide,[data-pv]').length, top:document.querySelector('main').scrollTop, hash:location.hash, cur:getComputedStyle(document.querySelector('#home')).cursor, label:document.querySelector('#home').getAttribute('aria-label'), tag:document.querySelector('#home').tagName})`);
  ok(home.tab === 'opening' && !home.present && home.stray === 0 && home.top === 0 && home.hash === '#opening', 'real click on wordmark during Present: opening, Present off, at top ' + JSON.stringify(home));
  ok(home.profit === 1234567, 'home keeps the inputs');
  ok(home.tag === 'A' && home.label === 'Back to the start' && home.cur === 'pointer', 'home is a labelled link with a pointer');
  await ev(`window.__ptp.go('before')`);
  const sb = await ev(`(()=>{const b=document.querySelector('#seal').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`);
  await page.click(sb[0], sb[1], { wait: 600 });
  ok(await ev(`window.__ptp.state.tab`) === 'opening', 'real click on seal goes to the opening');
  await ev(`window.__ptp.setState({profit:900000})`);
  ok(page.errors.length === 0, 'no page errors during Present ' + page.errors.slice(0, 2).join('|'));
} finally {
  await page.close(); await br.close(); await srv.close();
}
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
