// Verificación puntual: posición de la hoja de edición de secciones en compu y celular (servidor de auditoría).
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
const pool = readFileSync('auditoria-extrema/resultados/pool.jsonl', 'utf8').trim().split('\n').map(l => JSON.parse(l));
const c = pool[0];
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
for (const vp of [{ width: 1280, height: 800 }, { width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  const ctx = await b.newContext({ baseURL: 'http://127.0.0.1:8095', viewport: vp });
  await ctx.request.post('/api/auth/login', { data: { email: c.email, password: c.password }, headers: { origin: 'http://127.0.0.1:8095' } });
  const p = await ctx.newPage();
  await p.goto('/panel/sitio', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: /^Editar Eventos/ }).click();
  await p.waitForTimeout(1200);
  const r = await p.getByRole('dialog').evaluate(d => { const b = d.getBoundingClientRect(); const s = getComputedStyle(d); return { top: Math.round(b.top), left: Math.round(b.left), w: Math.round(b.width), h: Math.round(b.height), transform: s.transform, translate: s.translate }; });
  console.log(vp.width, JSON.stringify(r));
  await p.screenshot({ path: `auditoria-extrema/resultados/reconocimiento/hoja-${vp.width}.png` });
  await ctx.close();
}
await b.close();
