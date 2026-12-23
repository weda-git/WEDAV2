// Análisis de los lotes: métricas por escenario, embudos segmentados, fricciones agregadas y comparaciones de una sola variable.
// Uso: node auditoria-extrema/motor/analizar.mjs lote1 lote2 …  → resultados/analisis.json
// Reglas: los recorridos «error_motor» (falla de la automatización) y «bloqueado_infra» (límite de Supabase) NO entran en las tasas de
// conversión; se informan aparte. Cada embudo usa solo recorridos del mismo escenario (misma tarea).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
const RES = path.resolve('auditoria-extrema/resultados');
const lotes = process.argv.slice(2);
const runs = lotes.flatMap(l => { const f = path.join(RES, l, 'runs.jsonl'); return existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(x => ({ ...JSON.parse(x), lote: l })) : []; });

const stats = xs => {
  const v = xs.filter(x => typeof x === 'number' && isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const q = p => v[Math.min(v.length - 1, Math.floor(p * (v.length - 1) + 0.5))];
  const mean = v.reduce((s, x) => s + x, 0) / v.length;
  const sd = Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / v.length);
  return { n: v.length, media: +mean.toFixed(1), mediana: +q(0.5).toFixed(1), p75: +q(0.75).toFixed(1), p90: +q(0.9).toFixed(1), de: +sd.toFixed(1), min: v[0], max: v.at(-1) };
};
const pct = (a, b) => (b ? +((100 * a) / b).toFixed(1) : null);
const validos = r => r.resultado !== 'error_motor' && r.resultado !== 'bloqueado_infra';
const disp = d => (d === 'desktop' ? 'compu' : `${d}px`);
const exp = e => (e <= 2 ? 'baja (1–2)' : e === 3 ? 'media (3)' : 'alta (4–5)');
const precio = p => (p >= 4 ? 'alta (4–5)' : p === 3 ? 'media (3)' : 'baja (1–2)');

const ORDEN_HITOS = {
  publicar: ['landing', 'registro_abierto', 'cuenta_creada', 'onb_nombres', 'onb_fecha', 'panel', 'planes_vistos', 'plan_elegido', 'checkout', 'pago_ok', 'publicado'],
  alta: ['landing', 'registro_abierto', 'cuenta_creada', 'onb_nombres', 'onb_fecha', 'panel'],
  descubrir: ['propuesta', 'precio', 'seguridad', 'despues_de_pagar', 'ejemplo'],
  regalos: ['regalos', 'agrego_catalogo', 'creo_regalo'],
  sitio: ['sitio', 'edito_eventos', 'sumo_seccion'],
  invitados: ['invitados', 'cargo_invitados'],
  rsvp: ['sitio', 'confirmo'],
  aporte: ['lista', 'instrucciones_pago', 'regalo_enviado'],
  encontrar: ['llego'],
  retomar: ['ingreso', 'navego', 'datos_intactos'],
};

function resumen(rs) {
  const v = rs.filter(validos);
  const c = k => v.filter(r => r.resultado === k).length;
  return {
    n: rs.length, validos: v.length, exito: c('exito'), fracaso: c('fracaso'), abandono: c('abandono'),
    errorMotor: rs.filter(r => r.resultado === 'error_motor').length, bloqueadoInfra: rs.filter(r => r.resultado === 'bloqueado_infra').length,
    tasaExito: pct(c('exito'), v.length), tasaAbandono: pct(c('abandono'), v.length), tasaFracaso: pct(c('fracaso'), v.length),
    tasaError: pct(v.filter(r => (r.erroresCarga ?? 0) > 0).length, v.length),
    conductualS: stats(v.map(r => r.conductualS)), conductualExitoS: stats(v.filter(r => r.resultado === 'exito').map(r => r.conductualS)),
    tecnicoMs: stats(v.map(r => r.tecnicoMs)),
    interacciones: stats(v.map(r => r.interacciones)), retrocesos: stats(v.map(r => r.retrocesos)), reintentos: stats(v.map(r => r.reintentos)),
    erroresCarga: stats(v.map(r => r.erroresCarga)), pantallas: stats(v.map(r => new Set(r.rutas ?? []).size)),
  };
}
function embudo(rs, esc) {
  const orden = ORDEN_HITOS[esc]; if (!orden) return null;
  const v = rs.filter(validos);
  return orden.map(h => ({ hito: h, llegan: v.filter(r => r.hitos?.[h]).length, pct: pct(v.filter(r => r.hitos?.[h]).length, v.length) }));
}
const agrupar = (rs, f) => rs.reduce((m, r) => { const k = f(r); (m[k] ??= []).push(r); return m; }, {});

const escenarios = [...new Set(runs.map(r => r.escenario))];
const porEscenario = Object.fromEntries(escenarios.map(e => {
  const rs = runs.filter(r => r.escenario === e);
  const seg = (f) => Object.fromEntries(Object.entries(agrupar(rs, f)).map(([k, g]) => [k, { ...resumen(g), embudo: embudo(g, e) }]));
  return [e, {
    ...resumen(rs), embudo: embudo(rs, e),
    porArquetipo: seg(r => r.arquetipo), porVariante: seg(r => r.variante), porDispositivo: seg(r => disp(r.perfil?.dispositivo)),
    porCanal: seg(r => r.perfil?.canal), porExperiencia: seg(r => exp(r.perfil?.exp)), porPrecio: seg(r => precio(r.perfil?.precio)),
    porIntencion: seg(r => r.perfil?.intencion), porRed: seg(r => r.perfil?.red), porGrupo: seg(r => r.perfil?.grupo),
    motivos: Object.entries(agrupar(rs.filter(r => r.resultado !== 'exito'), r => `${r.resultado}: ${r.motivo ?? ''}`)).map(([k, g]) => ({ motivo: k, n: g.length, ejemplo: g[0].detalle })).sort((a, b) => b.n - a.n),
    pasos: Object.entries(agrupar(rs.flatMap(r => (r.pasos ?? []).map(p => ({ ...p, run: r.id }))), p => p.paso.replace(/^alta_\d+$/, 'alta_invitado'))).map(([k, g]) => ({ paso: k, n: g.length, falla: g.filter(p => !p.ok).length, msTecnico: stats(g.map(p => p.ms)), sConductual: stats(g.map(p => p.conductual)) })),
  }];
}));

// Tiempos del checkout (escenario publicar, solo exitosos con datos).
const pubs = runs.filter(r => r.escenario === 'publicar' && r.datos?.totalTecnicoMs);
const checkout = {
  n: pubs.length,
  decisionConductualS: stats(pubs.map(r => r.datos.decisionConductual)), cargaDatosConductualS: stats(pubs.map(r => r.datos.cargaConductual)),
  cargaDatosTecnicoMs: stats(pubs.map(r => r.datos.cargaTecnicaMs)), aperturaCheckoutMs: stats(pubs.map(r => r.datos.tCheckout)),
  procesamientoMs: stats(pubs.map(r => r.datos.tProceso)), totalTecnicoMs: stats(pubs.map(r => r.datos.totalTecnicoMs)), totalConductualS: stats(pubs.map(r => r.datos.totalConductual)),
  porPlan: Object.fromEntries(Object.entries(agrupar(pubs, r => r.datos.plan)).map(([k, g]) => [k, g.length])),
  conPagoFallidoPrevio: pubs.filter(r => r.datos.resultado !== 'paid').length,
};

// Fricciones agregadas: por tipo y por detalle normalizado (sin números), con capturas de ejemplo.
const norm = s => String(s).replace(/\d+(×\d+)?px/g, 'Npx').replace(/\d{3,}/g, 'N').replace(/\(red [^)]+\)/, '').trim();
const fr = runs.filter(validos).flatMap(r => (r.fricciones ?? []).map(f => ({ ...f, run: r.id, arquetipo: r.arquetipo, escenario: r.escenario, dispositivo: disp(r.perfil?.dispositivo), red: r.perfil?.red, lote: r.lote })));
const fricciones = Object.entries(agrupar(fr, f => `${f.tipo}|${norm(f.detalle)}`)).map(([k, g]) => {
  const [tipo, detalle] = k.split('|');
  return { tipo, detalle, ocurrencias: g.length, recorridos: new Set(g.map(f => f.run)).size, arquetipos: [...new Set(g.map(f => f.arquetipo))].length, escenarios: [...new Set(g.map(f => f.escenario))], dispositivos: Object.fromEntries(Object.entries(agrupar(g, f => f.dispositivo)).map(([d, x]) => [d, x.length])), redes: Object.fromEntries(Object.entries(agrupar(g, f => f.red)).map(([d, x]) => [d, x.length])), rutas: [...new Set(g.map(f => (f.ruta ?? '').split('?')[0]))].slice(0, 5), capturas: g.filter(f => f.captura).slice(0, 3).map(f => `${f.lote}/capturas/${f.captura}`) };
}).sort((a, b) => b.recorridos - a.recorridos);

// Revisión técnica de pantallas registrada durante los recorridos.
const pantallas = Object.entries(agrupar(runs.flatMap(r => (r.pantallas ?? []).map(p => ({ ...p, disp: disp(r.perfil?.dispositivo) }))), p => `${p.nombre}|${p.disp}`)).map(([k, g]) => {
  const [nombre, d] = k.split('|');
  return { pantalla: nombre, dispositivo: d, n: g.length, overflowX: g.filter(p => p.overflow).length, toquesChicosMedia: +(g.reduce((s, p) => s + p.nSmall, 0) / g.length).toFixed(1), letraChicaMedia: +(g.reduce((s, p) => s + p.nTiny, 0) / g.length).toFixed(1), alertas: [...new Set(g.flatMap(p => p.alerts))].slice(0, 3), ejemplosChicos: [...new Set(g.flatMap(p => p.small))].slice(0, 6) };
});

const tecnico = {
  http5xx: Object.entries(agrupar(runs.flatMap(r => r.http5xx ?? []), x => x)).map(([k, g]) => ({ k, n: g.length })).sort((a, b) => b.n - a.n),
  consola: Object.entries(agrupar(runs.flatMap(r => r.consola ?? []), x => x.slice(0, 120))).map(([k, g]) => ({ k, n: g.length })).sort((a, b) => b.n - a.n).slice(0, 20),
  fallidas: Object.entries(agrupar(runs.flatMap(r => r.fallidas ?? []), x => x.replace(/\/[a-z0-9-]{12,}/g, '/…'))).map(([k, g]) => ({ k, n: g.length })).sort((a, b) => b.n - a.n).slice(0, 20),
  lentas: Object.entries(agrupar(runs.flatMap(r => r.lentas ?? []), x => x.replace(/ \d+ms$/, ''))).map(([k, g]) => ({ k, n: g.length })).sort((a, b) => b.n - a.n).slice(0, 20),
};

const out = {
  generado: new Date().toISOString(), lotes, total: runs.length, global: resumen(runs),
  porResultado: Object.fromEntries(Object.entries(agrupar(runs, r => r.resultado)).map(([k, g]) => [k, g.length])),
  porEscenario, checkout, fricciones, pantallas, tecnico,
  semillas: { primera: runs[0]?.seed, lotes: lotes.map(l => { const f = path.join(RES, l, 'lote.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : { lote: l }; }) },
};
writeFileSync(path.join(RES, 'analisis.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ total: out.total, porResultado: out.porResultado, escenarios: Object.fromEntries(Object.entries(porEscenario).map(([k, v]) => [k, `${v.n} · éxito ${v.tasaExito}% · abandono ${v.tasaAbandono}% · fracaso ${v.tasaFracaso}% · motor ${v.errorMotor}`])), topFricciones: fricciones.slice(0, 12).map(f => `${f.recorridos}× ${f.tipo}: ${f.detalle.slice(0, 70)}`) }, null, 1));
