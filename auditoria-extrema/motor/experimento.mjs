// Experimento de una sola variable: mismo arquetipo (E41, llega desde Instagram), mismo escenario (publicar), misma semilla,
// cambia solo la variante. Escribe informe/11-experimento.md con lo registrado en resultados/exp-*/runs.jsonl.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
const RES = path.resolve('auditoria-extrema/resultados');
const V = { base: 'Base · 390 px · 4G', impaciente: 'Impaciente · 390 px · 4G', meticuloso: 'Meticuloso · 390 px · 4G', red3g: 'Base · 390 px · **3G**', cel430: 'Base · **430 px** · 4G' };
const med = xs => { const v = xs.filter(x => typeof x === 'number').sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
const p90 = xs => { const v = xs.filter(x => typeof x === 'number').sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.round(0.9 * (v.length - 1)))] : null; };
const rows = Object.entries(V).map(([k, label]) => {
  const f = path.join(RES, `exp-${k}`, 'runs.jsonl');
  const R = existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
  const v = R.filter(r => r.resultado !== 'error_motor' && r.resultado !== 'bloqueado_infra');
  const c = s => v.filter(r => r.resultado === s).length;
  const ok = v.filter(r => r.resultado === 'exito');
  const motivos = {}; for (const r of v.filter(r => r.resultado !== 'exito')) motivos[`${r.resultado}: ${r.motivo}`] = (motivos[`${r.resultado}: ${r.motivo}`] ?? 0) + 1;
  return { k, label, n: R.length, val: v.length, exito: c('exito'), abandono: c('abandono'), fracaso: c('fracaso'), motor: R.length - v.length,
    cond: med(ok.map(r => r.conductualS)), cond90: p90(ok.map(r => r.conductualS)), tec: med(ok.map(r => r.tecnicoMs)), tec90: p90(ok.map(r => r.tecnicoMs)),
    inter: med(v.map(r => r.interacciones)), errores: v.reduce((s, r) => s + (r.erroresCarga ?? 0), 0), friccionesMedia: v.length ? +(v.reduce((s, r) => s + (r.fricciones?.length ?? 0), 0) / v.length).toFixed(1) : null,
    borrado: v.filter(r => r.fricciones?.some(x => x.tipo === 'texto_borrado')).length, motivos };
});
const t = r => `| ${r.label} | ${r.val} | ${r.exito} | ${r.abandono} | ${r.fracaso} | ${r.cond ?? '—'} (p90 ${r.cond90 ?? '—'}) | ${r.tec ? Math.round(r.tec / 1000) : '—'} (p90 ${r.tec90 ? Math.round(r.tec90 / 1000) : '—'}) | ${r.inter ?? '—'} | ${r.friccionesMedia ?? '—'} | ${Object.entries(r.motivos).map(([m, n]) => `${m} (${n})`).join('; ') || '—'} |`;
writeFileSync(path.resolve('auditoria-extrema/informe/11-experimento.md'), `# 11 · Experimento de una sola variable

**Escenario:** E41 (pareja que llega desde Instagram) quiere publicar. 20 repeticiones por condición, con la **misma semilla** (4141): en cada condición, las decisiones del perfil (errores, plan, pago rechazado o cancelado) salen de la misma secuencia, y cambia **una sola** variable frente a la base.
Lotes: \`resultados/exp-<variante>\`. El tiempo conductual es el del modelo; el técnico, el medido. Los tiempos son de los recorridos exitosos.

| Condición | Válidos | Éxito | Abandono | Fracaso | Conductual s, mediana | Técnico s, mediana | Interacciones (mediana) | Fricciones por recorrido | Motivos |
|---|---|---|---|---|---|---|---|---|---|
${rows.map(t).join('\n')}

## Lectura

${rows.length && rows[0].val ? rows.slice(1).map(r => `- **${r.label.replace(/\*\*/g, '')}** frente a la base: éxito ${r.exito}/${r.val} vs ${rows[0].exito}/${rows[0].val}; conductual ${r.cond ?? '—'} s vs ${rows[0].cond ?? '—'} s; técnico ${r.tec ? Math.round(r.tec / 1000) : '—'} s vs ${rows[0].tec ? Math.round(rows[0].tec / 1000) : '—'} s.${r.borrado ? ` Texto borrado al hidratar en ${r.borrado} recorridos.` : ''}`).join('\n') : 'Sin datos.'}

Con 20 repeticiones por condición, una diferencia de 1–2 recorridos no es concluyente. Lo que sí se puede atribuir a la variable son las diferencias de tiempo, porque el resto del recorrido es igual.
`);
console.log(rows.map(r => `${r.k}: ${r.exito}/${r.val} cond ${r.cond} tec ${r.tec}`).join('\n'));
