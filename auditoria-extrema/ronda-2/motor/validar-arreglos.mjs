// Ronda 2 · Validación separada de F-01, F-02 y F-05 sobre la compilación de producción (servidor aislado, puerto 8095).
// Uso: node auditoria-extrema/ronda-2/motor/validar-arreglos.mjs
// Necesita en ronda-2/resultados/pool.jsonl al menos una cuenta publicada con Celebración (las deja el experimento A).
// Salida: ronda-2/resultados/validacion/validacion.json y capturas.
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Actor } from '../../motor/actor.mjs';
import { registro, onboarding } from '../../motor/escenarios.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const RES = path.resolve(here, '../resultados');
const OUT = path.join(RES, 'validacion'); mkdirSync(path.join(OUT, 'capturas'), { recursive: true });
const BASE = 'http://127.0.0.1:8095';
const pool = readFileSync(path.join(RES, 'pool.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const cel = pool.filter(c => c.estado === 'publicado' && c.plan === 'Celebración');
if (cel.length < 2) throw new Error('Hacen falta 2 cuentas publicadas con Celebración en el pool');
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const VP = { desktop: { viewport: { width: 1280, height: 800 } }, cel375: { viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true } };
const R = { inicio: new Date().toISOString(), f01: [], f02: [], f05: [] };
const shot = async (page, name) => { const f = `${name}.png`; await page.screenshot({ path: path.join(OUT, 'capturas', f) }).catch(() => {}); return f; };

async function login(c, vp) {
  const ctx = await b.newContext({ baseURL: BASE, locale: 'es-AR', ...vp });
  const r = await ctx.request.post('/api/auth/login', { data: { email: c.email, password: c.password }, headers: { origin: BASE } });
  if (!r.ok()) throw new Error(`login ${r.status()}`);
  return ctx;
}
const wedding = async ctx => (await ctx.request.get('/api/wedding')).json();

/* ------------------------------------------------ F-01 ------------------------------------------------ */
const SOLO = process.env.SOLO ? process.env.SOLO.split(',') : null;
if (SOLO) Object.assign(R, JSON.parse(readFileSync(path.join(OUT, 'validacion.json'), 'utf8')));
if (!SOLO || SOLO.includes('f01')) for (const [vpName, vp] of Object.entries(VP)) {
  const ctx = await login(cel[0], vp);
  const page = await ctx.newPage();
  await page.goto('/panel/sitio', { waitUntil: 'networkidle' });
  await page.getByRole('heading', { name: 'Tu sitio' }).waitFor({ timeout: 30_000 });
  const editar = page.getByRole('button', { name: /^Editar / });
  const n = await editar.count();
  for (let i = 0; i < n; i++) {
    for (const scroll of ['arriba', 'abajo']) {
      await page.evaluate(s => scrollTo(0, s === 'abajo' ? document.body.scrollHeight : 0), scroll);
      await page.waitForTimeout(200);
      const btn = editar.nth(i);
      const nombre = (await btn.getAttribute('aria-label').catch(() => null)) ?? (await btn.innerText()).trim();
      await btn.click();
      const sheet = page.locator('.pn-dialog.ed-sheet');
      await sheet.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
      await page.waitForTimeout(450); // fin de la animación de apertura
      const m = await page.evaluate(() => {
        const s = document.querySelector('.pn-dialog.ed-sheet'); if (!s) return null;
        const r = s.getBoundingClientRect();
        const body = s.querySelector('.ed-sheet-body');
        const head = s.querySelector('.ed-sheet-head')?.getBoundingClientRect();
        const foot = s.querySelector('.ed-sheet-foot')?.getBoundingClientRect();
        const antes = r.top;
        body?.scrollTo(0, body.scrollHeight);
        const despues = s.getBoundingClientRect().top;
        return { top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height), vw: innerWidth, vh: innerHeight,
          dentro: r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5,
          centradoH: Math.abs(r.left + r.width / 2 - innerWidth / 2) <= 1, centradoV: Math.abs(r.top + r.height / 2 - innerHeight / 2) <= 1,
          cabeceraVisible: !!head && head.top >= 0, pieVisible: !!foot && foot.bottom <= innerHeight + 0.5,
          scrollInterno: body ? body.scrollHeight > body.clientHeight : false, fijaAlScrollear: Math.abs(antes - despues) < 0.5 };
      });
      const captura = i < 3 && scroll === 'arriba' ? await shot(page, `f01-${vpName}-${i}`) : null;
      R.f01.push({ vp: vpName, seccion: nombre, scrollPagina: scroll, ...m, captura, ok: !!m && m.dentro && m.centradoH && m.centradoV && m.cabeceraVisible && m.pieVisible && m.fijaAlScrollear });
      await page.keyboard.press('Escape'); await page.waitForTimeout(350);
    }
  }
  await ctx.close();
}
writeFileSync(path.join(OUT, 'validacion.json'), JSON.stringify(R, null, 1));
console.log('F-01', R.f01.filter(x => x.ok).length, '/', R.f01.length);

/* ------------------------------------------------ F-02 ------------------------------------------------ */
// Cuenta nueva sin publicar (registro y datos iniciales por la interfaz, como en los recorridos).
const perfil = { exp: 4, lectura: 'nada', ppm: 260, cpm: 260, paciencia: 9999, errores: 0, intencion: 'alta', dispositivo: 'desktop', red: 'wifi', fecha: 200, objetivo: 'publicar', precio: 2 };
const cuenta = { email: `v2f02${Date.now().toString(36)}@weda-audit.test`, password: 'Prueba2026Aa' };
if (!SOLO || SOLO.includes('f02')) {
  const ctx = await b.newContext({ baseURL: BASE, locale: 'es-AR', ...VP.desktop });
  const page = await ctx.newPage();
  const a = new Actor({ page, perfil, rng: Math.random, run: { id: 'f02', pantallas: [] }, dirCapturas: null });
  await registro(a, cuenta, {}); await onboarding(a, {});
  const abrir = async p => { await p.locator('.pn-top').getByRole('button', { name: 'Publicar', exact: true }).click(); await p.getByRole('dialog').waitFor(); await p.waitForTimeout(400); };
  const estado = async p => {
    const dlg = p.getByRole('dialog');
    const t = (await dlg.getByRole('heading', { name: /^Publicar / }).first().innerText({ timeout: 1500 }).catch(() => '')).trim();
    const lista = await dlg.getByRole('button', { name: /^Elegir / }).first().isVisible().catch(() => false);
    return t ? `revision:${t}` : lista ? 'lista' : 'otro';
  };
  const caso = async (nombre, esperado, p, nota) => { const e = await estado(p); R.f02.push({ caso: nombre, esperado, observado: e, ok: e === esperado, nota, captura: await shot(p, `f02-${nombre}`) }); await p.keyboard.press('Escape').catch(() => {}); await p.waitForTimeout(300); };
  await abrir(page); await page.getByRole('button', { name: 'Elegir Celebración' }).click(); await page.waitForTimeout(300);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await abrir(page); await caso('misma_pestana_cerrar_y_abrir', 'revision:Publicar Celebración', page, 'cierra el diálogo y lo vuelve a abrir');
  // sale a un pendiente (link del diálogo) y vuelve
  await abrir(page); await page.getByRole('dialog').locator('a', { hasText: /^(Elegir regalos|Configurar cobro|Cargar el lugar|Completar el evento)$/ }).first().click(); await page.waitForTimeout(1200);
  await abrir(page); await caso('misma_pestana_tras_pendiente', 'revision:Publicar Celebración', page, 'sale por el link de un pendiente y vuelve a Publicar');
  await page.goto('/panel/regalos', { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1500);
  await abrir(page); await caso('misma_pestana_navegando', 'revision:Publicar Celebración', page, 'navega a otra sección del panel');
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.locator('.pn-top').waitFor(); await page.waitForTimeout(1500);
  await abrir(page); await caso('recarga', 'revision:Publicar Celebración', page, 'sessionStorage sobrevive a la recarga');
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.evaluate(() => window.open('/panel', '_blank'))]);
  await popup.waitForLoadState('domcontentloaded'); await popup.locator('.pn-top').waitFor({ timeout: 30_000 }); await popup.waitForTimeout(1500);
  await abrir(popup); await caso('pestana_abierta_desde_la_app', 'revision:Publicar Celebración', popup, 'window.open: Chrome copia el sessionStorage a la pestaña abierta desde la página');
  await popup.close();
  const p3 = await ctx.newPage(); await p3.goto('/panel', { waitUntil: 'domcontentloaded' }); await p3.locator('.pn-top').waitFor({ timeout: 30_000 }); await p3.waitForTimeout(1500);
  await abrir(p3); await caso('pestana_nueva_escribiendo_la_direccion', 'lista', p3, 'pestaña nueva independiente: sessionStorage vacío (comportamiento definido: se recuerda por pestaña)');
  await p3.close();
  // cambiar de plan
  await abrir(page); await page.getByRole('dialog').getByRole('button', { name: /Planes/ }).click(); await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Elegir Regalos' }).click(); await page.waitForTimeout(300);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await abrir(page); await caso('cambio_de_plan', 'revision:Publicar Regalos', page, 'eligió Celebración, volvió a Planes y eligió Regalos');
  await abrir(page); await page.getByRole('dialog').getByRole('button', { name: /Planes/ }).click(); await page.waitForTimeout(300);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await abrir(page); await caso('planes_lo_olvida', 'lista', page, '«‹ Planes» borra el plan recordado');
  await ctx.close();
  // sesión nueva (otro navegador o después de cerrar todo): primero elige en la sesión 1, después entra en una sesión limpia
  const c1 = await login(cuenta, VP.desktop); const q1 = await c1.newPage(); await q1.goto('/panel', { waitUntil: 'domcontentloaded' }); await q1.locator('.pn-top').waitFor({ timeout: 30_000 }); await q1.waitForTimeout(1200);
  await abrir(q1); await q1.getByRole('button', { name: 'Elegir Celebración' }).click(); await q1.waitForTimeout(300); await c1.close();
  const c2 = await login(cuenta, VP.desktop); const q2 = await c2.newPage(); await q2.goto('/panel', { waitUntil: 'domcontentloaded' }); await q2.locator('.pn-top').waitFor({ timeout: 30_000 }); await q2.waitForTimeout(1200);
  await abrir(q2); await caso('sesion_nueva', 'lista', q2, 'otra sesión del navegador: no se recuerda (comportamiento definido)');
  await c2.close();
}
writeFileSync(path.join(OUT, 'validacion.json'), JSON.stringify(R, null, 1));
console.log('F-02', R.f02.map(x => `${x.caso}:${x.ok ? 'ok' : x.observado}`).join(' '));

/* ------------------------------------------------ F-05 ------------------------------------------------ */
const CASOS5 = ['doble_toque', 'toques_durante_carga', 'respuesta_demorada', 'reintento_tras_corte', 'error_500_al_guardar'];
R.f05 = [];
if (!SOLO || SOLO.includes('f05')) for (const [k, caso] of CASOS5.entries()) {
  for (const [vpName, vp] of Object.entries(VP)) {
    const ctx = await login(cel[1], vp);
    const page = await ctx.newPage();
    // Solo letras: el formulario rechaza números en el apellido (la primera corrida usó números y no agregó nada: error del motor).
    const letras = n => Array.from({ length: n }, () => 'abcdefghijklmnopqrstuvwxyz'[Math.floor(Math.random() * 26)]).join('');
    const apellido = `Val${letras(8)}`;
    const puts = []; let cortes = 0;
    await page.route('**/api/wedding', async route => {
      const req = route.request();
      if (req.method() !== 'PUT') return route.continue();
      const body = req.postDataJSON?.() ?? null;
      const conEste = JSON.stringify(body?.guests ?? '').includes(apellido);
      if (conEste) puts.push({ t: Date.now() });
      if (conEste && caso === 'respuesta_demorada') { await new Promise(r => setTimeout(r, 4000)); return route.continue(); }
      if (conEste && caso === 'toques_durante_carga') { await new Promise(r => setTimeout(r, 2500)); return route.continue(); }
      if (conEste && caso === 'reintento_tras_corte' && cortes === 0) { cortes++; return route.abort('connectionreset'); }
      if (conEste && caso === 'error_500_al_guardar' && cortes === 0) { cortes++; return route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"server_error"}' }); }
      return route.continue();
    });
    await page.goto('/panel/invitados', { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Invitados', exact: true }).waitFor({ timeout: 30_000 });
    const antes = (await wedding(ctx)).guests.filter(g => g.last === apellido).length;
    await page.getByRole('button', { name: /^Agregar( invitado)?$/ }).first().click();
    const dlg = page.getByRole('dialog');
    await dlg.getByLabel('Nombre', { exact: true }).fill('Prueba'); await dlg.getByLabel('Apellido').fill(apellido);
    const enviar = dlg.getByRole('button', { name: 'Agregar', exact: true });
    const box = await enviar.boundingBox();
    if (caso === 'doble_toque' || caso === 'toques_durante_carga') {
      // Dos toques reales en el mismo punto, sin esperar entre uno y otro (o 150 ms, «mientras carga»).
      const tap = async () => (vp.hasTouch ? page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2) : page.mouse.click(box.x + box.width / 2, box.y + box.height / 2));
      await tap(); if (caso === 'toques_durante_carga') await page.waitForTimeout(150); await tap();
      if (caso === 'toques_durante_carga') { await page.waitForTimeout(300); await tap(); }
    } else await enviar.click();
    const aviso = await page.getByRole('alert').or(page.getByRole('status')).first().innerText({ timeout: 3000 }).catch(() => null);
    let despues = 0; const t0 = Date.now();
    for (;;) { await page.waitForTimeout(1500); despues = (await wedding(ctx)).guests.filter(g => g.last === apellido).length; if (Date.now() - t0 > 25_000) break; if (despues >= 1 && Date.now() - t0 > 8000) break; }
    const enPantalla = await page.getByText(apellido).count();
    R.f05.push({ caso, vp: vpName, registrosAntes: antes, registrosServidor: despues, filasEnPantalla: enPantalla, solicitudesConEsteInvitado: puts.length, aviso, ok: despues === 1, captura: await shot(page, `f05-${caso}-${vpName}`) });
    await ctx.close();
  }
}
console.log('F-05', R.f05.map(x => `${x.caso}/${x.vp}:${x.registrosServidor}`).join(' '));
R.fin = new Date().toISOString();
writeFileSync(path.join(OUT, 'validacion.json'), JSON.stringify(R, null, 1));
await b.close();
