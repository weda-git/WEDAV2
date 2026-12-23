// Sonda R2-03: mide, al final del scroll de «Regalos individuales» en celu, dónde queda el último control respecto de la barra de abajo.
import { chromium } from '@playwright/test';
import { Actor } from '../../motor/actor.mjs';
import { registro, onboarding } from '../../motor/escenarios.mjs';
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const perfil = { exp: 4, lectura: 'nada', ppm: 300, cpm: 300, paciencia: 99999, errores: 0, intencion: 'alta', dispositivo: 'desktop', red: 'wifi', fecha: 200, objetivo: 'publicar', precio: 2 };
const ctx = await b.newContext({ baseURL: 'http://127.0.0.1:8095', locale: 'es-AR', viewport: { width: 375, height: 700 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage(); const a = new Actor({ page, perfil, rng: Math.random, run: { id: 'sb', pantallas: [] }, dirCapturas: null });
await registro(a, { email: `sb${Date.now().toString(36)}@weda-audit.test`, password: 'Prueba2026Aa' }, {}); await onboarding(a, {});
await page.goto('/panel/regalos?tab=catalogo'); await page.locator('#pn-side-nav').waitFor({ state: 'attached', timeout: 30000 }); await page.waitForTimeout(1500);
await page.getByRole('button', { name: 'Regalos individuales' }).click(); await page.waitForTimeout(1000);
const d = await page.evaluate(async () => {
  const se = document.scrollingElement; window.scrollTo({ top: 1e6, behavior: 'instant' }); await new Promise(r => setTimeout(r, 400));
  const nav = document.querySelector('#pn-side-nav').getBoundingClientRect();
  const btns = [...document.querySelectorAll('.cr-list button')]; const last = btns.at(-1).getBoundingClientRect();
  const chain = []; let el = document.querySelector('.cr-list');
  while (el) { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); chain.push(`${el.tagName}.${(el.className || '').toString().split(' ').slice(0, 2).join('.')} bottom=${Math.round(r.bottom)} h=${Math.round(r.height)} pb=${cs.paddingBottom} mb=${cs.marginBottom} ov=${cs.overflowY} pos=${cs.position}`); el = el.parentElement; }
  return { scrollTop: se.scrollTop, scrollHeight: se.scrollHeight, inner: innerHeight, vv: visualViewport.height, navTop: nav.top, navBottom: nav.bottom, lastTop: last.top, lastBottom: last.bottom, chain };
});
console.log(JSON.stringify(d, null, 1));
await page.screenshot({ path: '/private/tmp/claude-501/s/939673573633/scratchpad/probe/barra.png' });
await b.close();
