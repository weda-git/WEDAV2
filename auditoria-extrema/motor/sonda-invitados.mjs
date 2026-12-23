// Sonda: agregar dos invitados seguidos en celu y ver qué pasa con el segundo diálogo.
import { chromium } from '@playwright/test';
import { readFileSync, existsSync } from 'node:fs';
const c = readFileSync('auditoria-extrema/resultados/pool.jsonl', 'utf8').trim().split('\n').map(JSON.parse).find(x => x.plan === 'Celebración');
const f = `auditoria-extrema/resultados/sesiones/${c.email}.json`;
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const ctx = await b.newContext({ baseURL: 'http://127.0.0.1:8095', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, ...(existsSync(f) ? { storageState: f } : {}) });
if (!(await ctx.request.get('/api/wedding')).ok()) { const r = await ctx.request.post('/api/auth/login', { data: { email: c.email, password: c.password }, headers: { origin: 'http://127.0.0.1:8095', 'x-forwarded-for': '10.9.9.9' } }); console.log('login', r.status()); }
const p = await ctx.newPage();
await p.goto('/panel/invitados'); await p.getByRole('heading', { name: 'Invitados' }).waitFor(); await p.waitForTimeout(2500);
const btn = () => p.getByRole('button', { name: /^Agregar( invitado)?$/ });
console.log('botones Agregar:', await btn().count());
for (let i = 0; i < 3; i++) {
  await btn().first().click(); await p.waitForTimeout(800);
  const d = p.getByRole('dialog');
  console.log(i, 'dialogos', await d.count(), 'titulo', await d.getByRole('heading').first().innerText().catch(() => '-'));
  await d.getByLabel('Nombre', { exact: true }).fill('Sonda' + i); await p.waitForTimeout(400);
  console.log(i, 'tras nombre: dialogos', await d.count(), 'apellido visible', await d.getByLabel('Apellido').isVisible().catch(() => false));
  await p.screenshot({ path: `auditoria-extrema/resultados/lote-1000b/sonda-${i}.png` });
  await d.getByLabel('Apellido').fill('Prueba').catch(e => console.log('apellido:', e.message.slice(0, 60)));
  await d.getByRole('button', { name: 'Agregar', exact: true }).click().catch(e => console.log('agregar:', e.message.slice(0, 60)));
  await p.waitForTimeout(Number(process.argv[2] ?? 1500));
}
await b.close();
