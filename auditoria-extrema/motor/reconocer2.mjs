// Reconocimiento: recorre el producto real con una cuenta de prueba y vuelca, por pantalla, la URL, los títulos y las acciones disponibles.
import { chromium } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
const OUT = path.resolve('auditoria-extrema/resultados/reconocimiento');
mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:8095';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-AR', extraHTTPHeaders: { 'x-forwarded-for': '10.9.0.1' } });
const page = await ctx.newPage();
const log = [];
const dump = async (name) => {
  await page.waitForTimeout(600);
  const info = await page.evaluate(() => {
    const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    const label = e => (e.getAttribute('aria-label') || e.innerText || e.value || e.placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    return {
      url: location.pathname + location.search,
      title: document.title,
      headings: [...document.querySelectorAll('h1,h2,h3,[role=heading]')].filter(vis).map(e => e.tagName + ' ' + e.innerText.replace(/\s+/g, ' ').trim().slice(0, 80)).slice(0, 25),
      actions: [...document.querySelectorAll('a,button,[role=tab],[role=switch],input,select,textarea')].filter(vis).map(e => `${e.tagName.toLowerCase()}${e.getAttribute('role') ? '[' + e.getAttribute('role') + ']' : ''}${e.id ? '#' + e.id : ''}${e.type && e.tagName === 'INPUT' ? ':' + e.type : ''} «${label(e)}»`).slice(0, 80),
      dialogs: [...document.querySelectorAll('[role=dialog]')].filter(vis).map(d => d.getAttribute('aria-label') || d.querySelector('h1,h2,h3')?.innerText || '').slice(0, 5),
    };
  });
  log.push({ name, ...info });
  await page.screenshot({ path: path.join(OUT, `${String(log.length).padStart(2, '0')}-${name}.png`) });
};
const email = `reco${Date.now().toString(36)}@weda-audit.test`;
try {
  await page.goto('/', { waitUntil: 'networkidle' }); await dump('landing');
  await page.goto('/ejemplo', { waitUntil: 'networkidle' }); await dump('ejemplo');
  await page.goto('/encontrar', { waitUntil: 'networkidle' }); await dump('encontrar');
  await page.goto('/?cuenta=crear', { waitUntil: 'networkidle' });
  await page.getByPlaceholder('Correo electrónico').fill(email);
  await page.getByPlaceholder('Clave').fill('Prueba1234');
  await page.getByRole('button', { name: 'Registrarme', exact: true }).click();
  await page.waitForURL(/\/crear/, { timeout: 20000 }); await dump('crear-nombres');
  await page.fill('#on-first', 'Ana'); await page.fill('#on-second', 'Bruno'); await page.fill('#on-phone', '11 5555 4444');
  await page.getByRole('button', { name: 'Continuar' }).click(); await page.waitForURL(/crear\/fecha/); await dump('crear-fecha');
  await page.getByLabel('Todavía no la sabemos').check(); await page.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForURL(/crear\/foto/); await dump('crear-foto');
  await page.getByRole('button', { name: 'Omitir por ahora' }).click(); await page.waitForURL(/\/panel/); await dump('panel-inicio');
  for (const p of ['regalos', 'sitio', 'invitados', 'perfil']) { await page.goto(`/panel/${p}`, { waitUntil: 'networkidle' }); await dump(`panel-${p}`); }
  await page.goto('/panel/regalos?tab=catalogo', { waitUntil: 'networkidle' }); await dump('regalos-catalogo');
  await page.getByRole('button', { name: 'Crear regalo' }).first().click(); await dump('crear-regalo-dialogo');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Agregar el pack Hogar' }).click();
  await page.getByRole('radio', { name: /^Pesos/ }).click(); await dump('pack-agregado');
  await page.getByRole('button', { name: 'Crear regalo' }).first().click(); await dump('crear-regalo-form'); await page.keyboard.press('Escape');
  await page.goto('/panel/regalos?tab=cobro', { waitUntil: 'networkidle' }); await dump('moneda-cobro');
  await page.goto('/panel/invitados', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Ver qué incluye' }).first().click(); await dump('invitados-ver-que-incluye'); await page.keyboard.press('Escape');
  await page.goto('/panel/sitio', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /^Editar Eventos/ }).click(); await dump('editar-eventos'); await page.keyboard.press('Escape');
  await page.goto('/panel', { waitUntil: 'networkidle' });
  await page.locator('.pn-top').getByRole('button', { name: 'Publicar', exact: true }).click();
  await page.getByRole('button', { name: 'Ver todo lo que incluye en Celebración' }).click(); await dump('incluye-celebracion'); await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Elegir Celebración' }).click(); await dump('publicar-revision');
  const pay = page.getByRole('dialog').getByRole('button', { name: /pagar|Publicar/i }).last();
  await pay.click().catch(() => {}); await dump('tras-pagar');
} catch (e) { log.push({ error: String(e) }); await page.screenshot({ path: path.join(OUT, 'error.png') }); }
writeFileSync(path.join(OUT, 'pantallas.json'), JSON.stringify(log, null, 1));
await browser.close();
console.log(JSON.stringify(log.map(l => l.name ?? l.error)));
