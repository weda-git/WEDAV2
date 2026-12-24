// Sonda: ¿el botón Confirmar del sitio público abre el formulario? Compara tocar enseguida vs. después de hidratar.
import { chromium } from '@playwright/test';
const slug = process.argv[2];
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
for (const espera of [0, 4000]) {
  const ctx = await b.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true, baseURL: 'http://127.0.0.1:8095' });
  const p = await ctx.newPage();
  await p.goto(`/sitio/${slug}`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(espera);
  const btns = await p.getByRole('button', { name: /^(CONFIRMAR|RSVP|Confirmar asistencia)$/i }).all();
  const info = [];
  for (const x of btns) info.push({ name: await x.getAttribute('class'), vis: await x.isVisible() });
  await p.getByRole('button', { name: /^(CONFIRMAR|RSVP|Confirmar asistencia)$/i }).first().click().catch(e => info.push('click: ' + e.message.slice(0, 80)));
  await p.waitForTimeout(1500);
  const dlg = await p.getByRole('dialog').count();
  const name = await p.locator('#rsvp-name').count();
  const ids = await p.evaluate(() => [...document.querySelectorAll('[role=dialog] input')].map(i => i.id || i.name || i.placeholder));
  await p.screenshot({ path: `auditoria-extrema/resultados/repro-rsvp/sonda-${espera}.png` });
  console.log(JSON.stringify({ espera, botones: info, dialogos: dlg, rsvpName: name, inputs: ids }));
  await ctx.close();
}
await b.close();
