// Ronda 2 de la auditoría (2026-12-18). Escenarios nuevos que se suman a los de la primera ronda (motor/escenarios.mjs).
// Mismo criterio: acciones reales en la app compilada, resultado verificado contra la API, nada exitoso sin verificar.
//  A · publicar2   : publicación con distintas formas de salir y volver (mide F-02 y la caída entre plan y checkout).
//  B · tactil      : catálogo, Mi lista, Aportes y el regalo del invitado en 320/375/430 px, con toques de prueba que no disparan nada.
//  C · formularios : registro, ingreso y datos iniciales con errores inducidos, atrás, recarga e interrupción.
//  D · confianza   : qué encuentra una persona sobre seguridad, datos, condiciones y qué pasa después de pagar; y qué ve ya publicada.
import { Abandono, Friccion } from '../../motor/actor.mjs';
import { registro, onboarding, elegirPlan } from '../../motor/escenarios.mjs';

const NOMBRES = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elena', 'Fede', 'Gala', 'Hernán', 'Inés', 'Juan', 'Lola', 'Mateo'];
const pick = (rng, a) => a[Math.floor(rng() * a.length)];
const isoInDays = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const api = async (page, url) => { const r = await page.request.get(url); return r.ok() ? r.json() : null; };
const hit = (h, k) => { h[k] = true; };
const planDe = p => (p.objetivo === 'regalos' || p.precio >= 4 ? 'Regalos' : 'Celebración');
const otro = plan => (plan === 'Regalos' ? 'Celebración' : 'Regalos');

/* =====================================================================================================================
   A · Publicar con salidas y regresos
   ===================================================================================================================== */

/** Abre «Publicar» y registra qué encuentra: la revisión del plan correcto, otro plan o la lista de planes (F-02). */
async function reabrir(a, plan, motivo) {
  const { page } = a;
  await a.tocar(page.locator('.pn-top').getByRole('button', { name: 'Publicar', exact: true }), 'Publicar');
  const dlg = page.getByRole('dialog');
  await a.encontrar(dlg.getByRole('heading', { name: /^Publicar / }).or(dlg.getByRole('button', { name: /^Elegir / })), 'diálogo de publicar');
  await page.waitForTimeout(250);
  const titulo = (await dlg.getByRole('heading', { name: /^Publicar / }).first().innerText({ timeout: 1500 }).catch(() => '')).trim();
  const enLista = await dlg.getByRole('button', { name: /^Elegir / }).first().isVisible().catch(() => false);
  const r = { motivo, encontro: titulo ? (titulo === `Publicar ${plan}` ? 'revision_correcta' : 'revision_otro_plan') : enLista ? 'lista_de_planes' : 'otro', titulo };
  a.datos.reaperturas.push(r);
  if (r.encontro === 'lista_de_planes') {
    a.conductual += 3;
    await a.friccion('repite_eleccion', `${motivo}: el plan elegido no se recuerda`, { captura: false });
    await a.tocar(page.getByRole('button', { name: `Elegir ${plan}` }), `Elegir ${plan}`);
  } else if (r.encontro === 'revision_otro_plan') {
    await a.friccion('plan_incorrecto', `${motivo}: muestra «${titulo}» y había elegido ${plan}`);
    await a.tocar(dlg.getByRole('button', { name: /Planes/ }), '‹ Planes');
    await a.tocar(page.getByRole('button', { name: `Elegir ${plan}` }), `Elegir ${plan}`);
  } else if (r.encontro === 'otro') throw new Friccion('estado_inconsistente', `${motivo}: el diálogo no muestra ni planes ni revisión`);
  await a.leer('revision');
  return r;
}

/** Resuelve un pendiente (igual que la primera ronda). */
async function resolverUno(a, cta) {
  const { page, p } = a;
  if (cta === 'Elegir regalos') {
    await a.leer('regalos_vacio');
    await a.tocar(page.getByRole('button', { name: 'Explorar catálogo' }), 'Explorar catálogo');
    await a.leer('catalogo'); a.pensar(8);
    await a.tocar(page.getByRole('button', { name: /^Agregar el pack / }).nth(Math.floor(a.rng() * 3)), 'Agregar el pack');
    const moneda = page.getByRole('radio', { name: /^Pesos/ });
    if (await moneda.isVisible({ timeout: 4000 }).catch(() => false)) { await a.leer('moneda'); a.pensar(3); await a.tocar(moneda, 'Pesos'); }
    await a.encontrar(page.getByRole('tab', { name: /^Mi lista \(\d+\)/ }), 'regalos agregados');
  } else if (cta === 'Configurar cobro') {
    await a.leer('cobro');
    const alias = page.getByLabel('Alias').first();
    await a.escribir(alias, `pareja.${Math.floor(a.rng() * 1e6)}.audit`, 'Alias');
    await a.tocar(page.getByRole('button', { name: 'Guardar cuenta' }), 'Guardar cuenta');
    await a.leer('cobro_confirmar');
    await a.tocar(page.getByRole('button', { name: 'Confirmar', exact: true }), 'Confirmar cuenta');
    await a.encontrar(page.getByText('Configurada'), 'cuenta configurada');
  } else if (cta === 'Definir la fecha') {
    if (p.fecha == null) throw new Abandono('bloqueo_regla', 'para publicar hace falta la fecha y la pareja todavía no la tiene');
    await a.leer('datos');
    await a.escribir(page.getByRole('dialog').getByLabel('Fecha del casamiento'), isoInDays(p.fecha), 'Fecha');
    await a.tocar(page.getByRole('dialog').getByRole('button', { name: 'Guardar' }), 'Guardar');
    await page.waitForTimeout(800);
  } else {
    await a.leer('sitio');
    await a.tocar(page.getByRole('button', { name: /^Editar Eventos/ }), 'Editar Eventos');
    await a.leer('eventos');
    const sheet = page.getByRole('dialog');
    const chip = sheet.getByRole('button', { name: 'Ceremonia', exact: true });
    if (await chip.isVisible({ timeout: 1500 }).catch(() => false)) await a.tocar(chip, 'Ceremonia');
    await a.escribir(sheet.getByPlaceholder('Parroquia San Isidro'), 'Parroquia San Benito', 'Lugar');
    await a.tocar(sheet.getByRole('button', { name: 'Listo' }), 'Listo');
  }
}

const NAVS = [['normal', 0.3], ['varias_salidas', 0.15], ['orden_distinto', 0.15], ['volver_planes', 0.15], ['recarga', 0.15], ['nueva_pestana', 0.1]];
function navDe(rng) { let r = rng(); for (const [k, w] of NAVS) { if ((r -= w) < 0) return k; } return 'normal'; }

async function pagar2(a, h, plan) {
  const { page } = a;
  a.tarea('pagar');
  const boton = page.getByRole('dialog').getByRole('button', { name: /^Pagar \$/ });
  await a.encontrar(boton, 'Pagar');
  if (await boton.isDisabled()) throw new Friccion('boton_deshabilitado', 'Pagar sigue deshabilitado después de resolver los pendientes');
  if (a.p.desconfia) a.duda('desconfía de pagar online');
  const t0 = Date.now();
  await a.tocar(boton, 'Pagar');
  await page.waitForURL(/\/pago-de-prueba\?orden=/, { timeout: 30_000 }).catch(() => { throw new Friccion('checkout_no_abre', 'no llegó al checkout'); });
  hit(h, 'checkout');
  const tCheckout = Date.now() - t0;
  await a.leer('checkout');
  const r = a.rng();
  const resultado = r < 0.12 ? 'failed' : r < 0.2 ? 'cancelled' : 'paid';
  if (a.p.recarga || r > 0.95) { await page.reload({ waitUntil: 'domcontentloaded' }); a.reintentos++; await a.leer('checkout_recarga'); }
  if (resultado !== 'paid') {
    await a.tocar(page.getByRole('button', { name: resultado === 'failed' ? 'Rechazar (prueba)' : /Cancelar/ }), 'rechazar/cancelar');
    await page.waitForURL(/\/panel\/pago/, { timeout: 30_000 });
    await a.encontrar(page.getByRole('heading', { name: /El pago no se (aprobó|completó)/ }), 'mensaje de pago no aprobado');
    await a.leer('pago_fallido');
    hit(h, 'pago_fallido');
    a.duda('el pago no salió');
    await a.tocar(page.getByRole('button', { name: 'Volver a intentar' }), 'Volver a intentar');
    // Con F-02 el plan puede seguir elegido: se registra qué aparece al reintentar.
    const dlg = page.getByRole('dialog');
    await a.encontrar(dlg.getByRole('heading', { name: /^Publicar / }).or(dlg.getByRole('button', { name: /^Elegir / })), 'diálogo al reintentar');
    await page.waitForTimeout(250);
    const titulo = (await dlg.getByRole('heading', { name: /^Publicar / }).first().innerText({ timeout: 1000 }).catch(() => '')).trim();
    a.datos.reintentoEncontro = titulo ? (titulo === `Publicar ${plan}` ? 'revision_correcta' : 'revision_otro_plan') : 'lista_de_planes';
    if (!titulo) { await a.friccion('repite_eleccion', 'al reintentar el pago, el plan no se recuerda', { captura: false }); await a.tocar(page.getByRole('button', { name: `Elegir ${plan}` }), `Elegir ${plan}`); }
    await a.tocar(dlg.getByRole('button', { name: /^Pagar \$/ }), 'Pagar (reintento)');
    await page.waitForURL(/\/pago-de-prueba\?orden=/, { timeout: 30_000 });
    a.reintentos++;
  }
  const t1 = Date.now();
  await a.tocar(page.getByRole('button', { name: 'Aprobar (prueba)' }), 'Aprobar');
  await a.encontrar(page.getByRole('dialog').getByText('¡Felicitaciones!'), 'felicitaciones', { timeout: 40_000 });
  const tProceso = Date.now() - t1;
  hit(h, 'pago_ok');
  await a.leer('publicado');
  return { tCheckout, tProceso, resultado };
}

/* =====================================================================================================================
   B · Toques en celular
   ===================================================================================================================== */

/** Inventario táctil de la pantalla: tamaño, separación y si una caja de 44 px centrada en el control pisa otro control. */
async function inventario(a, pantalla) {
  const filas = await a.page.evaluate(() => {
    const SEL = 'a,button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=switch],[role=radio],label[for]';
    const vis = e => { const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0' && !e.closest('[aria-hidden=true]') && !e.disabled; };
    const dlgs = [...document.querySelectorAll('[role=dialog]')].filter(d => d.getBoundingClientRect().width > 0);
    const root = dlgs.at(-1) ?? document;
    const els = [...root.querySelectorAll(SEL)].filter(vis).filter(e => !e.parentElement?.closest(SEL));
    const rects = els.map(e => e.getBoundingClientRect());
    const nombre = e => (e.getAttribute('aria-label') || e.innerText || e.getAttribute('placeholder') || e.getAttribute('title') || e.tagName).replace(/\s+/g, ' ').trim().slice(0, 50);
    return els.map((e, i) => {
      const b = rects[i];
      const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      const caja = { l: cx - 22, r: cx + 22, t: cy - 22, b: cy + 22 };
      let gap = Infinity, pisa = null;
      rects.forEach((o, j) => {
        if (j === i || els[j].contains(e) || e.contains(els[j])) return;
        const dx = Math.max(0, o.left - b.right, b.left - o.right), dy = Math.max(0, o.top - b.bottom, b.top - o.bottom);
        const d = Math.hypot(dx, dy);
        if (d < gap) gap = d;
        if (!pisa && o.left < caja.r && o.right > caja.l && o.top < caja.b && o.bottom > caja.t) pisa = nombre(els[j]);
      });
      const cls = typeof e.className === 'string' ? e.className.split(' ').filter(c => c && !/^(on|is-on|active)$/.test(c))[0] ?? '' : '';
      return { tag: e.tagName.toLowerCase(), rol: e.getAttribute('role') ?? '', nombre: nombre(e), cls, w: Math.round(b.width), h: Math.round(b.height), x: Math.round(b.left), y: Math.round(b.top + scrollY), vh: innerHeight, gap: Number.isFinite(gap) ? Math.round(gap) : null, pisa };
    });
  }).catch(() => []);
  const chicos = filas.filter(f => f.w < 44 || f.h < 44).map(f => ({ ...f, riesgo: f.pisa ? 'chico_con_vecino' : 'chico_aislado' }));
  a.datos.inventario = a.datos.inventario ?? [];
  a.datos.inventario.push({ pantalla, ancho: a.p.dispositivo, total: filas.length, chicos });
  // Evidencia: un recorte por control chico con vecino (el motor elige los 3 primeros por pantalla).
  for (const f of chicos.filter(c => c.riesgo === 'chico_con_vecino').slice(0, 3)) {
    const file = `${a.run.id}-${pantalla}-${f.nombre.replace(/[^a-z0-9]+/gi, '_').slice(0, 24)}.png`;
    const clip = { x: Math.max(0, f.x - 24), y: Math.max(0, f.y - 24), width: f.w + 48, height: f.h + 48 };
    await a.page.screenshot({ path: `${a.dir}/${file}`, clip, fullPage: true }).catch(() => {});
    f.captura = file;
  }
  return filas;
}

/**
 * Toque de prueba: el pulgar cae con un desvío (normal, σ = 5 px; 7 px «con una mano»). Un oyente en captura registra qué control
 * habría recibido el toque y lo anula, así el toque de prueba no dispara nada. Mide aciertos, toques en el vacío y toques en otro control.
 */
async function toquePrueba(a, loc, etiqueta) {
  const el = loc.first();
  if (!(await el.isVisible().catch(() => false))) return null;
  await el.scrollIntoViewIfNeeded().catch(() => {});
  const b = await el.boundingBox(); if (!b) return null;
  const sigma = a.p.unaMano ? 7 : 5;
  const g = () => { let u = 0, v = 0; while (!u) u = a.rng(); while (!v) v = a.rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const x = b.x + b.width / 2 + g() * sigma, y = b.y + b.height / 2 + g() * sigma;
  const res = await a.page.evaluate(([x, y]) => {
    const SEL = 'a,button,input,select,textarea,summary,[role=button],[role=tab],[role=switch],[role=radio],label';
    const h = document.elementFromPoint(x, y);
    const c = h?.closest(SEL);
    return { cae: c ? (c.getAttribute('aria-label') || c.innerText || c.tagName).replace(/\s+/g, ' ').trim().slice(0, 50) : null, nodo: c ? true : false };
  }, [x, y]);
  const objetivo = await el.evaluate((e, [x, y]) => { const h = document.elementFromPoint(x, y); return !!h && (e === h || e.contains(h)); }, [x, y]).catch(() => false);
  const r = { etiqueta, w: Math.round(b.width), h: Math.round(b.height), acierta: objetivo, cae: objetivo ? null : res.cae, vacio: !objetivo && !res.nodo, ancho: a.p.dispositivo, enZonaPulgar: b.y >= (await a.page.evaluate(() => innerHeight)) * 0.4 };
  a.datos.toques = a.datos.toques ?? []; a.datos.toques.push(r);
  if (!r.acierta) {
    a.toquesAmbiguos++; a.conductual += r.vacio ? 2 : 4;
    await a.friccion(r.vacio ? 'toque_sin_respuesta' : 'toque_en_otro_control', `${etiqueta} (${r.w}×${r.h}px)${r.cae ? ` → ${r.cae}` : ''}`, { captura: false });
  }
  return r;
}

/* =====================================================================================================================
   C · Formularios
   ===================================================================================================================== */

const CASOS_C = ['correo_invalido', 'clave_debil', 'ambos_invalidos', 'valido', 'whatsapp_incompleto', 'atras_en_fecha', 'recarga_en_fecha', 'interrupcion', 'recarga_en_registro'];

/** Mensajes de error visibles: alertas, textos enlazados por aria-describedby de un campo inválido y textos con clase de error. */
async function mensajeDe(page) {
  return page.evaluate(() => {
    const vis = e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
    // Con un diálogo abierto (registro, ingreso), solo cuenta lo que está en el diálogo: el carrusel de atrás también avisa por aria-live.
    const dlgs = [...document.querySelectorAll('[role=dialog]')].filter(vis);
    const root = dlgs.at(-1) ?? document;
    const campo = e => (e.labels?.[0]?.innerText || e.getAttribute('aria-label') || e.getAttribute('placeholder') || e.id || e.tagName).trim().slice(0, 40);
    const invalidos = [...root.querySelectorAll('[aria-invalid=true]')].filter(vis);
    const descr = invalidos.flatMap(e => (e.getAttribute('aria-describedby') || '').split(' ').filter(Boolean).map(id => document.getElementById(id)?.innerText?.trim())).filter(Boolean);
    const alerts = [...root.querySelectorAll('[role=alert],[aria-live=assertive],[aria-live=polite]')].filter(vis).map(e => e.innerText.trim()).filter(Boolean);
    const clase = [...root.querySelectorAll('[class*=error],[class*=Error],[class*=-err]')].filter(vis).filter(e => e.childElementCount === 0).map(e => e.innerText.trim()).filter(Boolean);
    return { alerts: [...new Set([...alerts, ...descr, ...clase])].slice(0, 5), invalid: invalidos.map(campo) };
  }).catch(() => ({ alerts: [], invalid: [] }));
}
const valores = async page => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox])')].map(e => [e.placeholder || e.getAttribute('aria-label') || e.id || e.name, e.value])));
const dice = (msg, re) => msg.alerts.some(t => re.test(t));

/* ===================================================================================================================== */

export const ESCENARIOS = {
  async publicar2(a, ctx) {
    const { page, p } = a; const h = a.hitos; const datos = a.datos;
    datos.reaperturas = [];
    datos.nav = navDe(a.rng);
    const t0 = Date.now();
    await registro(a, ctx.cuenta, h);
    await onboarding(a, h);
    const cPanel = a.conductual, tPanel = Date.now();
    const plan = await a.paso('elegir_plan', () => elegirPlan(a, h));
    datos.plan = plan;
    datos.decisionConductual = +(a.conductual - cPanel).toFixed(1);
    if (datos.nav === 'volver_planes') {
      // Vuelve a la lista con «‹ Planes», mira el otro plan, y vuelve al suyo: ¿puede cambiar de plan y la revisión muestra el correcto?
      await a.paso('cambiar_plan', async () => {
        const dlg = page.getByRole('dialog');
        await a.tocar(dlg.getByRole('button', { name: /Planes/ }), '‹ Planes');
        datos.listaTrasPlanes = await page.getByRole('button', { name: /^Elegir / }).first().isVisible({ timeout: 3000 }).catch(() => false);
        await a.tocar(page.getByRole('button', { name: `Elegir ${otro(plan)}` }), `Elegir ${otro(plan)}`);
        const t1 = (await dlg.getByRole('heading', { name: /^Publicar / }).first().innerText().catch(() => '')).trim();
        datos.cambioA = t1;
        if (t1 !== `Publicar ${otro(plan)}`) await a.friccion('plan_incorrecto', `eligió ${otro(plan)} y muestra «${t1}»`);
        await a.tocar(dlg.getByRole('button', { name: /Planes/ }), '‹ Planes');
        await a.tocar(page.getByRole('button', { name: `Elegir ${plan}` }), `Elegir ${plan}`);
        await a.leer('revision');
      });
    }
    const cDatos = a.conductual, tDatos = Date.now();
    let vueltas = 0;
    for (; vueltas < 6; vueltas++) {
      const page = a.page; // puede cambiar si sigue en otra pestaña
      const dlg = page.getByRole('dialog');
      const links = dlg.locator('a', { hasText: /^(Elegir regalos|Configurar cobro|Definir la fecha|Cargar el lugar|Completar el evento)$/ });
      const n = await links.count();
      if (n === 0) break;
      if (vueltas === 0) { datos.pendientesIniciales = n; a.duda(`aparecen ${n} pendientes antes de pagar`); }
      const idx = datos.nav === 'orden_distinto' ? Math.floor(a.rng() * n) : 0;
      const cta = (await links.nth(idx).innerText()).trim();
      a.tarea(`pendiente:${cta}`);
      await a.tocar(links.nth(idx), cta);
      await a.paso(`pendiente:${cta}`, () => resolverUno(a, cta));
      hit(h, `resuelto:${cta}`);
      if (p.retrocede && a.rng() < 0.5) await a.volver();
      await page.waitForTimeout(500);
      if (datos.nav === 'recarga' && vueltas === 0) {
        await page.waitForTimeout(2000); // deja llegar el guardado diferido
        await page.reload({ waitUntil: 'domcontentloaded' }); a.reintentos++;
        await a.encontrar(page.locator('.pn-top').getByRole('button', { name: 'Publicar', exact: true }), 'panel tras recargar', { timeout: 30_000 });
        await reabrir(a, plan, 'tras_recargar');
        continue;
      }
      if (datos.nav === 'nueva_pestana' && vueltas === 0) {
        // Abre el panel en otra pestaña (como al tocar un link con «abrir en pestaña nueva») y sigue ahí.
        await page.waitForTimeout(2000);
        const p2 = await page.context().newPage();
        await p2.goto(new URL('/panel', page.url()).toString(), { waitUntil: 'domcontentloaded' });
        await page.close(); a.page = p2;
        await a.encontrar(p2.locator('.pn-top').getByRole('button', { name: 'Publicar', exact: true }), 'panel en pestaña nueva', { timeout: 30_000 });
        await reabrir(a, plan, 'pestana_nueva');
        continue;
      }
      await reabrir(a, plan, 'tras_pendiente');
      if (datos.nav === 'varias_salidas') {
        for (let k = 0; k < 1 + Math.floor(a.rng() * 2); k++) {
          await a.page.keyboard.press('Escape'); await a.page.waitForTimeout(400);
          await reabrir(a, plan, 'cerrar_y_abrir');
        }
      }
    }
    datos.vueltas = vueltas;
    datos.cargaConductual = +(a.conductual - cDatos).toFixed(1);
    datos.cargaTecnicaMs = Date.now() - tDatos;
    const pago = await a.paso('pagar', () => pagar2(a, h, plan));
    Object.assign(datos, pago, { totalTecnicoMs: Date.now() - t0, checkoutTecnicoMs: Date.now() - tPanel, totalConductual: +a.conductual.toFixed(1) });
    const w = await api(a.page, '/api/wedding');
    const exito = w?.access?.state === 'active';
    if (exito) { hit(h, 'publicado'); ctx.guardarCuenta({ ...ctx.cuenta, estado: 'publicado', plan, slug: w.slug }); }
    else await a.friccion('no_publicado', `estado ${w?.access?.state}`);
    return { exito, hitos: h, datos };
  },

  async tactil(a, ctx) {
    const { page } = a; const h = a.hitos;
    a.p.unaMano = a.rng() < 0.5;
    a.datos.unaMano = a.p.unaMano;
    let ok = 0;
    // 1 · Catálogo
    await a.paso('catalogo', async () => {
      await page.goto('/panel/regalos?tab=catalogo', { waitUntil: 'domcontentloaded' });
      await a.encontrar(page.getByRole('tab', { name: /^Catálogo/ }), 'pestaña Catálogo', { timeout: 30_000 });
      await a.leer('catalogo'); await inventario(a, 'catalogo');
      for (const loc of [page.getByRole('button', { name: /^Agregar el pack / }), page.getByRole('button', { name: 'Regalos individuales' }), page.getByRole('tab', { name: /^Mi lista/ })]) await toquePrueba(a, loc, await loc.first().innerText().catch(() => '?'));
      await a.tocar(page.getByRole('button', { name: 'Regalos individuales' }), 'Regalos individuales');
      await a.leer('individuales'); await inventario(a, 'catalogo_individuales');
      const add = page.getByRole('button', { name: /^Agregar .* a tu lista$/ });
      await toquePrueba(a, add.nth(1), 'Agregar regalo individual');
      await a.tocar(add.nth(Math.floor(a.rng() * 4)), 'Agregar regalo individual');
      const moneda = page.getByRole('radio', { name: /^Pesos/ });
      if (await moneda.isVisible({ timeout: 2500 }).catch(() => false)) { await inventario(a, 'moneda'); await toquePrueba(a, moneda, 'Pesos'); await a.tocar(moneda, 'Pesos'); }
      ok++;
    });
    hit(h, 'catalogo');
    // 2 · Mi lista
    await a.paso('mi_lista', async () => {
      await a.tocar(page.getByRole('tab', { name: /^Mi lista/ }), 'Mi lista');
      await a.leer('mi_lista'); await inventario(a, 'mi_lista');
      const quitar = page.getByRole('button', { name: /^Quitar / });
      await toquePrueba(a, quitar, 'Quitar regalo');
      await toquePrueba(a, page.getByRole('button', { name: /^Editar / }), 'Editar regalo');
      if (await quitar.count()) { await a.tocar(quitar.first(), 'Quitar'); await a.tocar(page.getByRole('button', { name: 'Deshacer' }), 'Deshacer'); }
      ok++;
    });
    hit(h, 'mi_lista');
    // 3 · Aportes (panel)
    await a.paso('aportes', async () => {
      await a.tocar(page.getByRole('tab', { name: /^Aportes/ }), 'Aportes');
      await a.leer('aportes'); await inventario(a, 'aportes');
      for (const loc of [page.getByRole('button', { name: /^(Todos|Pendientes|Confirmados|Recibidos)/ }), page.getByRole('searchbox').or(page.getByPlaceholder(/Buscar/i))]) await toquePrueba(a, loc, await loc.first().getAttribute('aria-label').catch(() => null) ?? await loc.first().innerText().catch(() => 'filtro'));
      ok++;
    });
    hit(h, 'aportes');
    // 4 · Regalo del invitado (sitio público), hasta los datos: no se envía nada.
    await a.paso('regalar', async () => {
      const slug = (await api(page, '/api/wedding'))?.slug;
      await page.goto(`/sitio/${slug}/regalos`, { waitUntil: 'domcontentloaded' });
      await a.leer('regalos_publicos'); await inventario(a, 'regalos_publicos');
      await toquePrueba(a, page.getByRole('button', { name: 'Regalar' }), 'Regalar');
      await a.tocar(page.getByRole('button', { name: 'Regalar' }).first(), 'Regalar');
      const dlg = page.getByRole('dialog'); await a.leer('aporte_1'); await inventario(a, 'aporte_monto');
      await toquePrueba(a, dlg.getByRole('button', { name: 'Continuar' }), 'Continuar');
      await a.tocar(dlg.getByRole('button', { name: 'Continuar' }), 'Continuar');
      await a.leer('aporte_modo'); await inventario(a, 'aporte_modo');
      await toquePrueba(a, dlg.getByRole('button', { name: /Regalo solo/ }), 'Regalo solo');
      await a.tocar(dlg.getByRole('button', { name: /Regalo solo/ }), 'Regalo solo');
      await inventario(a, 'aporte_datos');
      ok++;
    });
    hit(h, 'regalar');
    return { exito: ok === 4, hitos: h, datos: a.datos };
  },

  async formularios(a, ctx) {
    const { page } = a; const h = a.hitos; const d = a.datos;
    const caso = CASOS_C[ctx.run.i % CASOS_C.length];
    d.caso = caso; d.obs = [];
    const c = ctx.cuenta;
    const obs = (k, v) => d.obs.push({ k, ...v });
    const email = page.getByPlaceholder('Correo electrónico'), clave = page.getByPlaceholder('Clave');
    await page.goto('/?cuenta=crear', { waitUntil: 'domcontentloaded' });
    await a.encontrar(email, 'formulario de registro', { timeout: 30_000 });
    // Para medir los mensajes de error, se escribe con la página ya cargada: la pérdida de texto con red lenta (F-04) se mide en A, no acá.
    await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(500);
    await a.leer('registro'); hit(h, 'registro_abierto');
    const enviar = async () => { await a.tocar(page.getByRole('button', { name: 'Registrarme', exact: true }), 'Registrarme'); return page.waitForURL(/\/crear(\?|$|\/)/, { timeout: 12_000 }).then(() => true).catch(() => false); };
    const probar = async (mail, pass, etiqueta) => {
      await a.escribir(email, mail, 'correo'); await a.escribir(clave, pass, 'clave');
      const paso = await enviar();
      await page.waitForTimeout(600);
      const m = await mensajeDe(page);
      const v = await valores(page);
      obs(etiqueta, { paso, msg: m, conservaCorreo: v['Correo electrónico'] === mail, conservaClave: v['Clave'] === pass, captura: null });
      if (!paso) { a.erroresCarga++; a.reintentos++; await a.friccion(`form_${etiqueta}`, `${m.alerts.join(' / ') || 'sin mensaje'} · inválidos: ${m.invalid.join(',') || 'ninguno marcado'}`); d.obs.at(-1).captura = a.fricciones.at(-1).captura; }
      return { paso, m };
    };
    if (caso === 'recarga_en_registro') {
      await a.escribir(email, c.email, 'correo'); await a.escribir(clave, c.password, 'clave');
      await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1500);
      const v = await valores(page);
      obs('recarga_registro', { conservaCorreo: v['Correo electrónico'] === c.email, conservaClave: v['Clave'] === c.password, sigueAbierto: await email.isVisible().catch(() => false) });
      if (!(await email.isVisible().catch(() => false))) { await page.goto('/?cuenta=crear'); await a.encontrar(email, 'registro'); }
    }
    if (caso === 'correo_invalido' || caso === 'ambos_invalidos') await probar(c.email.replace('@', ''), caso === 'ambos_invalidos' ? 'clave' : c.password, caso);
    if (caso === 'clave_debil') await probar(c.email, 'clave', caso);
    if (caso === 'ambos_invalidos') await probar(c.email, 'clave', 'solo_clave_debil');
    const fin = await probar(c.email, c.password, 'valido');
    if (!fin.paso) throw new Friccion('registro_fallido', fin.m.alerts.join(' / ') || 'no pasó a /crear');
    hit(h, 'cuenta_creada');
    if (['valido', 'correo_invalido', 'clave_debil', 'ambos_invalidos', 'recarga_en_registro'].includes(caso)) { return { exito: true, hitos: h, datos: d }; }
    // Datos iniciales
    const n1 = pick(a.rng, NOMBRES), n2 = pick(a.rng, NOMBRES);
    await a.leer('onb_nombres');
    await a.escribir(page.locator('#on-first'), n1, 'Tu nombre'); await a.escribir(page.locator('#on-second'), n2, 'Pareja');
    if (caso === 'whatsapp_incompleto') {
      await a.escribir(page.locator('#on-phone'), '11 55', 'WhatsApp incompleto');
      await a.tocar(page.getByRole('button', { name: 'Continuar' }), 'Continuar');
      await page.waitForTimeout(800);
      const m = await mensajeDe(page);
      const avanzo = /\/crear\/fecha/.test(page.url());
      obs('whatsapp_incompleto', { avanzo, msg: m, conservaNombres: (await page.locator('#on-first').inputValue().catch(() => '')) === n1 });
      if (!avanzo) { a.erroresCarga++; await a.friccion('form_whatsapp_incompleto', `${m.alerts.join(' / ') || 'sin mensaje'} · inválidos: ${m.invalid.join(',') || 'ninguno'}`); d.obs.at(-1).captura = a.fricciones.at(-1).captura; }
    }
    if (!/\/crear\/fecha/.test(page.url())) {
      await a.escribir(page.locator('#on-phone'), '11 5555 4444', 'WhatsApp');
      if (caso === 'interrupcion') {
        // Cierra la pestaña antes de continuar y vuelve más tarde (misma sesión): ¿dónde retoma y con qué datos?
        const ctxB = page.context(); await page.close();
        const p2 = await ctxB.newPage(); a.page = p2;
        await p2.goto('/panel', { waitUntil: 'domcontentloaded' }); await p2.waitForTimeout(3000);
        const v = await valores(p2);
        obs('interrupcion', { aterriza: new URL(p2.url()).pathname, conservaNombres: Object.values(v).includes(n1) });
        hit(h, 'retomo');
        return { exito: true, hitos: h, datos: d };
      }
      await a.tocar(page.getByRole('button', { name: 'Continuar' }), 'Continuar');
      await page.waitForURL(/\/crear\/fecha/, { timeout: 20_000 }).catch(() => { throw new Friccion('no_avanza', 'nombres → fecha'); });
    }
    hit(h, 'onb_nombres');
    const fecha = isoInDays(200);
    await a.escribir(page.locator('#on-date'), fecha, 'Fecha');
    if (caso === 'atras_en_fecha') {
      await a.volver(); await page.waitForTimeout(1200);
      const v = await valores(page);
      obs('atras', { ruta: new URL(page.url()).pathname, conservaNombres: (await page.locator('#on-first').inputValue().catch(() => '')) === n1, valores: Object.keys(v).length });
      await page.goForward({ waitUntil: 'domcontentloaded' }).catch(() => {}); await page.waitForTimeout(1200);
      obs('adelante', { ruta: new URL(page.url()).pathname, conservaFecha: (await page.locator('#on-date').inputValue().catch(() => '')) === fecha });
    }
    if (caso === 'recarga_en_fecha') {
      await page.waitForTimeout(1500);
      await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForTimeout(2500);
      obs('recarga_fecha', { ruta: new URL(page.url()).pathname, conservaFecha: (await page.locator('#on-date').inputValue().catch(() => '')) === fecha });
    }
    if (/\/crear\/fecha/.test(page.url())) {
      if ((await page.locator('#on-date').inputValue().catch(() => '')) !== fecha) await a.escribir(page.locator('#on-date'), fecha, 'Fecha');
      await a.tocar(page.getByRole('button', { name: 'Continuar' }), 'Continuar');
      await page.waitForURL(/\/crear\/foto/, { timeout: 20_000 }).catch(() => { throw new Friccion('no_avanza', 'fecha → foto'); });
    }
    hit(h, 'onb_fecha');
    await a.tocar(page.getByRole('button', { name: 'Omitir por ahora' }), 'Omitir por ahora');
    await page.waitForURL(/\/panel/, { timeout: 20_000 }).catch(() => {});
    await page.waitForTimeout(2500);
    const w = await api(page, '/api/wedding');
    obs('servidor', { nombres: w?.draft?.couple?.first === n1 && w?.draft?.couple?.second === n2, fecha: w?.draft?.date === fecha, guardado: { first: w?.draft?.couple?.first, second: w?.draft?.couple?.second, date: w?.draft?.date } });
    return { exito: true, hitos: h, datos: d };
  },

  /** C · ingreso con clave equivocada y con el correo en mayúsculas o con espacios (cuenta del pool). */
  async ingreso(a, ctx) {
    const { page } = a; const h = a.hitos; const d = a.datos; d.obs = [];
    const c = ctx.cuentaPool;
    await page.goto('/?cuenta=ingresar', { waitUntil: 'domcontentloaded' });
    const email = page.getByPlaceholder('Correo electrónico'), clave = page.getByPlaceholder('Clave');
    await a.encontrar(email, 'formulario de ingreso', { timeout: 30_000 }); await a.leer('ingresar');
    await a.escribir(email, c.email, 'correo'); await a.escribir(clave, 'Otra1234x', 'clave equivocada');
    const t0 = Date.now();
    await a.tocar(page.getByRole('button', { name: 'Ingresar', exact: true }), 'Ingresar');
    const vio = await page.getByRole('alert').first().waitFor({ state: 'visible', timeout: 30_000 }).then(() => true).catch(() => false);
    const m = await mensajeDe(page); const v = await valores(page);
    d.obs.push({ k: 'clave_equivocada', vio, ms: Date.now() - t0, msg: m, conservaCorreo: v['Correo electrónico'] === c.email, conservaClave: v['Clave'] === 'Otra1234x' });
    if (!vio) await a.friccion('form_clave_equivocada', 'sin mensaje en 30 s');
    const variante = a.rng() < 0.5 ? `  ${c.email.toUpperCase()} ` : c.email;
    d.correoUsado = variante === c.email ? 'normal' : 'mayusculas_y_espacios';
    await a.escribir(email, variante, 'correo'); await a.escribir(clave, c.password, 'clave');
    await a.tocar(page.getByRole('button', { name: 'Ingresar', exact: true }), 'Ingresar');
    const ok = await page.waitForURL(/\/panel/, { timeout: 30_000 }).then(() => true).catch(() => false);
    d.obs.push({ k: `ingreso_${d.correoUsado}`, ok, msg: ok ? null : await mensajeDe(page) });
    if (!ok) { const al = (await mensajeDe(page)).alerts.join(' / '); throw new Friccion(/muchos intentos/i.test(al) ? 'limite_auth' : 'ingreso_fallido', `${d.correoUsado}: ${al || 'no entró'}`); }
    hit(h, 'ingreso');
    return { exito: true, hitos: h, datos: d };
  },

  /** D · ¿Encuentra seguridad, datos, condiciones y qué pasa después de pagar? Busca en la landing y, si no, en el pie de página. */
  async confianza(a) {
    const { page, p } = a; const h = a.hitos; const d = a.datos; d.temas = {};
    const TEMAS = {
      seguridad: /Mercado Pago|pago seguro|directo a (tu|su) cuenta|no pasa por (Weda|nosotros)|transferencia/i,
      datos: /datos personales|privacidad|tus datos|protección de (los )?datos|Ley 25\.326/i,
      condiciones: /términos|condiciones|arrepentimiento|reembolso|devoluci/i,
      despues_de_pagar: /después de pagar|una vez (que )?pag|apenas (pag|se acredit|se confirm)|(cuando|al) (se )?confirm(a|arse) el pago|cuando se acredita el pago|se publica (al instante|en el momento|apenas|al pagar)/i,
      como_se_publica: /se publica|publicá(lo|la)?|queda publicad|publicar tu/i,
      despues_de_publicar: /compart(í|ir|ilo|irlo|ila|irla)\b|link para compartir|tus invitados (pueden|confirman|regalan|eligen)|seguí editando|se actualiza/i,
    };
    const max = p.lectura === 'todo' ? 30 : p.lectura === 'parcial' ? 10 : 3;
    await page.goto('/', { waitUntil: 'domcontentloaded' }); await a.leer('landing');
    const vh = await page.evaluate(() => innerHeight);
    const pendientes = new Set(Object.keys(TEMAS));
    const c0 = a.conductual;
    for (let i = 0; i < max && pendientes.size; i++) {
      const vistos = await page.evaluate(src => {
        const out = {};
        // Solo contenido: un link o un botón con la palabra («Privacidad», «Términos») no explica nada; se registran aparte como puerta.
        const els = [...document.querySelectorAll('h1,h2,h3,p,li,span,dd,dt,small')].filter(e => !e.closest('a,button,nav,footer')).filter(e => { const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && e.childElementCount === 0; });
        for (const [k, s] of Object.entries(src)) { const rx = new RegExp(s, 'i'); const e = els.find(x => rx.test(x.innerText)); if (e) out[k] = e.innerText.trim().slice(0, 140); }
        return out;
      }, Object.fromEntries([...pendientes].map(k => [k, TEMAS[k].source])));
      for (const [k, txt] of Object.entries(vistos)) { d.temas[k] = { donde: 'landing', pantalla: i + 1, segundos: +(a.conductual - c0).toFixed(1), texto: txt }; pendientes.delete(k); hit(h, k); }
      await a.leer(`landing_${i}`);
      await page.mouse.wheel(0, vh * 0.85); await page.waitForTimeout(250); a.conductual += 0.8;
    }
    // Lo que no encontró en la landing: lo busca en los links del pie (solo si lee algo; quien no lee no baja al pie).
    if (pendientes.size && p.lectura !== 'nada') {
      for (const [link, ruta] of [['Términos y condiciones', '/terminos'], ['Privacidad', '/privacidad'], ['Botón de arrepentimiento', '/arrepentimiento']]) {
        if (!pendientes.size) break;
        a.tarea(`pie:${ruta}`);
        await page.goto('/', { waitUntil: 'domcontentloaded' });
        await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(400); a.conductual += 3;
        await a.tocar(page.getByRole('link', { name: link, exact: true }), link);
        await page.waitForURL(new RegExp(ruta), { timeout: 15_000 }).catch(() => {});
        await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(800);
        await a.leer(`pie_${ruta}`);
        const txt = await page.evaluate(() => { const m = document.querySelector('main') ?? document.body; const c = m.cloneNode(true); c.querySelectorAll('nav,footer,header').forEach(x => x.remove()); return c.innerText; });
        d.paginas = d.paginas ?? []; d.paginas.push({ ruta, palabras: (txt.match(/[\p{L}\p{N}]+/gu) ?? []).length });
        for (const k of [...pendientes]) { const m = TEMAS[k].exec(txt); if (m) { d.temas[k] = { donde: ruta, segundos: +(a.conductual - c0).toFixed(1), texto: txt.slice(Math.max(0, m.index - 60), m.index + 100).replace(/\s+/g, ' ') }; pendientes.delete(k); hit(h, k); } }
      }
    }
    for (const k of pendientes) { d.temas[k] = { donde: null }; await a.friccion('no_descubre', k, { captura: false }); }
    const n = Object.values(d.temas).filter(t => t.donde).length;
    d.encontrados = n;
    return { exito: n === Object.keys(TEMAS).length, hitos: h, datos: d };
  },

  /** D · Ya publicado: ¿entiende qué puede hacer (compartir, ver, seguir editando)? Cuenta publicada del pool. */
  async postpago(a) {
    const { page } = a; const h = a.hitos; const d = a.datos;
    await page.goto('/panel', { waitUntil: 'domcontentloaded' });
    await a.encontrar(page.getByRole('heading', { level: 1 }), 'Inicio', { timeout: 30_000 });
    const t = await a.leer('inicio_publicado');
    d.inicio = { dicePublicado: /publicad/i.test(t), compartir: /compart|WhatsApp|copiar/i.test(t) };
    const pub = page.locator('.pn-top').getByRole('button', { name: /Publicado|Publicar/ }).first();
    await a.tocar(pub, 'Publicado');
    const dlg = page.getByRole('dialog');
    await a.encontrar(dlg, 'Tu publicación');
    await a.leer('tu_publicacion');
    const td = await dlg.innerText().catch(() => '');
    d.tuPublicacion = {
      verSitio: await dlg.getByRole('link', { name: /Ver mi sitio/ }).isVisible().catch(() => false),
      copiar: await dlg.getByRole('button', { name: /Copiar link/ }).isVisible().catch(() => false),
      compartirWhatsApp: /WhatsApp/i.test(td),
      explicaQueSigue: /invitados|compart|se actualiza|seguí/i.test(td),
      texto: td.replace(/\s+/g, ' ').slice(0, 400),
    };
    hit(h, 'vio_publicacion');
    if (!d.tuPublicacion.compartirWhatsApp) await a.friccion('no_descubre', 'compartir por WhatsApp desde «Tu publicación»', { captura: true });
    if (!d.tuPublicacion.explicaQueSigue) await a.friccion('no_descubre', 'qué puede hacer ahora que está publicado', { captura: false });
    await a.tocar(dlg.getByRole('button', { name: /Copiar link/ }), 'Copiar link');
    hit(h, 'copio_link');
    return { exito: d.tuPublicacion.verSitio && d.tuPublicacion.copiar, hitos: h, datos: d };
  },
};

export const NECESITA = { publicar2: 'nueva', tactil: 'pool', formularios: 'nueva', ingreso: 'pool_login', confianza: 'nada', postpago: 'pool' };
export { resolverUno };
