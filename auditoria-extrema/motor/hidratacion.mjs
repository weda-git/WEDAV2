import { chromium } from '@playwright/test';
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const NETS = { wifi: null, '4g': { latency: 70, downloadThroughput: 9*1024*1024/8, uploadThroughput: 3*1024*1024/8 }, '3g': { latency: 300, downloadThroughput: 1.6*1024*1024/8, uploadThroughput: 750*1024/8 } };
const out = {};
for (const [n, cond] of Object.entries(NETS)) for (let k = 0; k < 3; k++) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  if (cond) { const c = await ctx.newCDPSession(p); await c.send('Network.emulateNetworkConditions', { offline: false, ...cond }); }
  const t0 = Date.now();
  await p.goto('http://127.0.0.1:8095/?cuenta=crear', { waitUntil: 'commit' });
  await p.getByPlaceholder('Correo electrónico').waitFor();
  const visible = Date.now() - t0;
  await p.waitForFunction(() => { const b = [...document.querySelectorAll('button[type=submit]')].find(x => /Registrarme/.test(x.textContent)); return b && !b.disabled; }, null, { timeout: 120000 }).catch(() => {});
  const hidr = Date.now() - t0;
  const kb = await p.evaluate(() => Math.round(performance.getEntriesByType('resource').filter(r => r.initiatorType === 'script' || r.name.endsWith('.js')).reduce((s, r) => s + (r.transferSize || 0), 0) / 1024));
  (out[n] ??= []).push({ formularioVisibleMs: visible, interactivoMs: hidr, jsKB: kb });
  await ctx.close();
}
console.log(JSON.stringify(out));
await b.close();
