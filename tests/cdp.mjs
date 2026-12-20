// A small Chrome DevTools Protocol driver: headless Chrome, no packages to install.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function launch({ headless = true } = {}) {
  const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'fwsm-chrome-'));
  const port = 9300 + Math.floor(Math.random() * 600);
  const args = [`--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check',
    '--hide-scrollbars', '--mute-audio', '--disable-background-networking', '--disable-component-update',
    '--disable-sync', '--metrics-recording-only', '--disable-default-apps', '--font-render-hinting=none'];
  if (headless) args.push('--headless=new');
  const proc = spawn(CHROME, [...args, 'about:blank'], { stdio: 'ignore' });
  let ver = null;
  for (let i = 0; i < 100 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch { await sleep(100); } }
  if (!ver) { proc.kill(); throw new Error('Chrome did not start'); }
  const browser = {
    port,
    async newPage() {
      const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
      return Page.connect(t.webSocketDebuggerUrl, t.id, port);
    },
    async close() { proc.kill(); await sleep(200); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }
  };
  return browser;
}

class Page {
  static async connect(url, id, port) {
    const ws = new WebSocket(url);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const p = new Page(ws, id, port);
    await p.send('Page.enable'); await p.send('Runtime.enable'); await p.send('Network.enable');
    return p;
  }
  constructor(ws, id, port) {
    this.ws = ws; this.id = id; this.port = port; this.seq = 0; this.pending = new Map(); this.handlers = {};
    this.requests = []; this.errors = []; this.logs = [];
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) { const { res, rej } = this.pending.get(m.id); this.pending.delete(m.id); m.error ? rej(new Error(m.error.message + (m.error.data ? ': ' + m.error.data : ''))) : res(m.result); return; }
      if (m.method) (this.handlers[m.method] || []).forEach(f => f(m.params));
    };
    this.on('Network.requestWillBeSent', p => this.requests.push(p.request.url));
    this.on('Runtime.exceptionThrown', p => this.errors.push((p.exceptionDetails.exception && p.exceptionDetails.exception.description) || p.exceptionDetails.text));
    this.on('Runtime.consoleAPICalled', p => { const t = p.args.map(a => a.value ?? a.description ?? '').join(' '); (p.type === 'error' ? this.errors : this.logs).push(t); });
  }
  on(ev, f) { (this.handlers[ev] = this.handlers[ev] || []).push(f); }
  once(ev) { return new Promise(res => { const f = p => { this.handlers[ev] = this.handlers[ev].filter(x => x !== f); res(p); }; this.on(ev, f); }); }
  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((res, rej) => { this.pending.set(id, { res, rej }); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  async offline() { await this.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); }
  async viewport(width, height, dpr = 1) { await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile: false }); await sleep(250); }
  async goto(url) { const l = this.once('Page.loadEventFired'); await this.send('Page.navigate', { url }); await l; }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true });
    if (r.exceptionDetails) throw new Error('eval: ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text));
    return r.result.value;
  }
  async screenshot(file, opts = {}) { const r = await this.send('Page.captureScreenshot', { format: 'png', ...opts }); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); return file; }
  async pdf(file, opts = {}) { const r = await this.send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, ...opts }); const buf = Buffer.from(r.data, 'base64'); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, buf); return buf; }
  async key(key, opts = {}) {
    const K = { Enter: [13, '\r'], Escape: [27, ''], Tab: [9, ''], ArrowRight: [39, ''], ArrowLeft: [37, ''], ArrowDown: [40, ''], ArrowUp: [38, ''], ' ': [32, ' '], Home: [36, ''], End: [35, ''], PageDown: [34, ''], PageUp: [33, ''], Backspace: [8, ''] };
    const [code, text] = K[key] || [key.toUpperCase().charCodeAt(0), key];
    const mod = (opts.shift ? 8 : 0) | (opts.ctrl ? 2 : 0) | (opts.meta ? 4 : 0) | (opts.alt ? 1 : 0);
    const base = { key, windowsVirtualKeyCode: code, nativeVirtualKeyCode: code, modifiers: mod, code: key.length === 1 ? 'Key' + key.toUpperCase() : key };
    await this.send('Input.dispatchKeyEvent', { type: text && !mod ? 'keyDown' : 'rawKeyDown', text: mod ? undefined : text || undefined, ...base });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
    await sleep(opts.wait ?? 120);
  }
  async type(s) { for (const ch of s) await this.send('Input.insertText', { text: ch }); await sleep(60); }
  async click(x, y, opts = {}) {
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await this.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: opts.count || 1 });
    await sleep(opts.wait ?? 150);
  }
  async clickSel(sel, opts = {}) {
    const r = await this.eval(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({block:'nearest'}); const b = e.getBoundingClientRect(); return [b.x + b.width/2, b.y + b.height/2]; })()`);
    if (!r) throw new Error('no element ' + sel);
    await this.click(r[0], r[1], opts);
  }
  async close() { try { await fetch(`http://127.0.0.1:${this.port}/json/close/${this.id}`); } catch {} try { this.ws.close(); } catch {} }
}

export { sleep };
