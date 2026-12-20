// Print and figures-blocked checks: node tests/print-check.mjs [pdf-path]
// Print: two pages (opening + ledger), nothing moving, no top-bar buttons, no drawer or Present bar, footer and sources present.
// Figures blocked: all four figure URLs blocked (or 404, or junk), the page opens on its built-in figures, no console errors, no visible error text, the year switch works.
import { launch, sleep } from './cdp.mjs';
import { serve } from './serve.mjs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { FIG_URLS, BIZ_URLS } from '../js/figures.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.argv[2] || '/private/tmp/claude-501/s/940340560815/scratchpad/print.pdf';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const URLS = [...FIG_URLS, ...BIZ_URLS];

const srv = await serve(root);
const br = await launch();
try {
  // ---- figures blocked, three ways ----
  for (const mode of ['blocked', '404', 'junk']) {
    const page = await br.newPage();
    try {
      await page.viewport(1720, 1440);
      if (mode === 'blocked') await page.send('Network.setBlockedURLs', { urls: URLS });
      else {
        await page.send('Fetch.enable', { patterns: URLS.map(urlPattern => ({ urlPattern })) });
        page.on('Fetch.requestPaused', p => page.send('Fetch.fulfillRequest', mode === '404'
          ? { requestId: p.requestId, responseCode: 404, body: Buffer.from('Not found').toString('base64') }
          : { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: '*' }], body: Buffer.from('{"years":{"2026":{"source":"<script>","lastVerified":"x"}}}').toString('base64') }).catch(() => {}));
      }
      await page.goto(srv.url + '/index.html');
      await sleep(1200);
      const ev = e => page.eval(e);
      const errs = page.errors.filter(m => !/Failed to load resource/i.test(m));
      ok(errs.length === 0, `figures ${mode}: no console errors ${errs.join(' | ')}`);
      const txt = await ev(`document.body.innerText`);
      ok(!/\b(error|failed|unable|couldn.?t|offline|blocked|try again|network|undefined|NaN)\b/i.test(txt), `figures ${mode}: no visible error text`);
      ok(await ev(`document.querySelector('#foot-src').textContent.includes('checked')&&window.__ptp.state.year===2026`), `figures ${mode}: built-in figures and checked date shown`);
      ok(/\$900,000/.test(txt) && /\$14\.0M/.test(txt), `figures ${mode}: opening shows the default client`);
      await page.clickSel('#years [data-year="2027"]', { wait: 300 });
      ok(await ev(`window.__ptp.state.year`) === 2027 && /2027/.test(await ev(`document.querySelector('#foot-src').textContent`)), `figures ${mode}: year switch works`);
      for (const t of ['own', 'hands', 'before', 'timely']) {
        await ev(`window.__ptp.go('${t}')`); await sleep(120);
        ok(await ev(`document.querySelector('.view:not([hidden])').innerText.length`) > 300, `figures ${mode}: ${t} renders`);
      }
      const errs2 = page.errors.filter(m => !/Failed to load resource/i.test(m));
      ok(errs2.length === 0, `figures ${mode}: still no console errors after every tab ${errs2.join(' | ')}`);
      const stray = page.requests.filter(u => !u.startsWith(srv.url) && !u.startsWith('data:') && !URLS.includes(u));
      ok(stray.length === 0, `figures ${mode}: no requests beyond the figure URLs ${stray.join(' ')}`);
    } finally { await page.close(); }
  }

  // ---- print ----
  const page = await br.newPage();
  try {
    await page.viewport(1720, 1440);
    await page.send('Network.setBlockedURLs', { urls: URLS });
    await page.goto(srv.url + '/index.html'); await sleep(900);
    await page.send('Emulation.setEmulatedMedia', { media: 'print' });
    await page.eval(`window.dispatchEvent(new Event('beforeprint'))`); await sleep(300);
    const info = await page.eval(`(()=>{const vis=s=>{const e=document.querySelector(s);return !!e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>0};
      const anim=document.getAnimations().filter(a=>a.playState==='running').length;
      const moving=[...document.querySelectorAll('*')].filter(e=>{const c=getComputedStyle(e);return (c.animationName!=='none'&&parseFloat(c.animationDuration)>0)||parseFloat(c.transitionDuration)>0}).length;
      const btns=[...document.querySelectorAll('.top button,.tabs button,.tools button')].filter(b=>getComputedStyle(b).display!=='none'&&b.getBoundingClientRect().height>0).length;
      return {opening:vis('#v-opening'),hands:vis('#v-hands'),own:vis('#v-own'),before:vis('#v-before'),timely:vis('#v-timely'),panel:vis('.panel'),tabs:vis('#tabs'),pbar:vis('#pbar'),drawer:vis('.drawer'),brand:vis('.brand'),bar:vis('.bar'),anim,moving,btns,
        bg:getComputedStyle(document.body).backgroundColor,foot:document.querySelector('.bar').innerText,wide:document.documentElement.scrollWidth>innerWidth+1}})()`);
    ok(info.opening && info.hands && !info.own && !info.before && !info.timely, 'print: shows the opening and the ledger only');
    ok(!info.panel && !info.tabs && !info.pbar && !info.drawer && info.btns === 0, 'print: no panel, tabs, Present bar, drawer or top-bar buttons');
    ok(info.brand && info.bar, 'print: wordmark and footer shown');
    ok(info.anim === 0 && info.moving === 0, `print: still, no animations or transitions (${info.anim} running, ${info.moving} with a duration)`);
    ok(info.bg === 'rgb(255, 255, 255)', 'print: white paper ' + info.bg);
    ok(/Educational illustration · Not tax or investment advice · 2026/.test(info.foot) && /Figures: .*checked/.test(info.foot), 'print: footer text and figure sources present');
    const buf = await page.pdf(OUT, { landscape: true, paperWidth: 11, paperHeight: 8.5, preferCSSPageSize: true });
    const pages = (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    ok(pages === 2, `print: PDF has two pages (${pages})`);
    const text = execFileSync('pdftotext', ['-layout', OUT, '-'], { encoding: 'utf8' });
    const pg = text.split('\f');
    ok(/Where this year.s profit goes/.test(pg[0]) && /What a sale price leaves you/.test(pg[0]), 'print: page 1 is the opening');
    ok(/What each one leaves you/.test(pg[1] || '') && /Educational illustration/.test(pg[1] || ''), 'print: page 2 is the ledger and carries the footer');
    ok(/Figures: /.test(text) && /checked/.test(text), 'print: sources line in the PDF');
    ok(!/\bPresent\b|\bSources\b(?!,)/.test(text.replace(/Sources, \d{4}/g, '')), 'print: no Present or Sources button text in the PDF');
    ok(/A\.?A\.?I\.?RESEARCHINTELLIGENCE/i.test(text.replace(/\s+/g, '')), 'print: A.A.I. wordmark in the PDF');
    // after printing, the open tab is back
    await page.eval(`window.dispatchEvent(new Event('afterprint'))`);
    ok(await page.eval(`document.querySelector('#v-opening').innerText.length`) > 100, 'print: the open tab is intact afterwards');
    ok(page.errors.length === 0, 'print: no page errors ' + page.errors.join('|'));
  } finally { await page.close(); }
} finally { await br.close(); await srv.close(); }
console.log(fails ? `${fails} FAILED` : 'ALL PASSED');
process.exit(fails ? 1 : 0);
