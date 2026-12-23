// Escenarios: recorridos REALES de la app. Cada uno devuelve { exito, hitos, datos } y verifica el resultado contra la API (no contra la pantalla).
// «hitos» marca hasta dónde llegó la persona (para los embudos). Nada se da por exitoso sin la verificación del servidor.
import { Abandono, Friccion } from './actor.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const NOMBRES = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elena', 'Fede', 'Gala', 'Hernán', 'Inés', 'Juan', 'Lola', 'Mateo', 'Nina', 'Oscar', 'Pilar', 'Quique', 'Rocío', 'Sofi', 'Tomás', 'Uma'];
const APELLIDOS = ['Pérez', 'Gómez', 'Sosa', 'Díaz', 'Luna', 'Ríos', 'Paz', 'Vega', 'Rey', 'Sanz'];
const pick = (rng, a) => a[Math.floor(rng() * a.length)];
const isoInDays = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const api = async (page, url) => { const r = await page.request.get(url); return r.ok() ? r.json() : null; };
const hit = (h, k) => { h[k] = true; };

/* ---------- piezas reutilizables ---------- */

async function registro(a, cuenta, h) {
  const { page } = a;
  a.tarea('registro');
  await a.paso('landing', async () => { await page.goto('/', { waitUntil: 'domcontentloaded' }); await a.leer('landing'); });
  hit(h, 'landing');
  await a.paso('abrir_registro', async () => {
    await a.tocar(page.getByRole('link', { name: 'Crear mi evento' }), 'Crear mi evento');
    await a.leer('registro');
  });
  hit(h, 'registro_abierto');
  await a.paso('registrarse', async () => {
    // Errores de carga habituales, según el perfil: correo mal escrito y clave débil.
    if (a.seEquivoca()) {
      await a.escribir(page.getByPlaceholder('Correo electrónico'), cuenta.email.replace('@', ''), 'correo');
      await a.escribir(page.getByPlaceholder('Clave'), cuenta.password, 'clave');
      await a.tocar(page.getByRole('button', { name: 'Registrarme', exact: true }), 'Registrarme');
      const err = await page.getByText(/correo válido/i).first().isVisible({ timeout: 4000 }).catch(() => false);
      a.erroresCarga++; a.reintentos++;
      if (!err) await a.friccion('validacion_silenciosa', 'correo inválido sin mensaje visible');
      await a.leer('registro_error');
    }
    if (a.seEquivoca()) {
      await a.escribir(page.getByPlaceholder('Correo electrónico'), cuenta.email, 'correo');
      await a.escribir(page.getByPlaceholder('Clave'), 'clave', 'clave débil');
      await a.tocar(page.getByRole('button', { name: 'Registrarme', exact: true }), 'Registrarme');
      const err = await page.getByText(/8 o más caracteres|Mínimo 8/i).first().isVisible({ timeout: 4000 }).catch(() => false);
      a.erroresCarga++; a.reintentos++;
      if (!err) await a.friccion('validacion_silenciosa', 'clave débil sin mensaje visible');
      await a.leer('registro_error');
    }
    await a.escribir(page.getByPlaceholder('Correo electrónico'), cuenta.email, 'correo');
    await a.escribir(page.getByPlaceholder('Clave'), cuenta.password, 'clave');
    await a.asegurar([[page.getByPlaceholder('Correo electrónico'), cuenta.email, 'correo'], [page.getByPlaceholder('Clave'), cuenta.password, 'clave']]);
    await a.tocar(page.getByRole('button', { name: 'Registrarme', exact: true }), 'Registrarme');
    let ok = await page.waitForURL(/\/crear(\?|$|\/)/, { timeout: 30_000 }).then(() => true).catch(() => false);
    if (!ok && (await page.getByPlaceholder('Correo electrónico').inputValue().catch(() => 'x')) === '') {
      // Lo escrito se perdió (la página terminó de cargar después): la persona lo vuelve a escribir.
      await a.friccion('texto_borrado', `registro: correo y clave quedaron vacíos al enviar (red ${a.p.red})`);
      a.reintentos++;
      await a.escribir(page.getByPlaceholder('Correo electrónico'), cuenta.email, 'correo');
      await a.escribir(page.getByPlaceholder('Clave'), cuenta.password, 'clave');
      await a.tocar(page.getByRole('button', { name: 'Registrarme', exact: true }), 'Registrarme');
      ok = await page.waitForURL(/\/crear(\?|$|\/)/, { timeout: 30_000 }).then(() => true).catch(() => false);
    }
    if (!ok) {
      const alerta = await page.getByRole('alert').first().innerText().catch(() => '');
      throw new Friccion(/muchos intentos|too_many/i.test(alerta) ? 'limite_auth' : 'registro_fallido', alerta || 'no pasó a /crear');
    }
  });
  hit(h, 'cuenta_creada');
}

async function onboarding(a, h) {
  const { page, p } = a;
  a.tarea('onboarding');
  await a.paso('nombres', async () => {
    await a.leer('onb_nombres');
    await a.escribir(page.locator('#on-first'), pick(a.rng, NOMBRES), 'Tu nombre');
    await a.escribir(page.locator('#on-second'), pick(a.rng, NOMBRES), 'Nombre de tu pareja');
    const omitePhone = a.seEquivoca();
    if (!omitePhone) await a.escribir(page.locator('#on-phone'), '11 5555 4444', 'WhatsApp');
    await a.tocar(page.getByRole('button', { name: 'Continuar' }), 'Continuar');
    if (omitePhone) {
      a.erroresCarga++; a.reintentos++;
      const msg = await page.getByRole('alert').first().isVisible({ timeout: 3000 }).catch(() => false) || await page.locator('#on-phone[aria-invalid=true]').count() > 0;
      if (!msg) await a.friccion('validacion_silenciosa', 'sin WhatsApp no avanza y no se ve por qué');
      await a.leer('onb_nombres_error');
      a.duda('le piden el WhatsApp como obligatorio');
      await a.escribir(page.locator('#on-phone'), '11 5555 4444', 'WhatsApp');
      await a.tocar(page.getByRole('button', { name: 'Continuar' }), 'Continuar');
    }
    await page.waitForURL(/\/crear\/fecha/, { timeout: 20_000 }).catch(() => { throw new Friccion('no_avanza', 'nombres → fecha'); });
  });
  hit(h, 'onb_nombres');
  await a.paso('fecha', async () => {
    await a.leer('onb_fecha');
    if (p.fecha == null) await a.tocar(page.getByLabel('Todavía no la sabemos'), 'Todavía no la sabemos');
    else await a.escribir(page.locator('#on-date'), isoInDays(p.fecha), 'Fecha');
    if (p.lectura !== 'nada' && a.rng() < 0.6) await a.escribir(page.locator('#on-place'), 'Quinta Los Álamos', 'Lugar');
    await a.tocar(page.getByRole('button', { name: 'Continuar' }), 'Continuar');
    await page.waitForURL(/\/crear\/foto/, { timeout: 20_000 }).catch(() => { throw new Friccion('no_avanza', 'fecha → foto'); });
  });
  hit(h, 'onb_fecha');
  await a.paso('foto', async () => {
    await a.leer('onb_foto');
    await a.tocar(page.getByRole('button', { name: 'Omitir por ahora' }), 'Omitir por ahora');
    await page.waitForURL(/\/panel/, { timeout: 20_000 });
    await a.encontrar(page.getByRole('heading', { level: 1 }), 'título del Inicio', { timeout: 25_000 });
    await a.leer('panel_inicio');
  });
  hit(h, 'panel');
}

/** Abre «Publicar» y elige un plan según su sensibilidad al precio. Devuelve el plan elegido. */
async function elegirPlan(a, h) {
  const { page, p } = a;
  a.tarea('elegir_plan');
  await a.tocar(page.locator('.pn-top').getByRole('button', { name: 'Publicar', exact: true }), 'Publicar');
  const dlg = page.getByRole('dialog');
  await a.encontrar(dlg.getByRole('button', { name: /^Elegir / }), 'planes');
  const t = await a.leer('planes');
  hit(h, 'planes_vistos');
  a.pensar(2);
  if (p.comparaPlanes || p.lectura === 'todo') {
    for (const pl of ['Regalos', 'Celebración']) {
      await a.tocar(page.getByRole('button', { name: `Ver todo lo que incluye en ${pl}` }), `Ver todo lo que incluye en ${pl}`);
      await a.leer(`incluye_${pl}`);
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    }
    a.pensar(2);
  }
  if (p.consulta) a.duda('lo consulta con su pareja');
  if (p.sorpresaCosto && !/\$\s?1[24]0\.000/.test(t)) a.duda('no ve el precio en la elección');
  const plan = p.objetivo === 'regalos' || p.precio >= 4 ? 'Regalos' : 'Celebración';
  await a.tocar(page.getByRole('button', { name: `Elegir ${plan}` }), `Elegir ${plan}`);
  await a.leer('revision');
  hit(h, 'plan_elegido');
  return plan;
}

/** Sigue, en orden, los pendientes que muestra la revisión de publicar (como lo haría la persona). */
async function resolverPendientes(a, h) {
  const { page, p } = a;
  for (let vuelta = 0; vuelta < 6; vuelta++) {
    const dlg = page.getByRole('dialog');
    const links = dlg.locator('a', { hasText: /^(Elegir regalos|Configurar cobro|Definir la fecha|Cargar el lugar|Completar el evento)$/ });
    const n = await links.count();
    if (n === 0) return;
    const cta = (await links.first().innerText()).trim();
    if (vuelta === 0) a.duda(`aparecen ${n} pendientes antes de pagar`);
    a.tarea(`pendiente:${cta}`);
    await a.tocar(links.first(), cta);
    await a.paso(`pendiente:${cta}`, async () => {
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
        if (a.seEquivoca()) {
          await a.escribir(alias, 'a', 'alias corto'); await a.tocar(page.getByRole('button', { name: 'Guardar cuenta' }), 'Guardar cuenta');
          a.erroresCarga++; a.reintentos++;
          if (!(await page.getByRole('alert').first().isVisible({ timeout: 3000 }).catch(() => false)) && !(await page.locator('[aria-invalid=true]').count())) await a.friccion('validacion_silenciosa', 'alias inválido sin mensaje');
        }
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
        if (p.lectura !== 'nada') await a.escribir(sheet.getByPlaceholder('Calle 123, Ciudad'), 'Av. Siempre Viva 742, CABA', 'Dirección');
        if (a.rng() < 0.5) await sheet.locator('select').first().selectOption({ index: 70 }).catch(() => {});
        await a.tocar(sheet.getByRole('button', { name: 'Listo' }), 'Listo');
      }
    });
    hit(h, `resuelto:${cta}`);
    if (p.retrocede && a.rng() < 0.5) await a.volver();
    await page.waitForTimeout(500);
    // Vuelve a «Publicar»: el diálogo recuerda el plan elegido? Se mide como lo encuentra.
    await a.tocar(page.locator('.pn-top').getByRole('button', { name: 'Publicar', exact: true }), 'Publicar');
    const elegir = page.getByRole('button', { name: /^Elegir / });
    if (await elegir.first().isVisible({ timeout: 2500 }).catch(() => false)) {
      a.conductual += 3; // tiene que volver a elegir el plan
      await a.friccion('repite_eleccion', 'al volver de un pendiente, el plan elegido no se recuerda', { captura: false });
      const plan = a.p.objetivo === 'regalos' || a.p.precio >= 4 ? 'Regalos' : 'Celebración';
      await a.tocar(page.getByRole('button', { name: `Elegir ${plan}` }), `Elegir ${plan}`);
    }
    await a.leer('revision');
  }
}

async function pagar(a, h, plan) {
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
  // Resultado del «proveedor»: la mayoría aprueba; algunas rechazan, cancelan o recargan en el medio (reproducible por semilla).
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
    await a.encontrar(page.getByRole('button', { name: `Elegir ${plan}` }), 'planes al reintentar');
    await a.tocar(page.getByRole('button', { name: `Elegir ${plan}` }), `Elegir ${plan}`);
    await a.tocar(page.getByRole('dialog').getByRole('button', { name: /^Pagar \$/ }), 'Pagar (reintento)');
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

/* ---------- escenarios ---------- */

export const ESCENARIOS = {
  /** A · Descubrimiento: ¿entiende qué es, cuánto cuesta, ve un ejemplo, sabe qué pasa después de pagar y si es seguro? */
  async descubrir(a) {
    const { page, p } = a;
    const h = a.hitos; const datos = a.datos;
    await a.paso('landing', async () => { await page.goto('/', { waitUntil: 'domcontentloaded' }); });
    const vh = await page.evaluate(() => innerHeight);
    const encontrarTexto = async (re, etiqueta) => {
      // Baja de a una pantalla hasta encontrarlo o agotar su paciencia de scroll (meticuloso: toda la página; impaciente: 3 pantallas).
      const max = p.lectura === 'todo' ? 30 : p.lectura === 'parcial' ? 10 : 3;
      await page.evaluate(() => scrollTo(0, 0));
      for (let i = 0; i < max; i++) {
        const found = await page.evaluate(src => {
          const rx = new RegExp(src, 'i');
          return [...document.querySelectorAll('h1,h2,h3,p,li,span,a,button,dd,dt')].some(e => { const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && rx.test(e.innerText); });
        }, re.source);
        await a.leer(`landing_scroll_${i}`);
        if (found) { datos[etiqueta] = { pantallas: i + 1 }; hit(h, etiqueta); return true; }
        await page.mouse.wheel(0, vh * 0.85); await page.waitForTimeout(250);
        a.conductual += 0.8;
      }
      datos[etiqueta] = { pantallas: null };
      await a.friccion('no_descubre', etiqueta, { captura: false });
      return false;
    };
    try {
      await encontrarTexto(/sitio|lista de regalos|casamiento/, 'propuesta');
      await encontrarTexto(/\$\s?1[24]0\.000/, 'precio');
      await encontrarTexto(/Mercado Pago|seguro|directo a (tu|su) cuenta|transfer/, 'seguridad');
      await encontrarTexto(/se publica|publicalo|después de pagar|pago único/, 'despues_de_pagar');
      if (p.pestanas) { const p2 = await page.context().newPage(); await p2.goto('/ejemplo', { waitUntil: 'domcontentloaded' }); await p2.close(); }
      await page.evaluate(() => scrollTo(0, 0));
      await a.paso('ejemplo', async () => {
        await a.tocar(page.getByRole('link', { name: 'Ver ejemplo' }), 'Ver ejemplo');
        await page.waitForURL(/\/ejemplo/, { timeout: 20_000 });
        await a.leer('ejemplo');
        hit(h, 'ejemplo');
      });
      if (p.retrocede) await a.volver();
    } catch (e) { if (e instanceof Abandono) throw e; if (!(e instanceof Friccion)) throw e; datos.corte = e.message; }
    const exito = !!(h.propuesta && h.precio && h.ejemplo);
    return { exito, hitos: h, datos };
  },

  /** B+C · Alta: registro y primeros datos, hasta entrar al panel. Cuenta nueva. */
  async alta(a, ctx) {
    const h = a.hitos;
    await registro(a, ctx.cuenta, h);
    await onboarding(a, h);
    const w = await api(a.page, '/api/wedding');
    const exito = !!(w && w.draft);
    if (exito) ctx.guardarCuenta({ ...ctx.cuenta, estado: 'onboarded' });
    return { exito, hitos: h };
  },

  /** G · De cero a publicado: alta, elegir plan, resolver pendientes, pagar (proveedor de prueba) y verificar la publicación. */
  async publicar(a, ctx) {
    const h = a.hitos; const datos = a.datos;
    const t0 = Date.now(); const c0 = () => a.conductual;
    await registro(a, ctx.cuenta, h);
    await onboarding(a, h);
    const cPanel = a.conductual; const tPanel = Date.now();
    const plan = await a.paso('elegir_plan', () => elegirPlan(a, h));
    datos.decisionConductual = +(a.conductual - cPanel).toFixed(1);
    const cDatos = a.conductual; const tDatos = Date.now();
    await resolverPendientes(a, h);
    datos.cargaConductual = +(a.conductual - cDatos).toFixed(1);
    datos.cargaTecnicaMs = Date.now() - tDatos;
    const pago = await a.paso('pagar', () => pagar(a, h, plan));
    Object.assign(datos, pago, { plan, totalTecnicoMs: Date.now() - t0, checkoutTecnicoMs: Date.now() - tPanel, totalConductual: +c0().toFixed(1) });
    const w = await api(a.page, '/api/wedding');
    const exito = w?.access?.state === 'active';
    if (exito) { hit(h, 'publicado'); ctx.guardarCuenta({ ...ctx.cuenta, estado: 'publicado', plan, slug: w.slug }); }
    else await a.friccion('no_publicado', `estado ${w?.access?.state}`);
    return { exito, hitos: h, datos };
  },

  /** F · Lista de regalos: catálogo, regalo propio (con errores de monto), editar y quitar. Cuenta del pool. */
  async regalos(a) {
    const { page } = a; const h = a.hitos;
    const antes = (await api(page, '/api/wedding'))?.draft?.gifts?.items?.length ?? 0;
    await a.paso('ir_a_regalos', async () => { await page.goto('/panel/regalos', { waitUntil: 'domcontentloaded' }); await a.encontrar(page.getByRole('heading', { name: 'Lista de regalos' }), 'Lista de regalos', { timeout: 30_000 }); await a.leer('regalos'); });
    hit(h, 'regalos');
    await a.paso('catalogo', async () => {
      await a.tocar(page.getByRole('tab', { name: 'Catálogo' }), 'Catálogo'); await a.leer('catalogo');
      await a.tocar(page.getByRole('button', { name: 'Regalos individuales' }), 'Regalos individuales'); await a.leer('individuales'); a.pensar(6);
      await a.tocar(page.getByRole('button', { name: /^Agregar .* a tu lista$/ }).nth(Math.floor(a.rng() * 4)), 'Agregar regalo');
      const moneda = page.getByRole('radio', { name: /^Pesos/ });
      if (await moneda.isVisible({ timeout: 2500 }).catch(() => false)) { await a.leer('moneda'); await a.tocar(moneda, 'Pesos'); }
    });
    hit(h, 'agrego_catalogo');
    await a.paso('regalo_propio', async () => {
      await a.tocar(page.getByRole('button', { name: 'Crear regalo' }).first(), 'Crear regalo');
      const dlg = page.getByRole('dialog', { name: 'Crear un regalo propio' });
      await a.encontrar(dlg, 'formulario de regalo'); await a.leer('crear_regalo');
      const precio = dlg.getByPlaceholder('180000'), nombre = dlg.getByPlaceholder(/Auriculares/);
      if (a.seEquivoca()) {
        await a.escribir(precio, a.rng() < 0.5 ? '0' : 'abc', 'precio inválido');
        await a.escribir(nombre, 'Cafetera', 'nombre');
        await a.tocar(dlg.getByRole('button', { name: 'Agregar a mi lista' }), 'Agregar a mi lista');
        a.erroresCarga++; a.reintentos++;
        const visible = await dlg.getByRole('alert').first().isVisible({ timeout: 2500 }).catch(() => false) || (await dlg.locator('[aria-invalid=true]').count()) > 0;
        if (!visible && await dlg.isVisible().catch(() => false)) await a.friccion('validacion_silenciosa', 'precio inválido sin mensaje');
      }
      await a.escribir(precio, String(50000 + Math.floor(a.rng() * 20) * 10000), 'precio');
      await a.escribir(nombre, `Regalo ${Math.floor(a.rng() * 1000)}`, 'nombre');
      await a.tocar(dlg.getByRole('button', { name: 'Agregar a mi lista' }), 'Agregar a mi lista');
      await dlg.waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => { throw new Friccion('no_responde', 'el formulario no se cierra'); });
    });
    hit(h, 'creo_regalo');
    await a.paso('quitar_y_deshacer', async () => {
      await a.tocar(page.getByRole('tab', { name: /^Mi lista/ }), 'Mi lista'); await a.leer('mi_lista');
      const quitar = page.getByRole('button', { name: /^Quitar / });
      if (await quitar.count()) {
        await a.tocar(quitar.first(), 'Quitar');
        if (a.rng() < 0.5) await a.tocar(page.getByRole('button', { name: 'Deshacer' }), 'Deshacer');
      }
    });
    if (a.p.recarga) { await page.reload({ waitUntil: 'domcontentloaded' }); await a.leer('regalos_recarga'); }
    await page.waitForTimeout(2500); // el guardado en el servidor es diferido
    const despues = (await api(page, '/api/wedding'))?.draft?.gifts?.items?.length ?? 0;
    const exito = despues >= antes + 1;
    if (!exito) await a.friccion('no_persiste', `regalos antes ${antes}, después ${despues}`);
    return { exito, hitos: h, datos: { antes, despues } };
  },

  /** D · Personalizar el sitio: eventos, sumar una sección, recargar y comprobar que quedó guardado. */
  async sitio(a) {
    const { page } = a; const h = a.hitos;
    await a.paso('ir_a_sitio', async () => { await page.goto('/panel/sitio', { waitUntil: 'domcontentloaded' }); await a.encontrar(page.getByRole('heading', { name: 'Tu sitio' }), 'Tu sitio', { timeout: 30_000 }); await a.leer('sitio'); });
    hit(h, 'sitio');
    const lugar = `Estancia ${pick(a.rng, APELLIDOS)} ${Math.floor(a.rng() * 1000)}`;
    await a.paso('eventos', async () => {
      await a.tocar(page.getByRole('button', { name: /^Editar Eventos/ }), 'Editar Eventos'); await a.leer('eventos');
      const sheet = page.getByRole('dialog');
      // Los nombres sugeridos (Ceremonia, Fiesta…) solo aparecen con el título vacío; si ya tiene uno, se edita el lugar.
      const chip = sheet.getByRole('button', { name: 'Fiesta', exact: true });
      if (await chip.isVisible({ timeout: 1500 }).catch(() => false)) await a.tocar(chip, 'Fiesta');
      await a.escribir(sheet.getByPlaceholder('Parroquia San Isidro').first(), lugar, 'Lugar');
      await a.tocar(sheet.getByRole('button', { name: 'Listo' }), 'Listo');
    });
    hit(h, 'edito_eventos');
    await a.paso('sumar_seccion', async () => {
      const add = page.getByRole('button', { name: /^Agregar .* a tu sitio$/ });
      if (!(await add.count())) return;
      await a.tocar(add.nth(Math.floor(a.rng() * Math.min(3, await add.count()))), 'Agregar sección');
      await a.leer('seccion_nueva');
      const listo = page.getByRole('dialog').getByRole('button', { name: 'Listo' });
      if (await listo.isVisible({ timeout: 3000 }).catch(() => false)) await a.tocar(listo, 'Listo');
    });
    hit(h, 'sumo_seccion');
    await page.waitForTimeout(2500);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await a.encontrar(page.getByRole('heading', { name: 'Tu sitio' }), 'Tu sitio tras recargar', { timeout: 30_000 });
    const w = await api(page, '/api/wedding');
    const exito = JSON.stringify(w?.draft?.site?.events ?? []).includes(lugar);
    if (!exito) await a.friccion('no_persiste', 'el lugar del evento no quedó guardado');
    return { exito, hitos: h };
  },

  /** E · Invitados (requiere Celebración publicada): altas, duplicado, búsqueda, importar con errores. */
  async invitados(a) {
    const { page, p } = a; const h = a.hitos;
    const antes = (await api(page, '/api/wedding'))?.guests?.length ?? 0;
    await a.paso('ir_a_invitados', async () => { await page.goto('/panel/invitados', { waitUntil: 'domcontentloaded' }); await a.encontrar(page.getByRole('heading', { name: 'Invitados' }), 'Invitados', { timeout: 30_000 }); await a.leer('invitados'); });
    hit(h, 'invitados');
    const n = p.objetivo === 'invitados' ? 6 : 3;
    let cargados = 0;
    for (let i = 0; i < n; i++) {
      await a.paso(`alta_${i}`, async () => {
        await a.tocar(page.getByRole('button', { name: /^Agregar( invitado)?$/ }).first(), 'Agregar invitado');
        const dlg = page.getByRole('dialog');
        await a.leer('alta_invitado');
        const nombre = pick(a.rng, NOMBRES), apellido = a.seEquivoca() ? '' : pick(a.rng, APELLIDOS);
        await a.escribir(dlg.getByLabel('Nombre', { exact: true }), nombre, 'Nombre');
        if (process.env.SONDA) { await page.screenshot({ path: `auditoria-extrema/resultados/sonda-alta-${i}.png` }); console.log('SONDA', i, await dlg.count(), await page.evaluate(() => [...document.querySelectorAll('[role=dialog]')].map(d => d.querySelector('h2')?.innerText + '|' + d.getAttribute('data-state')))); }
        await a.escribir(dlg.getByLabel('Apellido'), apellido, 'Apellido');
        await a.tocar(dlg.getByRole('button', { name: 'Agregar', exact: true }), 'Agregar');
        if (!apellido) {
          a.erroresCarga++;
          const err = await dlg.getByRole('alert').first().isVisible({ timeout: 2000 }).catch(() => false) || (await dlg.locator('[aria-invalid=true]').count()) > 0;
          if (await dlg.isVisible().catch(() => false)) {
            if (!err) await a.friccion('validacion_silenciosa', 'invitado sin apellido: no se agrega y no se ve por qué');
            await a.escribir(dlg.getByLabel('Apellido'), pick(a.rng, APELLIDOS), 'Apellido'); a.reintentos++;
            await a.tocar(dlg.getByRole('button', { name: 'Agregar', exact: true }), 'Agregar');
          }
        }
        // La persona ve cerrarse el diálogo y el aviso antes de volver a tocar «Agregar» (el motor no debe tocar durante la animación de cierre).
        await dlg.first().waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {});
        a.pensar(1.5); await page.waitForTimeout(600);
        cargados++;
      });
    }
    hit(h, 'cargo_invitados');
    await a.paso('buscar', async () => {
      const q = page.getByRole('searchbox').or(page.getByPlaceholder(/Buscar/i)).first();
      await a.escribir(q, NOMBRES[0].slice(0, 3), 'buscar'); await a.leer('busqueda'); await q.fill('');
    }).catch(async e => { if (e instanceof Friccion) await a.friccion(e.tipo, e.detalle); else throw e; });
    // Se espera a que el guardado llegue al servidor (hasta 20 s): un faltante después de eso es pérdida real, no demora.
    let despues = 0; const tq = Date.now();
    for (;;) { await page.waitForTimeout(1500); despues = (await api(page, '/api/wedding'))?.guests?.length ?? 0; if (despues >= antes + cargados || Date.now() - tq > 20_000) break; }
    a.datos.esperaGuardadoMs = Date.now() - tq;
    const exito = despues >= antes + cargados;
    if (!exito) await a.friccion('no_persiste', `invitados antes ${antes}, cargados ${cargados}, después ${despues}`);
    return { exito, hitos: h, datos: { antes, despues, cargados } };
  },

  /** H · Invitado confirma asistencia en un sitio publicado (sin cuenta). */
  async rsvp(a, ctx) {
    const { page } = a; const h = a.hitos;
    const slug = ctx.publicado?.slug; if (!slug) throw new Error('sin sitio publicado en el pool');
    await a.paso('abrir_sitio', async () => { await page.goto(`/sitio/${slug}`, { waitUntil: 'domcontentloaded' }); await a.leer('sitio_publico'); });
    hit(h, 'sitio');
    const nombre = pick(a.rng, NOMBRES), apellido = `${pick(a.rng, APELLIDOS)}${Math.floor(a.rng() * 1e5)}`;
    await a.paso('confirmar', async () => {
      await a.tocar(page.getByRole('button', { name: /^(CONFIRMAR|RSVP|Confirmar asistencia)$/i }), 'Confirmar asistencia');
      const dlg = page.getByRole('dialog'); await a.leer('rsvp');
      await a.escribir(dlg.locator('#rsvp-name'), nombre, 'Nombre');
      if (!a.seEquivoca()) await a.escribir(dlg.locator('#rsvp-surname'), apellido, 'Apellido');
      await a.tocar(dlg.locator('label.dm-rsvp-opt', { hasText: 'Sí, ahí estoy' }), 'Sí, ahí estoy');
      const menu = dlg.locator('label.dm-rsvp-menu', { hasText: 'Sin restricciones' });
      if (await menu.isVisible().catch(() => false)) await a.tocar(menu, 'Sin restricciones');
      await a.tocar(dlg.getByRole('button', { name: 'Confirmar', exact: true }), 'Confirmar');
      if (await dlg.locator('#rsvp-surname').isVisible().catch(() => false) && !(await dlg.locator('#rsvp-surname').inputValue())) {
        a.erroresCarga++; a.reintentos++;
        await a.escribir(dlg.locator('#rsvp-surname'), apellido, 'Apellido');
        await a.tocar(dlg.getByRole('button', { name: 'Confirmar', exact: true }), 'Confirmar');
      }
      await a.tocar(dlg.getByRole('button', { name: 'Enviar confirmación' }), 'Enviar confirmación');
      await a.encontrar(dlg.getByRole('heading', { name: /¡Gracias/ }), 'gracias', { timeout: 30_000 });
    });
    hit(h, 'confirmo');
    const guests = await ctx.owner(o => api(o, '/api/wedding')).then(w => w?.guests ?? []);
    const exito = guests.some(g => g.last === apellido);
    if (!exito) await a.friccion('no_persiste', 'la confirmación no llegó al panel');
    return { exito, hitos: h };
  },

  /** H · Invitado hace un regalo: elegir, datos, dedicatoria, comprobante. */
  async aporte(a, ctx) {
    const { page } = a; const h = a.hitos;
    const slug = ctx.publicado?.slug; if (!slug) throw new Error('sin sitio publicado en el pool');
    await a.paso('abrir_regalos', async () => { await page.goto(`/sitio/${slug}/regalos`, { waitUntil: 'domcontentloaded' }); await a.leer('regalos_publicos'); a.pensar(6); });
    hit(h, 'lista');
    const apellido = `${pick(a.rng, APELLIDOS)}${Math.floor(a.rng() * 1e5)}`;
    await a.paso('regalar', async () => {
      await a.tocar(page.getByRole('button', { name: 'Regalar' }).nth(Math.floor(a.rng() * 3)), 'Regalar');
      const dlg = page.getByRole('dialog'); await a.leer('aporte_1');
      await a.tocar(dlg.getByRole('button', { name: 'Continuar' }), 'Continuar');
      await a.leer('aporte_modo'); a.pensar(2);
      await a.tocar(dlg.getByRole('button', { name: /Regalo solo/ }), 'Regalo solo');
      await a.escribir(dlg.locator('#rg-name'), pick(a.rng, NOMBRES), 'Nombre');
      await a.escribir(dlg.locator('#rg-surname'), apellido, 'Apellido');
      await a.escribir(dlg.locator('#rg-email'), a.seEquivoca() ? 'correo-mal' : `inv${Math.floor(a.rng() * 1e6)}@weda-audit.test`, 'Correo');
      await a.escribir(dlg.locator('#rg-phone'), '11 5555 4444', 'Teléfono');
      const cont = dlg.getByRole('button', { name: 'Continuar' });
      if (await cont.isDisabled().catch(() => false)) {
        // El botón queda gris; la persona lee la pista de abajo y corrige.
        const pista = (await dlg.getByText(/Para seguir falta/).first().innerText().catch(() => '')).trim();
        a.duda(`Continuar deshabilitado: «${pista}»`);
        if (/falta/i.test(pista)) await a.friccion('mensaje_impreciso', `con un correo mal escrito, la pista dice «${pista}» (no dice que está mal)`, { captura: true });
      } else await a.tocar(cont, 'Continuar');
      if (await dlg.locator('#rg-email').isVisible().catch(() => false)) {
        a.erroresCarga++; a.reintentos++;
        await a.escribir(dlg.locator('#rg-email'), `inv${Math.floor(a.rng() * 1e6)}@weda-audit.test`, 'Correo');
        await a.tocar(dlg.getByRole('button', { name: 'Continuar' }), 'Continuar');
      }
      await a.leer('dedicatoria');
      await a.tocar(dlg.getByRole('button', { name: 'Continuar' }), 'Continuar');
      await a.leer('transferi'); a.pensar(3);
      hit(h, 'instrucciones_pago');
      await dlg.locator('#rg-proof').setInputFiles({ name: 'comprobante.png', mimeType: 'image/png', buffer: PNG });
      a.conductual += 25; // salir a la app del banco, transferir y volver (modelo)
      await a.tocar(dlg.getByRole('button', { name: 'Confirmar regalo', exact: true }), 'Confirmar regalo');
      await a.encontrar(dlg.getByRole('heading', { name: /¡Gracias/ }), 'confirmación del regalo', { timeout: 30_000 });
    });
    hit(h, 'regalo_enviado');
    const contribs = await ctx.owner(async o => { const r = await o.request.get('/api/contributions'); return r.ok() ? r.json() : null; });
    const exito = JSON.stringify(contribs ?? '').includes(apellido);
    if (!exito) await a.friccion('no_persiste', 'el regalo no aparece en los aportes del panel');
    return { exito, hitos: h };
  },

  /** E46/E50 · Encontrar una lista por nombre y llegar al sitio. */
  async encontrar(a, ctx) {
    const { page } = a; const h = a.hitos;
    const nombre = ctx.publicado?.buscar; if (!nombre) throw new Error('sin sitio publicado con nombre');
    await a.paso('buscar', async () => {
      await page.goto('/', { waitUntil: 'domcontentloaded' }); await a.leer('landing');
      await a.tocar(page.getByRole('link', { name: /Encontrá una lista de regalos/ }), 'Encontrá una lista');
      await a.leer('encontrar');
      await a.escribir(page.locator('#find-q'), nombre, 'buscar');
      await a.tocar(page.getByRole('button', { name: 'Buscar' }), 'Buscar');
      await a.leer('resultados');
      await a.tocar(page.getByRole('link', { name: new RegExp(nombre.split(' ')[0], 'i') }).first(), 'resultado');
      await page.waitForURL(/\/sitio\//, { timeout: 20_000 });
    });
    hit(h, 'llego');
    return { exito: /\/sitio\//.test(page.url()), hitos: h };
  },

  /** R · Volver otro día: ingresar (con clave equivocada a veces), navegar, cerrar sesión y volver a entrar. */
  async retomar(a, ctx) {
    const { page } = a; const h = a.hitos;
    const c = ctx.cuentaPool;
    await a.paso('ingresar', async () => {
      await page.goto('/?cuenta=ingresar', { waitUntil: 'domcontentloaded' }); await a.leer('ingresar');
      if (a.seEquivoca()) {
        await a.escribir(page.getByPlaceholder('Correo electrónico'), c.email, 'correo');
        await a.escribir(page.getByPlaceholder('Clave'), 'Otra1234', 'clave equivocada');
        await a.tocar(page.getByRole('button', { name: 'Ingresar', exact: true }), 'Ingresar');
        a.erroresCarga++; a.reintentos++;
        const t0 = Date.now();
        const msg = await page.getByRole('alert').first().waitFor({ state: 'visible', timeout: 30_000 }).then(() => true).catch(() => false);
        const espera = Date.now() - t0;
        a.conductual += espera / 1000;
        if (!msg) await a.friccion('validacion_silenciosa', 'clave equivocada sin mensaje en 30 s');
        else if (espera > 5000) await a.friccion('respuesta_lenta', `el aviso de clave equivocada tardó ${Math.round(espera / 1000)} s`, { captura: false });
        await a.leer('ingresar_error');
      }
      await a.escribir(page.getByPlaceholder('Correo electrónico'), c.email, 'correo');
      await a.escribir(page.getByPlaceholder('Clave'), c.password, 'clave');
      await a.tocar(page.getByRole('button', { name: 'Ingresar', exact: true }), 'Ingresar');
      await page.waitForURL(/\/panel/, { timeout: 30_000 }).catch(async () => {
        const alerta = await page.getByRole('alert').first().innerText().catch(() => '');
        throw new Friccion(/muchos intentos/i.test(alerta) ? 'limite_auth' : 'ingreso_fallido', alerta || 'no entró al panel');
      });
      await a.encontrar(page.getByRole('heading', { level: 1 }), 'Inicio', { timeout: 30_000 });
      await a.leer('panel');
    });
    hit(h, 'ingreso');
    const antes = await api(page, '/api/wedding');
    for (const dest of ['Regalos', 'Tu sitio', 'Invitados', 'Inicio']) {
      await a.tocar(page.getByRole('link', { name: dest, exact: true }).first(), dest);
      await a.leer(`nav_${dest}`);
      if (a.p.retrocede && a.rng() < 0.4) await a.volver();
    }
    hit(h, 'navego');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await a.encontrar(page.getByRole('heading', { level: 1 }), 'Inicio tras recargar', { timeout: 30_000 });
    const despues = await api(page, '/api/wedding');
    const igual = JSON.stringify(antes?.draft?.couple) === JSON.stringify(despues?.draft?.couple) && (antes?.draft?.gifts?.items?.length === despues?.draft?.gifts?.items?.length);
    if (!igual) await a.friccion('estado_inconsistente', 'los datos cambiaron solo por navegar y recargar');
    hit(h, 'datos_intactos');
    return { exito: igual, hitos: h };
  },
};

/** Qué escenarios hace cada objetivo, en orden de preferencia (el motor rota entre ellos). */
export const POR_OBJETIVO = {
  publicar: ['publicar', 'alta', 'regalos', 'sitio', 'retomar'],
  configurar: ['sitio', 'regalos', 'invitados', 'retomar', 'publicar'],
  personalizar: ['sitio', 'regalos', 'publicar', 'retomar'],
  descubrir: ['descubrir', 'alta', 'publicar', 'encontrar'],
  regalos: ['regalos', 'publicar', 'descubrir', 'aporte'],
  invitados: ['invitados', 'sitio', 'publicar', 'retomar'],
  invitado: ['rsvp', 'aporte', 'encontrar', 'descubrir'],
};
/** Qué necesita cada escenario: cuenta nueva, cuenta del pool (con sesión), sitio publicado o nada. */
export const NECESITA = {
  descubrir: 'nada', alta: 'nueva', publicar: 'nueva', regalos: 'pool', sitio: 'pool', invitados: 'pool_celebracion', retomar: 'pool_login',
  rsvp: 'publicado', aporte: 'publicado', encontrar: 'publicado',
};

// Ronda 2: las piezas se reutilizan desde ronda-2/motor/escenarios2.mjs (sin cambiar su comportamiento).
export { registro, onboarding, elegirPlan };
