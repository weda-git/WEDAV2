// Motor de simulación. Recorridos reales contra el servidor AISLADO de la auditoría (puerto 8095), en lotes, con semilla.
// Uso:
//   node auditoria-extrema/motor/simular.mjs --lote piloto --n 50 --seed 2026 --conc 3
//   node auditoria-extrema/motor/simular.mjs --lote ab-ig --escenario publicar --arquetipo E41 --variante impaciente --reps 30
// Opciones: --altas-por-min (tope de cuentas nuevas por minuto; Supabase Auth limita los ingresos), --solo <escenarios,...>
// Salida: resultados/<lote>/runs.jsonl (una línea por recorrido) y resultados/<lote>/capturas/.
import { chromium } from '@playwright/test';
import { mkdirSync, appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARQUETIPOS, VARIANTES, REDES } from './arquetipos.mjs';
import * as base from './escenarios.mjs';
// Ronda 2: --modulo carga escenarios extra (que se suman a los de la primera ronda) y --res guarda resultados y pool en otra carpeta.
const argv0 = process.argv.slice(2);
const modArg = argv0[argv0.indexOf('--modulo') + 1];
const extra = argv0.includes('--modulo') ? await import(path.resolve(modArg)) : {};
const ESCENARIOS = { ...base.ESCENARIOS, ...(extra.ESCENARIOS ?? {}) };
const POR_OBJETIVO = base.POR_OBJETIVO;
const NECESITA = { ...base.NECESITA, ...(extra.NECESITA ?? {}) };
import { Actor, Abandono, Friccion } from './actor.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const resArg = process.argv.indexOf('--res');
const RES = resArg > 0 ? path.resolve(process.argv[resArg + 1]) : path.resolve(here, '../resultados');
const BASE = process.env.AUDIT_URL ?? 'http://127.0.0.1:8095';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, all) => (v.startsWith('--') ? [...acc, [v.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? 'true' : all[i + 1]]] : acc), []));
const LOTE = args.lote ?? `lote-${Date.now()}`;
const N = +(args.n ?? args.reps ?? 50), SEED = +(args.seed ?? 2026), CONC = +(args.conc ?? 3);
const ALTAS_POR_MIN = +(args['altas-por-min'] ?? 5);
const SOLO = args.solo ? args.solo.split(',') : null;
const OUT = path.join(RES, LOTE), CAPS = path.join(OUT, 'capturas');
mkdirSync(CAPS, { recursive: true });
const POOL = path.join(RES, 'pool.jsonl'), SES = path.join(RES, 'sesiones');
mkdirSync(SES, { recursive: true });

/* ---- azar reproducible ---- */
const mulberry = a => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (...xs) => xs.reduce((h, x) => Math.imul(h ^ (typeof x === 'number' ? x : [...String(x)].reduce((s, c) => s * 31 + c.charCodeAt(0), 7)), 2654435761) >>> 0, 2166136261);

/* ---- plan del lote ---- */
const varKeys = Object.keys(VARIANTES);
function planDelLote() {
  const rng = mulberry(hash(SEED, 'plan'));
  const runs = [];
  for (let i = 0; i < N; i++) {
    const arq = args.arquetipo ? ARQUETIPOS.find(a => a.id === args.arquetipo) : ARQUETIPOS[i % ARQUETIPOS.length];
    const variante = args.variante ?? (rng() < 0.4 ? 'base' : varKeys[1 + Math.floor(rng() * (varKeys.length - 1))]);
    let escenario = args.escenario;
    if (!escenario) {
      // 60 %: los escenarios de su objetivo; 25 %: cualquier escenario de la pareja (para cubrir todos con todos los perfiles);
      // 15 %: el mismo perfil, pero como invitado (confirmar, regalar, encontrar).
      const todos = Object.keys(NECESITA);
      const r = rng();
      const lista = (r < 0.6 ? POR_OBJETIVO[arq.objetivo] ?? POR_OBJETIVO.publicar : r < 0.85 ? todos.filter(e => !['rsvp', 'aporte', 'encontrar'].includes(e)) : ['rsvp', 'aporte', 'encontrar']).filter(e => !SOLO || SOLO.includes(e));
      escenario = lista.length ? lista[Math.floor(rng() * lista.length)] : SOLO[0];
    }
    const ancho = args.anchos ? args.anchos.split(',').map(x => (x === 'desktop' ? x : +x))[i % args.anchos.split(',').length] : undefined;
    runs.push({ id: `${LOTE}-${String(i + 1).padStart(5, '0')}`, i, arquetipo: arq.id, variante, escenario, ...(ancho ? { ancho } : {}), seed: hash(SEED, i, arq.id, variante, escenario) });
  }
  return runs;
}

/* ---- pool de cuentas ---- */
const leerPool = () => (existsSync(POOL) ? readFileSync(POOL, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)) : []);
const guardarCuenta = c => {
  const all = leerPool().filter(x => x.email !== c.email);
  writeFileSync(POOL, [...all, c].map(x => JSON.stringify(x)).join('\n') + '\n');
};
const sesionDe = email => path.join(SES, `${email.replace(/[^a-z0-9]/gi, '_')}.json`);

async function contextoDe(browser, cuenta, extra = {}) {
  const f = sesionDe(cuenta.email);
  const ctx = await browser.newContext({ baseURL: BASE, locale: 'es-AR', ...(existsSync(f) ? { storageState: f } : {}), ...extra });
  const ok = (await ctx.request.get('/api/wedding')).ok();
  if (!ok) {
    const r = await ctx.request.post('/api/auth/login', { data: { email: cuenta.email, password: cuenta.password }, headers: { origin: BASE } });
    if (!r.ok()) { await ctx.close(); throw new Friccion(r.status() === 429 ? 'limite_auth' : 'ingreso_fallido', `login del pool: ${r.status()}`); }
    await ctx.storageState({ path: f });
  }
  return ctx;
}

/* ---- tope de altas por minuto (Supabase Auth) ---- */
let altas = [];
async function turnoDeAlta() {
  for (;;) {
    const now = Date.now(); altas = altas.filter(t => now - t < 60_000);
    if (altas.length < ALTAS_POR_MIN) { altas.push(now); return; }
    await new Promise(r => setTimeout(r, 2000));
  }
}

/* ---- cuentas del pool: una sola persona por cuenta a la vez (dos recorridos sobre la misma cuenta pisan sus cambios: eso sería
   simular a dos personas editando juntas, que es otro escenario) ---- */
const ocupadas = new Set();
async function tomar(cand, rng) {
  for (;;) {
    const libres = cand.filter(c => !ocupadas.has(c.email));
    if (libres.length) { const c = libres[Math.floor(rng() * libres.length)]; ocupadas.add(c.email); return c; }
    await new Promise(r => setTimeout(r, 1500));
  }
}

/* ---- un recorrido ---- */
const VIEW = d => d === 'desktop' ? { viewport: { width: 1280, height: 800 } } : { viewport: { width: d, height: d <= 320 ? 568 : d <= 375 ? 740 : 844 }, isMobile: true, hasTouch: true };

async function recorrer(browser, run) {
  const perfil = { ...VARIANTES[run.variante](ARQUETIPOS.find(a => a.id === run.arquetipo)), ...(run.ancho ? { dispositivo: run.ancho } : {}) };
  const rng = mulberry(run.seed);
  const ip = `10.${(run.seed >>> 16) & 255}.${(run.seed >>> 8) & 255}.${run.seed & 255}`;
  const rec = { ...run, perfil: { dispositivo: perfil.dispositivo, red: perfil.red, lectura: perfil.lectura, exp: perfil.exp, paciencia: perfil.paciencia, intencion: perfil.intencion, precio: perfil.precio, canal: perfil.canal, grupo: perfil.grupo }, inicio: new Date().toISOString(), pantallas: [], consola: [], http5xx: [], fallidas: [], lentas: [] };
  const necesita = NECESITA[run.escenario];
  const pool = leerPool();
  const ctxRun = { guardarCuenta, run, browser, contextoDe, BASE, VIEW, turnoDeAlta };
  let context, ownerCtx, tomada;
  try {
    const opts = { ...VIEW(perfil.dispositivo), extraHTTPHeaders: { 'x-forwarded-for': ip } };
    if (necesita === 'nueva') {
      await turnoDeAlta();
      ctxRun.cuenta = { email: `q${run.seed.toString(36)}${Date.now().toString(36).slice(-4)}@weda-audit.test`, password: `Prueba${run.seed % 10000}Aa`, lote: LOTE, run: run.id };
      context = await browser.newContext({ baseURL: BASE, locale: 'es-AR', ...opts });
    } else if (necesita === 'pool' || necesita === 'pool_celebracion' || necesita === 'pool_login') {
      const cand = pool.filter(c => necesita === 'pool_celebracion' ? c.estado === 'publicado' && c.plan === 'Celebración' : c.estado);
      if (!cand.length) throw new Error(`pool vacío para ${necesita}`);
      const c = await tomar(cand, rng); tomada = c.email;
      rec.cuentaPool = c.email;
      if (necesita === 'pool_login') { await turnoDeAlta(); ctxRun.cuentaPool = c; context = await browser.newContext({ baseURL: BASE, locale: 'es-AR', ...opts }); }
      else context = await contextoDe(browser, c, opts);
    } else if (necesita === 'publicado') {
      const cand = pool.filter(c => c.estado === 'publicado' && (run.escenario !== 'rsvp' || c.plan === 'Celebración'));
      if (!cand.length) throw new Error('pool sin sitios publicados');
      const c = await tomar(cand, rng); tomada = c.email;
      rec.cuentaPool = c.email;
      ownerCtx = await contextoDe(browser, c);
      const w = await (await ownerCtx.request.get('/api/wedding')).json();
      ctxRun.publicado = { slug: w.slug, buscar: `${w.draft.couple.first} ${w.draft.couple.second}` };
      ctxRun.owner = async fn => { const pg = await ownerCtx.newPage(); try { return await fn(pg); } finally { await pg.close(); } };
      context = await browser.newContext({ baseURL: BASE, locale: 'es-AR', ...opts });
    } else context = await browser.newContext({ baseURL: BASE, locale: 'es-AR', ...opts });

    const page = await context.newPage();
    const red = REDES[perfil.red];
    if (red || perfil.cpu) {
      const cdp = await context.newCDPSession(page);
      if (red) await cdp.send('Network.emulateNetworkConditions', { offline: false, ...red });
      if (perfil.cpu) await cdp.send('Emulation.setCPUThrottlingRate', { rate: perfil.cpu });
    }
    page.on('console', m => { if (m.type() === 'error' && rec.consola.length < 15) rec.consola.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => { if (rec.consola.length < 15) rec.consola.push(`pageerror: ${String(e.message).slice(0, 200)}`); });
    const t0s = new Map();
    page.on('request', r => t0s.set(r, Date.now()));
    page.on('requestfailed', r => { if (rec.fallidas.length < 15 && !/favicon|google|fonts/.test(r.url())) rec.fallidas.push(`${r.method()} ${new URL(r.url()).pathname} ${r.failure()?.errorText ?? ''}`); });
    page.on('response', r => {
      const u = new URL(r.url()); const ms = Date.now() - (t0s.get(r.request()) ?? Date.now());
      if (r.status() >= 500 && rec.http5xx.length < 15) rec.http5xx.push(`${r.status()} ${r.request().method()} ${u.pathname}`);
      if (u.pathname.startsWith('/api/') && ms > 3000 && rec.lentas.length < 15) rec.lentas.push(`${r.request().method()} ${u.pathname} ${ms}ms`);
    });
    const actor = new Actor({ page, perfil, rng, run: rec, dirCapturas: CAPS });
    const t0 = Date.now();
    try {
      const r = await ESCENARIOS[run.escenario](actor, ctxRun);
      Object.assign(rec, { resultado: r.exito ? 'exito' : 'fracaso', hitos: r.hitos, datos: r.datos });
    } catch (e) {
      if (e instanceof Abandono) Object.assign(rec, { resultado: 'abandono', motivo: e.motivo, detalle: e.detalle });
      else if (e instanceof Friccion) { Object.assign(rec, { resultado: 'fracaso', motivo: e.tipo, detalle: e.detalle }); await actor.friccion(e.tipo, e.detalle); }
      else { Object.assign(rec, { resultado: 'error_motor', motivo: 'excepcion', detalle: String(e.message ?? e).slice(0, 300) }); await actor.friccion('error_motor', String(e.message ?? e)); }
      rec.hitos = actor.hitos; rec.datos = actor.datos;
    }
    // Una cuenta nueva que terminó bien deja su sesión guardada: los escenarios del pool la reutilizan sin volver a ingresar (Supabase limita los ingresos).
    if (necesita === 'nueva' && rec.resultado === 'exito') await context.storageState({ path: sesionDe(ctxRun.cuenta.email) }).catch(() => {});
    Object.assign(rec, {
      tecnicoMs: Date.now() - t0, conductualS: +actor.conductual.toFixed(1), pasos: actor.pasos, fricciones: actor.fricciones, rutas: actor.pantallas,
      interacciones: actor.interacciones, retrocesos: actor.retrocesos, erroresCarga: actor.erroresCarga, reintentos: actor.reintentos, toquesAmbiguos: actor.toquesAmbiguos, tareas: actor.tareas,
    });
  } catch (e) {
    Object.assign(rec, { resultado: e instanceof Friccion && e.tipo === 'limite_auth' ? 'bloqueado_infra' : 'error_motor', motivo: e.tipo ?? 'preparacion', detalle: String(e.message ?? e).slice(0, 300) });
  } finally {
    await context?.close().catch(() => {}); await ownerCtx?.close().catch(() => {});
    if (tomada) ocupadas.delete(tomada);
  }
  rec.fin = new Date().toISOString();
  appendFileSync(path.join(OUT, 'runs.jsonl'), JSON.stringify(rec) + '\n');
  return rec;
}

/* ---- lote ---- */
const runs = planDelLote();
const hechos = existsSync(path.join(OUT, 'runs.jsonl')) ? new Set(readFileSync(path.join(OUT, 'runs.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l).id)) : new Set();
const cola = runs.filter(r => !hechos.has(r.id));
writeFileSync(path.join(OUT, 'lote.json'), JSON.stringify({ lote: LOTE, n: N, seed: SEED, conc: CONC, args, base: BASE, inicio: new Date().toISOString(), pendientes: cola.length }, null, 2));
const browser = await chromium.launch({ executablePath: CHROME });
let hechosN = 0; const cuenta = {};
async function worker() {
  for (;;) {
    const run = cola.shift(); if (!run) return;
    const r = await recorrer(browser, run);
    hechosN++; cuenta[r.resultado] = (cuenta[r.resultado] ?? 0) + 1;
    if (hechosN % 10 === 0 || !cola.length) console.log(`${new Date().toISOString().slice(11, 19)} ${hechosN}/${runs.length - hechos.size} ${JSON.stringify(cuenta)}`);
  }
}
await Promise.all(Array.from({ length: CONC }, worker));
await browser.close();
console.log('fin', JSON.stringify(cuenta));
