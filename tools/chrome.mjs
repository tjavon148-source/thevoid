// Drives a hidden Chrome with a throwaway profile and no internet. Only made-up data goes in.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch() {
  const dir = mkdtempSync(join(tmpdir(), 'void-site-'));
  const p = spawn(CHROME, ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${join(dir, 'profile')}`, '--no-first-run', '--no-default-browser-check',
    '--disable-sync', '--disable-component-update', '--disable-background-networking', '--window-size=1366,850', 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  let id = 0, buf = ''; const wait = new Map(), on = new Set();
  p.stdio[4].setEncoding('utf8');
  p.stdio[4].on('data', (d) => {
    buf += d; const parts = buf.split('\0'); buf = parts.pop();
    for (const x of parts) { const m = JSON.parse(x); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.no(new Error(`${w.method}: ${m.error.message}`)) : w.ok(m.result); } else for (const f of on) f(m); }
  });
  p.stdio[3].on('error', () => {});
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const n = ++id; wait.set(n, { ok, no, method }); p.stdio[3].write(`${JSON.stringify({ id: n, method, params, sessionId })}\0`); });

  async function open(url, { serve } = {}) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const errors = [], S = (m, a) => send(m, a, sessionId);
    on.add((m) => {
      if (m.sessionId !== sessionId) return;
      if (m.method === 'Runtime.exceptionThrown') errors.push((m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).split('\n')[0]);
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value || a.description || '').join(' ').split('\n')[0]);
      if (serve && m.method === 'Fetch.requestPaused') S('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'text/html' }], body: Buffer.from(serve).toString('base64') }).catch(() => {});
    });
    await Promise.all([S('Runtime.enable'), S('Page.enable'), serve ? S('Fetch.enable', { patterns: [{ urlPattern: '*://*.tradingview.com/*' }] }) : null]);
    const page = {
      errors, cdp: S, close: () => send('Target.closeTarget', { targetId }).catch(() => {}), goto: (u) => S('Page.navigate', { url: u }), reload: () => S('Page.reload'),
      /** Runs an async function in the page and returns what it returns. */
      async run(fn, ...args) {
        const r = await S('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
        return r.result.value;
      },
      async until(fn, what, ms = 12000, ...args) {
        const end = Date.now() + ms;
        for (;;) { const v = await page.run(fn, ...args).catch(() => null); if (v) return v; if (Date.now() > end) throw new Error(`Waited too long for: ${what}`); await sleep(80); }
      },
      async shot(file) { const { data } = await S('Page.captureScreenshot', { format: 'png' }); writeFileSync(file, Buffer.from(data, 'base64')); },
    };
    await page.goto(url);
    return page;
  }
  return {
    dir, open, on: (f) => on.add(f),
    /** Closes this Chrome only (the process started above) and removes its own temp folder. */
    async close() {
      const gone = new Promise((r) => p.once('exit', r)); send('Browser.close').catch(() => {});
      await Promise.race([gone, sleep(4000).then(() => p.kill())]); await gone;
      for (let i = 0; i < 10; i++) { try { rmSync(dir, { recursive: true, force: true }); return; } catch { await sleep(200); } }
    },
  };
}
