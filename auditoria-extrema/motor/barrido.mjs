// Barrido mobile-first: cada pantalla importante en 320, 360, 375, 390, 414 y 430 px (y compu), con capturas comparables y mediciones:
// scroll lateral, elementos cortados, toques menores a 44 px, letra menor a 12 px, alto de página (pantallas de scroll), y dónde queda la acción
// principal (dentro o fuera de la primera pantalla y de la zona del pulgar). Usa una cuenta publicada (Celebración) y una sin publicar.
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
const BASE = 'http://127.0.0.1:8095';
const OUT = path.resolve('auditoria-extrema/resultados/barrido');
mkdirSync(path.join(OUT, 'capturas'), { recursive: true });
const pool = readFileSync('auditoria-extrema/resultados/pool.jsonl', 'utf8').trim().split('\n').map(l => JSON.parse(l));
const pub = pool.find(c => c.estado === 'publicado' && c.plan === 'Celebración');
const ANCHOS = [320, 360, 375, 390, 414, 430, 'desktop'];
// [nombre, ruta, sesión, acción principal (regex del nombre accesible)]
const PANTALLAS = [
  ['landing', '/', null, /^Crear mi evento$/],
  ['registro', '/?cuenta=crear', null, /^Registrarme$/],
  ['ingresar', '/?cuenta=ingresar', null, /^Ingresar$/],
  ['ejemplo', '/ejemplo', null, /CONFIRMAR|RSVP/],
  ['encontrar', '/encontrar', null, /^Buscar$/],
  ['clave', '/clave', null, /Enviar|Recuperar|Mandar/],
  ['panel_inicio', '/panel', 'pub', null],
  ['panel_regalos', '/panel/regalos', 'pub', /Crear regalo|Agregar/],
  ['panel_catalogo', '/panel/regalos?tab=catalogo', 'pub', /^Agregar el pack/],
  ['panel_aportes', '/panel/regalos?tab=aportes', 'pub', null],
  ['panel_cobro', '/panel/regalos?tab=cobro', 'pub', /Guardar cuenta|Cambiar/],
  ['panel_sitio', '/panel/sitio', 'pub', /^Editar /],
  ['panel_invitados', '/panel/invitados', 'pub', /^Agregar invitado$/],
  ['panel_mesas', '/panel/invitados?vista=mesas', 'pub', null],
  ['panel_perfil', '/panel/perfil', 'pub', /^Guardar$/],
  ['sitio_publico', `/sitio/SLUG`, null, /Confirmar asistencia|RSVP|CONFIRMAR/],
  ['sitio_regalos', `/sitio/SLUG/regalos`, null, /^Regalar$/],
];
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
const login = await b.newContext({ baseURL: BASE });
await login.request.post('/api/auth/login', { data: { email: pub.email, password: pub.password }, headers: { origin: BASE } });
const state = await login.storageState();
const slug = (await (await login.request.get('/api/wedding')).json()).slug;
await login.close();
const filas = [];
for (const ancho of ANCHOS) {
  const vp = ancho === 'desktop' ? { viewport: { width: 1280, height: 800 } } : { viewport: { width: ancho, height: ancho <= 320 ? 568 : ancho <= 375 ? 740 : ancho <= 414 ? 844 : 932 }, isMobile: true, hasTouch: true };
  const conSesion = await b.newContext({ baseURL: BASE, locale: 'es-AR', storageState: state, ...vp });
  const sinSesion = await b.newContext({ baseURL: BASE, locale: 'es-AR', ...vp });
  for (const [nombre, ruta, ses, cta] of PANTALLAS) {
    const page = await (ses ? conSesion : sinSesion).newPage();
    const t0 = Date.now();
    await page.goto(ruta.replace('SLUG', slug), { waitUntil: 'networkidle' }).catch(() => {});
    await page.waitForFunction(() => !/Cargando/.test(document.body.innerText.slice(0, 400)), null, { timeout: 20000 }).catch(() => {});
    const listoMs = Date.now() - t0;
    await page.waitForTimeout(400);
    const m = await page.evaluate(ctaSrc => {
      const vis = e => { const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0'; };
      const W = innerWidth, H = innerHeight;
      const inter = [...document.querySelectorAll('a,button,input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=switch]')].filter(vis).filter(e => !e.closest('[aria-hidden=true]'));
      const small = inter.filter(e => { const b = e.getBoundingClientRect(); return b.width < 44 || b.height < 44; });
      const cut = inter.filter(e => { const b = e.getBoundingClientRect(); return b.right > W + 1 || b.left < -1; }).map(e => (e.getAttribute('aria-label') || e.innerText || '').trim().slice(0, 30));
      const texts = [...document.querySelectorAll('p,span,a,button,label,li,small,h1,h2,h3,dd,td')].filter(vis).filter(e => e.childElementCount === 0 && e.innerText.trim().length > 1);
      const tiny = texts.filter(e => parseFloat(getComputedStyle(e).fontSize) < 12);
      const tiny14 = texts.filter(e => parseFloat(getComputedStyle(e).fontSize) < 14);
      let ctaInfo = null;
      if (ctaSrc) {
        const rx = new RegExp(ctaSrc);
        const el = inter.find(e => rx.test((e.getAttribute('aria-label') || e.innerText || '').trim()));
        if (el) { const b = el.getBoundingClientRect(); const y = b.top + scrollY; ctaInfo = { y: Math.round(y), primeraPantalla: y + b.height <= H, zonaPulgar: b.top >= H * 0.45 && b.bottom <= H, w: Math.round(b.width), h: Math.round(b.height) }; }
        else ctaInfo = { noVisible: true };
      }
      const h1 = document.querySelector('h1');
      return {
        overflowX: document.documentElement.scrollWidth > W + 1, scrollW: document.documentElement.scrollWidth,
        pantallasDeScroll: +(document.documentElement.scrollHeight / H).toFixed(1),
        interactivos: inter.length, toquesChicos: small.length, ejemplosChicos: small.slice(0, 6).map(e => `${(e.getAttribute('aria-label') || e.innerText || e.tagName).trim().slice(0, 24)} ${Math.round(e.getBoundingClientRect().width)}×${Math.round(e.getBoundingClientRect().height)}`),
        cortados: cut.slice(0, 5), letraMenor12: tiny.length, letraMenor14: tiny14.length, ejemplosLetra: tiny.slice(0, 4).map(e => `${e.innerText.trim().slice(0, 24)} ${getComputedStyle(e).fontSize}`),
        palabras: (document.body.innerText.match(/[\p{L}\p{N}]+/gu) ?? []).length, h1: h1 ? h1.innerText.trim().slice(0, 60) : null, cta: ctaInfo,
      };
    }, cta?.source ?? null).catch(e => ({ error: String(e) }));
    const file = `${nombre}-${ancho}.png`;
    await page.screenshot({ path: path.join(OUT, 'capturas', file) }).catch(() => {});
    filas.push({ pantalla: nombre, ancho, listoMs, captura: file, ...m });
    await page.close();
  }
  await conSesion.close(); await sinSesion.close();
  console.log('ancho', ancho, 'listo');
}
writeFileSync(path.join(OUT, 'barrido.json'), JSON.stringify(filas, null, 1));
await b.close();
