// Backlog R2 · verificación antes y después de los arreglos, sobre la compilación de producción y el servidor aislado (127.0.0.1:8095).
// Uso: node auditoria-extrema/ronda-2/motor/verificar-backlog.mjs <etiqueta>   (por ejemplo «antes» o «despues»)
// Crea sus propias cuentas @weda-audit.test por la interfaz. No usa pagos reales (proveedor de prueba del servidor).
// Salida: ronda-2/resultados/backlog-<etiqueta>/resultado.json y capturas.
import { chromium } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Actor } from '../../motor/actor.mjs';
import { registro, onboarding } from '../../motor/escenarios.mjs';
import { resolverUno } from './escenarios2.mjs';

const etiqueta = process.argv[2] ?? 'prueba';
const SOLO = process.env.SOLO ? process.env.SOLO.split(',') : null;
const corre = k => !SOLO || SOLO.includes(k);
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, '../resultados', `backlog-${etiqueta}`); mkdirSync(path.join(OUT, 'capturas'), { recursive: true });
const BASE = 'http://127.0.0.1:8095';
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const R = { etiqueta, inicio: new Date().toISOString() };
const guardar = () => writeFileSync(path.join(OUT, 'resultado.json'), JSON.stringify(R, null, 1));
const shot = async (page, name) => { const f = `${name}.png`; await page.screenshot({ path: path.join(OUT, 'capturas', f) }).catch(() => {}); return f; };
const VP = { desktop: { viewport: { width: 1280, height: 800 } }, cel: w => ({ viewport: { width: w, height: 700 }, isMobile: true, hasTouch: true }) };
const perfil = { exp: 4, lectura: 'nada', ppm: 300, cpm: 300, paciencia: 99999, errores: 0, intencion: 'alta', dispositivo: 'desktop', red: 'wifi', fecha: 200, objetivo: 'publicar', precio: 2 };
const nuevaCuenta = p => ({ email: `bk${p}${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}@weda-audit.test`, password: 'Prueba2026Aa' });
const actor = page => new Actor({ page, perfil, rng: Math.random, run: { id: 'bk', pantallas: [] }, dirCapturas: null });
async function cuentaLista(vp, conPendientes) {
  const ctx = await b.newContext({ baseURL: BASE, locale: 'es-AR', ...vp });
  const page = await ctx.newPage();
  const a = actor(page); const c = nuevaCuenta(conPendientes ? 'p' : 'r');
  await registro(a, c, {}); await onboarding(a, {});
  return { ctx, page, a, c };
}

/* ---------------- R2-05 · «Pagar» con un guardado en curso ---------------- */
if (corre('r205')) {
  R.r205 = [];
  for (let i = 0; i < 3; i++) {
    const { ctx, page, a } = await cuentaLista(VP.desktop, true);
    await page.goto('/panel/regalos'); await page.waitForTimeout(1500); await resolverUno(a, 'Elegir regalos'); await page.waitForTimeout(1500);
    await page.goto('/panel/regalos?tab=cobro'); await page.waitForTimeout(1500); await resolverUno(a, 'Configurar cobro'); await page.waitForTimeout(2500);
    await page.goto('/panel/sitio', { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
    // Desde acá, cada guardado tarda 3 s en llegar al servidor.
    const log = []; const t0 = Date.now();
    await page.route('**/api/wedding', async route => {
      if (route.request().method() !== 'PUT') return route.continue();
      log.push({ ev: 'put_inicio', t: Date.now() - t0 });
      await new Promise(r => setTimeout(r, 3000));
      await route.continue();
      log.push({ ev: 'put_fin', t: Date.now() - t0 });
    });
    page.on('request', r => { if (r.url().includes('/api/checkout')) log.push({ ev: 'checkout_inicio', t: Date.now() - t0 }); });
    page.on('response', async r => { if (r.url().includes('/api/checkout')) log.push({ ev: 'checkout_fin', t: Date.now() - t0, status: r.status(), body: (await r.text().catch(() => '')).slice(0, 160) }); });
    await resolverUno(a, 'Cargar el lugar'); // carga el lugar y toca «Listo»: arranca el guardado (demorado)
    log.push({ ev: 'lugar_cargado', t: Date.now() - t0 });
    await page.locator('.pn-top').getByRole('button', { name: 'Publicar', exact: true }).click();
    const dlg = page.getByRole('dialog');
    const elegir = dlg.getByRole('button', { name: 'Elegir Celebración' });
    if (await elegir.isVisible({ timeout: 2000 }).catch(() => false)) await elegir.click();
    const pagar = dlg.getByRole('button', { name: /^Pagar \$/ });
    await pagar.waitFor({ timeout: 10_000 });
    const pendientesEnPantalla = await dlg.locator('a', { hasText: /^(Elegir regalos|Configurar cobro|Definir la fecha|Cargar el lugar|Completar el evento)$/ }).count();
    const habilitado = await pagar.isEnabled();
    log.push({ ev: 'pagar_tocado', t: Date.now() - t0, habilitado, pendientesEnPantalla });
    if (habilitado) await pagar.click();
    let resultado = 'sin_respuesta';
    for (let k = 0; k < 40; k++) {
      await page.waitForTimeout(500);
      if (!page.url().includes('/panel')) { resultado = 'fue_al_pago'; break; }
      const err = await dlg.getByText(/No se pudo|no se pudo/).first().innerText({ timeout: 200 }).catch(() => null);
      if (err) { resultado = `error: ${err}`; break; }
    }
    R.r205.push({ intento: i + 1, resultado, url: page.url().replace(BASE, ''), log, captura: await shot(page, `r205-${i + 1}`) });
    console.log('R2-05', i + 1, resultado);
    guardar(); await ctx.close();
  }
}

/* ---------------- R2-06, R2-07, R2-08 · onboarding ---------------- */
if (corre('onb')) {
  R.onb = {};
  const ctx = await b.newContext({ baseURL: BASE, locale: 'es-AR', ...VP.cel(375) });
  const page = await ctx.newPage(); const a = actor(page);
  await registro(a, nuevaCuenta('o'), {});
  await page.waitForURL(/\/crear/, { timeout: 30_000 });
  // R2-06: número incompleto
  await page.locator('#on-first').fill('Lucía'); await page.locator('#on-second').fill('Tomás'); await page.locator('#on-first-last').fill('Paz');
  await page.locator('#on-phone').fill('11 55');
  await page.getByRole('button', { name: 'Continuar' }).click(); await page.waitForTimeout(600);
  R.onb.r206 = await page.evaluate(() => {
    const sel = document.querySelector('.pn-phone select'), inp = document.querySelector('#on-phone');
    const cs = e => getComputedStyle(e);
    return { select: { borde: cs(sel).borderTopColor, invalido: sel.getAttribute('aria-invalid') }, numero: { borde: cs(inp).borderTopColor, contorno: cs(inp).outlineColor, foco: document.activeElement === inp, invalido: inp.getAttribute('aria-invalid') }, mensaje: document.querySelector('.pn-error')?.textContent };
  });
  R.onb.r206.captura = await shot(page, 'r206-whatsapp');
  // R2-08: recargar antes de «Continuar»
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
  R.onb.r208_recarga = { primero: await page.locator('#on-first').inputValue(), apellido: await page.locator('#on-first-last').inputValue(), segundo: await page.locator('#on-second').inputValue(), whatsapp: await page.locator('#on-phone').inputValue() };
  // R2-08: cerrar la pestaña y abrir /crear en otra
  await page.close();
  const p2 = await ctx.newPage(); await p2.goto('/crear', { waitUntil: 'networkidle' }); await p2.waitForTimeout(1500);
  R.onb.r208_otra_pestana = { primero: await p2.locator('#on-first').inputValue().catch(() => null), segundo: await p2.locator('#on-second').inputValue().catch(() => null), ruta: new URL(p2.url()).pathname };
  // seguir al paso de la fecha
  if (!R.onb.r208_otra_pestana.primero) { await p2.locator('#on-first').fill('Lucía'); await p2.locator('#on-second').fill('Tomás'); }
  await p2.locator('#on-phone').fill('11 5555 4444'); await p2.getByRole('button', { name: 'Continuar' }).click();
  await p2.waitForURL(/\/crear\/fecha/, { timeout: 20_000 });
  const fecha = new Date(Date.now() + 200 * 864e5).toISOString().slice(0, 10);
  await p2.locator('#on-date').fill(fecha); await p2.waitForTimeout(800);
  // R2-07: recargar en la fecha
  await p2.reload({ waitUntil: 'networkidle' }); await p2.waitForTimeout(1500);
  R.onb.r207_recarga = { esperada: fecha, vista: await p2.locator('#on-date').inputValue() };
  // R2-07: volver y avanzar
  await p2.locator('#on-date').fill(fecha); await p2.waitForTimeout(500);
  await p2.goBack(); await p2.waitForTimeout(1200); await p2.goForward(); await p2.waitForTimeout(1500);
  R.onb.r207_atras_adelante = { esperada: fecha, vista: await p2.locator('#on-date').inputValue().catch(() => null), ruta: new URL(p2.url()).pathname };
  guardar();
  // Que el resto siga igual: continuar y terminar el alta (si la fecha se perdió, se vuelve a escribir, como haría la persona)
  if (!(await p2.locator('#on-date').inputValue().catch(() => ''))) await p2.locator('#on-date').fill(fecha);
  await p2.getByRole('button', { name: 'Continuar' }).click(); await p2.waitForURL(/\/crear\/foto/, { timeout: 20_000 });
  await p2.getByRole('button', { name: 'Omitir por ahora' }).click(); await p2.waitForURL(/\/panel/, { timeout: 30_000 }); await p2.waitForTimeout(2500);
  const w = await (await ctx.request.get('/api/wedding')).json();
  R.onb.servidor = { primero: w.draft?.couple?.first, apellido: w.draft?.couple?.firstLast, whatsapp: !!w.draft?.couple?.whatsapp, fecha: w.draft?.date };
  console.log('onb', JSON.stringify(R.onb));
  guardar(); await ctx.close();
}

/* ---------------- R2-03 · controles debajo de la barra de abajo ---------------- */
if (corre('r203') || corre('r204')) {
  // Cuenta publicada para el catálogo y los invitados: se arma con el mismo camino (regalos, cobro, lugar) y pago de prueba.
  const { ctx, page, a } = await cuentaLista(VP.desktop, true);
  await page.goto('/panel/regalos'); await page.waitForTimeout(1500); await resolverUno(a, 'Elegir regalos'); await page.waitForTimeout(1500);
  await page.goto('/panel/regalos?tab=cobro'); await page.waitForTimeout(1500); await resolverUno(a, 'Configurar cobro'); await page.waitForTimeout(2000);
  await page.goto('/panel/sitio'); await page.waitForTimeout(1500); await resolverUno(a, 'Cargar el lugar'); await page.waitForTimeout(4000);
  await page.locator('.pn-top').getByRole('button', { name: 'Publicar', exact: true }).click();
  const e = page.getByRole('dialog').getByRole('button', { name: 'Elegir Celebración' }); if (await e.isVisible({ timeout: 2000 }).catch(() => false)) await e.click();
  await page.getByRole('dialog').getByRole('button', { name: /^Pagar \$/ }).click();
  await page.getByRole('button', { name: /Aprobar/ }).first().click({ timeout: 30_000 });
  await page.waitForURL(/\/panel/, { timeout: 60_000 }); await page.waitForTimeout(3000);
  const state = await ctx.storageState(); await ctx.close();

  if (corre('r203')) {
    R.r203 = [];
    for (const w of [320, 375, 430]) {
      const c2 = await b.newContext({ baseURL: BASE, locale: 'es-AR', storageState: state, ...VP.cel(w) });
      const p = await c2.newPage();
      for (const [pantalla, prep] of [['catalogo', async () => { await p.goto('/panel/regalos?tab=catalogo', { waitUntil: 'networkidle' }); }],
        ['catalogo_individuales', async () => { await p.goto('/panel/regalos?tab=catalogo', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: 'Regalos individuales' }).click(); await p.waitForTimeout(800); }],
        ['mi_lista', async () => { await p.goto('/panel/regalos', { waitUntil: 'networkidle' }); }],
        ['aportes', async () => { await p.goto('/panel/regalos?tab=aportes', { waitUntil: 'networkidle' }); }]]) {
        await prep(); await p.locator('#pn-side-nav').waitFor({ state: 'attached', timeout: 30_000 }).catch(() => {}); await p.waitForTimeout(1500);
        if (!(await p.locator('#pn-side-nav').count())) { R.r203.push({ ancho: w, pantalla, error: 'sin barra', ruta: p.url(), captura: await shot(p, `r203-error-${pantalla}-${w}`) }); guardar(); continue; }
        // Prueba de toque real: qué elemento recibe un toque en el centro de la parte de cada control que cae sobre la franja de la barra.
        const m = await p.evaluate(async () => {
          const nav = document.querySelector('#pn-side-nav'); const nr = nav.getBoundingClientRect();
          const navVisible = nav.contains(document.elementFromPoint(nr.left + nr.width / 2, nr.top + nr.height / 2));
          const scroller = document.scrollingElement; const max = scroller.scrollHeight - innerHeight;
          const sel = 'a[href], button, input, select, textarea, [role=button], [role=tab]';
          const name = el => (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 50);
          const tapadosMedio = new Map(); let posiciones = 0;
          const probar = () => {
            const out = [];
            for (const el of document.querySelectorAll(sel)) {
              if (nav.contains(el) || el.closest('[role=dialog]')) continue;
              const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
              const top = Math.max(r.top, nr.top), bottom = Math.min(r.bottom, innerHeight);
              if (bottom - top < 1) continue;
              const hit = document.elementFromPoint(r.left + r.width / 2, (top + bottom) / 2);
              if (hit && nav.contains(hit)) out.push({ control: name(el), centroTapado: r.top + r.height / 2 > nr.top });
            }
            return out;
          };
          for (let y = 0; y <= max + 40; y += 40) {
            window.scrollTo({ top: Math.min(y, max), behavior: 'instant' }); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); posiciones++;
            for (const t of probar()) tapadosMedio.set(t.control, (tapadosMedio.get(t.control) ?? 0) + 1);
          }
          // El sitio tiene scroll suave (html { scroll-behavior: smooth }): se mide con scroll instantáneo para no leer a mitad de animación.
          window.scrollTo({ top: max + 100, behavior: 'instant' }); await new Promise(r => setTimeout(r, 300));
          const alFinal = probar();
          // Llevar a la vista con el foco: cada control que está por debajo de la pantalla, como lo hace el teclado o una herramienta de pruebas.
          window.scrollTo({ top: 0, behavior: 'instant' }); await new Promise(r => setTimeout(r, 200));
          const abajo = [...document.querySelectorAll(sel)].filter(el => !nav.contains(el) && !el.closest('[role=dialog]') && el.getBoundingClientRect().top > innerHeight && el.getBoundingClientRect().width).slice(0, 8);
          const foco = [];
          for (const el of abajo) {
            el.scrollIntoView({ block: 'nearest', behavior: 'instant' }); await new Promise(r => setTimeout(r, 120));
            const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            foco.push({ control: name(el), tapadoPorLaBarra: !!hit && nav.contains(hit), distanciaALaBarra: Math.round(nr.top - r.bottom) });
            window.scrollTo({ top: 0, behavior: 'instant' }); await new Promise(r => setTimeout(r, 60));
          }
          const cs = getComputedStyle(document.querySelector('.pn-app') ?? document.body), cm = getComputedStyle(document.querySelector('.pn-main') ?? document.body);
          return { navArriba: Math.round(nr.top), alto: innerHeight, navVisible, posiciones, paddingApp: cs.paddingBottom, paddingMain: cm.paddingBottom,
            mediosTapados: [...tapadosMedio.entries()].map(([k, v]) => ({ control: k, posiciones: v })), tapadosAlFinal: alFinal, foco };
        });
        R.r203.push({ ancho: w, pantalla, ...m, captura: await shot(p, `r203-${pantalla}-${w}`) });
        console.log('R2-03', w, pantalla, 'barra visible:', m.navVisible, 'tapados al pasar:', m.mediosTapados.length, 'tapados al final:', m.tapadosAlFinal.length, 'foco tapado:', m.foco.filter(f => f.tapadoPorLaBarra).length + '/' + m.foco.length);
      }
      guardar(); await c2.close();
    }
  }

  /* ---------------- R2-04 · tercer toque después de cerrar la hoja ---------------- */
  if (corre('r204')) {
    R.r204 = [];
    for (const w of [320, 375, 430]) {
      for (let i = 0; i < 3; i++) {
        const c2 = await b.newContext({ baseURL: BASE, locale: 'es-AR', storageState: state, ...VP.cel(w) });
        const p = await c2.newPage();
        await p.goto('/panel/invitados', { waitUntil: 'networkidle' }); await p.getByRole('heading', { name: 'Invitados', exact: true }).waitFor({ timeout: 30_000 }); await p.waitForTimeout(1200);
        await p.getByRole('button', { name: /^Agregar( invitado)?$/ }).first().click();
        const dlg = p.getByRole('dialog');
        const ap = `Toque${'abcdefghij'[i]}${'klmnop'[w % 6]}`;
        await dlg.getByLabel('Nombre', { exact: true }).fill('Prueba'); await dlg.getByLabel('Apellido').fill(ap);
        const box = await dlg.getByRole('button', { name: 'Agregar', exact: true }).boundingBox();
        const x = box.x + box.width / 2, y = box.y + box.height / 2;
        const debajo = await p.evaluate(([x, y]) => { const n = document.querySelector('#pn-side-nav'); const r = n.getBoundingClientRect(); return y >= r.top && y <= r.bottom; }, [x, y]);
        await p.touchscreen.tap(x, y); await p.waitForTimeout(150); await p.touchscreen.tap(x, y); await p.waitForTimeout(300); await p.touchscreen.tap(x, y);
        await p.waitForTimeout(1500);
        const ruta = new URL(p.url()).pathname;
        // un toque deliberado en la barra, un rato después, tiene que funcionar igual
        await p.waitForTimeout(800);
        await p.locator('#pn-side-nav').getByRole('link', { name: 'Tu sitio' }).tap();
        await p.waitForTimeout(1500);
        R.r204.push({ ancho: w, intento: i + 1, botonSobreLaBarra: debajo, rutaTrasTresToques: ruta, cambioDePantalla: ruta !== '/panel/invitados', toqueDeliberadoFunciona: new URL(p.url()).pathname === '/panel/sitio' });
        await c2.close();
      }
    }
    console.log('R2-04', R.r204.map(x => `${x.ancho}:${x.cambioDePantalla ? 'cambia' : 'queda'}/${x.toqueDeliberadoFunciona ? 'navOK' : 'navNO'}`).join(' '));
    guardar();
  }
}
R.fin = new Date().toISOString(); guardar();
await b.close();
