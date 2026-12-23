// Genera los anexos del informe a partir de los datos REGISTRADOS (analisis.json, barrido.json, arquetipos). No inventa nada: cada tabla sale
// de los archivos de resultados. Uso: node auditoria-extrema/motor/informe.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ARQUETIPOS, VARIANTES, REDES } from './arquetipos.mjs';
import { POR_OBJETIVO, NECESITA } from './escenarios.mjs';
const RES = path.resolve('auditoria-extrema/resultados'), INF = path.resolve('auditoria-extrema/informe');
const A = JSON.parse(readFileSync(path.join(RES, 'analisis.json'), 'utf8'));
const B = JSON.parse(readFileSync(path.join(RES, 'barrido/barrido.json'), 'utf8'));
const t = (rows, cols) => `| ${cols.map(c => c[0]).join(' | ')} |\n|${cols.map(() => '---').join('|')}|\n${rows.map(r => `| ${cols.map(c => { const v = c[1](r); return v == null ? '—' : String(v).replace(/\|/g, '/'); }).join(' | ')} |`).join('\n')}\n`;
const st = s => (s ? `${s.mediana} (p75 ${s.p75}, p90 ${s.p90})` : '—');
const stFull = s => (s ? `${s.media} · ${s.mediana} · ${s.p75} · ${s.p90} · ${s.de}` : '—');
const seg = (o, k) => o?.[k] ?? null;

/* 02 · arquetipos */
writeFileSync(path.join(INF, '02-arquetipos.md'), `# 02 · Arquetipos, variantes y parámetros

Población **sintética**: 60 arquetipos. Los atributos cambian de verdad el comportamiento del motor (\`motor/actor.mjs\`):
la lectura y las palabras por minuto fijan el tiempo de lectura de cada pantalla; la experiencia fija la probabilidad de un toque impreciso; los errores, la probabilidad de cargar un dato inválido u omitir un campo; la paciencia es el presupuesto de tiempo **por tarea** antes de abandonar; la intención fija cuánto pesa cada duda; la sensibilidad al precio decide el plan y si compara planes; el dispositivo y la red se emulan en el navegador (ancho real, pantalla táctil, red con CDP).
Las edades y los nombres son simulados. **Estos perfiles no son personas reales**: sus tiempos son estimaciones de un modelo, no mediciones de comportamiento humano.

${t(ARQUETIPOS, [['ID', a => a.id], ['Arquetipo', a => a.nombre], ['Grupo', a => a.grupo], ['Edad', a => a.edad], ['Exp. digital (1–5)', a => a.exp], ['Lectura', a => a.lectura], ['Pal./min', a => a.ppm], ['Car./min', a => a.cpm], ['Paciencia por tarea (s)', a => a.paciencia], ['Tasa de error', a => a.errores], ['Precio (1–5)', a => a.precio], ['Intención', a => a.intencion], ['Dispositivo', a => (a.dispositivo === 'desktop' ? 'compu 1280' : `${a.dispositivo} px`)], ['Red', a => a.red], ['Canal', a => a.canal], ['Fecha (días)', a => a.fecha ?? 'sin fecha'], ['Objetivo', a => a.objetivo], ['Rasgos extra', a => Object.keys(a).filter(k => !['id', 'nombre', 'grupo', 'edad', 'exp', 'lectura', 'ppm', 'cpm', 'paciencia', 'errores', 'precio', 'intencion', 'dispositivo', 'red', 'canal', 'tiempo', 'objetivo', 'fecha'].includes(k)).join(', ')]])}
**Criterio de éxito** (igual para todos, por escenario): el resultado verificado en el servidor (cuenta creada y evento guardado; publicación activa; regalo, invitado o sección persistidos; RSVP y regalo visibles en el panel de la pareja). Nunca se marca éxito por lo que muestra la pantalla.

**Probabilidad de abandono:** surge del modelo (paciencia por tarea, dudas según la intención, bloqueos reales del producto). No se fija a mano.

## Variantes conductuales (una sola variable cambiada)

${t(Object.keys(VARIANTES), [['Variante', k => k], ['Qué cambia', k => ({ base: 'nada', impaciente: 'paciencia × 0,4 y no lee', meticuloso: 'lee todo, paciencia × 2, casi sin errores', cel320: 'pantalla de 320 px', cel430: 'pantalla de 430 px', red3g: 'red 3G (300 ms, 1,6 Mb/s)', latencia: 'latencia de 800 ms', errores: '+35 % de datos inválidos', noEntiende: 'no entiende conceptos (exp. −2)', intencionBaja: 'intención de compra baja', recarga: 'recarga la página en el medio', atras: 'usa «atrás» del navegador', desktop: 'compu 1280 × 800' })[k]]])}
## Redes emuladas

${t(Object.entries(REDES), [['Red', ([k]) => k], ['Latencia (ms)', ([, v]) => v?.latency ?? 'sin emular'], ['Bajada (Mb/s)', ([, v]) => (v ? +((v.downloadThroughput * 8) / 1024 / 1024).toFixed(1) : '—')]])}
## Escenarios

${t(Object.entries(NECESITA), [['Escenario', ([k]) => k], ['Necesita', ([, v]) => ({ nada: 'nada', nueva: 'cuenta nueva (registro real)', pool: 'cuenta existente con sesión', pool_celebracion: 'cuenta con Celebración publicada', pool_login: 'cuenta existente, ingreso real por la interfaz', publicado: 'un sitio publicado (como invitado, sin cuenta)' })[v]]])}
Escenarios por objetivo: ${Object.entries(POR_OBJETIVO).map(([k, v]) => `**${k}** → ${v.join(', ')}`).join(' · ')}.
Mezcla de cada lote: 60 % escenarios del objetivo del arquetipo, 25 % cualquier escenario de la pareja, 15 % el mismo perfil como invitado. Variante: 40 % base, 60 % repartido entre las demás. Todo sale de la semilla del lote (\`lote.json\`) y la de cada recorrido (\`seed\` en \`runs.jsonl\`).
`);

/* 03 · simulaciones */
const E = A.porEscenario;
writeFileSync(path.join(INF, '03-simulaciones.md'), `# 03 · Simulaciones ejecutadas

Generado: ${A.generado}. Lotes: ${A.lotes.join(', ')}. **${A.total} recorridos reales** contra la app.

Resultados: ${Object.entries(A.porResultado).map(([k, v]) => `${k} ${v}`).join(' · ')}.
- **exito / fracaso / abandono**: resultado del recorrido (el fracaso es un bloqueo real o un error del producto; el abandono sale del modelo de paciencia o de una regla del producto).
- **error_motor**: falló la automatización, no el producto. Se excluye de las tasas.
- **bloqueado_infra**: límite de ingresos de Supabase Auth. Se excluye de las tasas.

## Por escenario

${t(Object.entries(E), [['Escenario', ([k]) => k], ['N', ([, v]) => v.n], ['Válidos', ([, v]) => v.validos], ['Éxito %', ([, v]) => v.tasaExito], ['Abandono %', ([, v]) => v.tasaAbandono], ['Fracaso %', ([, v]) => v.tasaFracaso], ['Con algún dato inválido %', ([, v]) => v.tasaError], ['Motor/infra', ([, v]) => `${v.errorMotor}/${v.bloqueadoInfra}`], ['Interacciones (mediana)', ([, v]) => v.interacciones?.mediana], ['Retrocesos (media)', ([, v]) => v.retrocesos?.media], ['Reintentos (media)', ([, v]) => v.reintentos?.media], ['Pantallas (mediana)', ([, v]) => v.pantallas?.mediana]])}
## Motivos de los recorridos que no terminaron bien

${Object.entries(E).map(([k, v]) => `### ${k}\n\n${v.motivos.length ? t(v.motivos.slice(0, 10), [['Motivo', m => m.motivo], ['N', m => m.n], ['Ejemplo', m => (m.ejemplo ?? '').slice(0, 120)]]) : 'Sin casos.\n'}`).join('\n')}
## Repetición y reproducibilidad

Cada recorrido guarda su semilla, arquetipo, variante y escenario. Para repetir uno: \`node auditoria-extrema/motor/simular.mjs --lote repro --escenario <e> --arquetipo <id> --variante <v> --reps 1 --seed <seed del lote>\`. Las decisiones del perfil (errores, toques, resultado del pago) salen de la semilla; los tiempos técnicos dependen de la red real hasta Supabase y varían entre corridas.
`);

/* 04 · embudos */
const emb = (v, k) => (v.embudo ? v.embudo.map(h => `${h.hito} ${h.pct}%`).join(' → ') : '—');
const segTable = (esc, key, titulo) => {
  const o = E[esc]?.[key]; if (!o) return '';
  return `#### ${titulo}\n\n${t(Object.entries(o).sort((a, b) => b[1].validos - a[1].validos), [['Segmento', ([k]) => k], ['Válidos', ([, v]) => v.validos], ['Éxito %', ([, v]) => v.tasaExito], ['Abandono %', ([, v]) => v.tasaAbandono], ['Fracaso %', ([, v]) => v.tasaFracaso], ['Tiempo conductual mediana (s)', ([, v]) => v.conductualS?.mediana]])}\n`;
};
writeFileSync(path.join(INF, '04-embudos.md'), `# 04 · Embudos

Cada embudo usa **solo recorridos del mismo escenario** (la misma tarea). Los porcentajes son sobre los recorridos válidos del segmento (sin errores del motor ni bloqueos de infraestructura). Con segmentos chicos (N < 20) la tasa es orientativa.

## Embudo principal: de la landing a publicado (escenario «publicar»)

${E.publicar ? t(E.publicar.embudo, [['Hito', h => h.hito], ['Llegan', h => h.llegan], ['% de los que empezaron', h => h.pct]]) : 'Sin datos.'}
${['porArquetipo', 'porCanal', 'porDispositivo', 'porExperiencia', 'porPrecio', 'porIntencion', 'porRed', 'porVariante', 'porGrupo'].map(k => segTable('publicar', k, `Publicar · ${k.replace('por', 'por ')}`)).join('\n')}
## Otros escenarios

${Object.entries(E).filter(([k]) => k !== 'publicar').map(([k, v]) => `### ${k}\n\n${emb(v)}\n\n${segTable(k, 'porDispositivo', `${k} · por dispositivo`)}${segTable(k, 'porExperiencia', `${k} · por experiencia digital`)}`).join('\n')}
`);

/* 05 · tiempos */
const C = A.checkout;
writeFileSync(path.join(INF, '05-tiempos.md'), `# 05 · Tiempos

Dos relojes que **no se mezclan**:
- **Técnico (ms)**: medido. Lo que tardan la app, el servidor (con la base en Supabase) y la automatización. No es el tiempo de una persona.
- **Conductual (s)**: estimado por el modelo según el perfil (lectura de lo que hay en pantalla, decisiones, escritura). No es una medición humana.

Formato: media · mediana · p75 · p90 · desvío.

## Por escenario

${t(Object.entries(E), [['Escenario', ([k]) => k], ['Conductual, todos (s)', ([, v]) => stFull(v.conductualS)], ['Conductual, solo éxitos (s)', ([, v]) => stFull(v.conductualExitoS)], ['Técnico (ms)', ([, v]) => stFull(v.tecnicoMs)]])}
## Checkout (escenario «publicar», recorridos con datos de pago: ${C.n})

${t([
  ['Decisión (abrir Publicar → elegir plan), conductual s', C.decisionConductualS],
  ['Carga de datos (resolver pendientes), conductual s', C.cargaDatosConductualS],
  ['Carga de datos, técnico ms', C.cargaDatosTecnicoMs],
  ['Apertura del checkout (tocar Pagar → checkout), técnico ms', C.aperturaCheckoutMs],
  ['Procesamiento (Aprobar → «¡Felicitaciones!»), técnico ms', C.procesamientoMs],
  ['Total desde el panel, técnico ms', C.totalTecnicoMs],
  ['Total del recorrido, conductual s', C.totalConductualS],
], [['Tramo', r => r[0]], ['media · mediana · p75 · p90 · desvío', r => stFull(r[1])]])}
Plan elegido: ${Object.entries(C.porPlan).map(([k, v]) => `${k} ${v}`).join(' · ')}. Con un pago rechazado o cancelado antes del aprobado: ${C.conPagoFallidoPrevio}.

## Por paso (escenario «publicar»)

${E.publicar ? t(E.publicar.pasos.sort((a, b) => (b.sConductual?.mediana ?? 0) - (a.sConductual?.mediana ?? 0)), [['Paso', p => p.paso], ['N', p => p.n], ['Fallan', p => p.falla], ['Conductual s (mediana, p75, p90)', p => st(p.sConductual)], ['Técnico ms (mediana, p75, p90)', p => st(p.msTecnico)]]) : ''}
## Por paso (resto)

${Object.entries(E).filter(([k]) => k !== 'publicar').map(([k, v]) => `### ${k}\n\n${t(v.pasos, [['Paso', p => p.paso], ['N', p => p.n], ['Fallan', p => p.falla], ['Conductual s', p => st(p.sConductual)], ['Técnico ms', p => st(p.msTecnico)]])}`).join('\n')}
## Respuestas lentas de la API (> 3 s) registradas

${t(A.tecnico.lentas, [['Pedido', x => x.k], ['Veces', x => x.n]])}
`);

/* 06 · fricciones (automáticas) */
writeFileSync(path.join(INF, '06-fricciones-registradas.md'), `# 06 · Fricciones registradas por el motor

Inventario **automático** (sin curar) de lo que el motor registró. La lista curada, con severidad, evidencia y criterio de aceptación, está en \`07-fricciones.md\`. Los recorridos con error del motor se excluyen.

${t(A.fricciones, [['Tipo', f => f.tipo], ['Detalle', f => f.detalle.slice(0, 110)], ['Recorridos', f => f.recorridos], ['Ocurrencias', f => f.ocurrencias], ['Arquetipos', f => f.arquetipos], ['Escenarios', f => f.escenarios.join(', ')], ['Dispositivos', f => Object.entries(f.dispositivos).map(([d, n]) => `${d}:${n}`).join(' ')], ['Captura', f => f.capturas[0] ?? '']])}
## Revisión técnica de pantallas durante los recorridos

${t(A.pantallas.filter(p => p.n >= 3).sort((a, b) => b.toquesChicosMedia - a.toquesChicosMedia).slice(0, 40), [['Pantalla', p => p.pantalla], ['Dispositivo', p => p.dispositivo], ['Vistas', p => p.n], ['Con scroll lateral', p => p.overflowX], ['Toques < 44 px (media)', p => p.toquesChicosMedia], ['Textos < 12 px (media)', p => p.letraChicaMedia], ['Ejemplos', p => p.ejemplosChicos.join(', ')]])}
## Errores técnicos

- HTTP 5xx: ${A.tecnico.http5xx.length ? A.tecnico.http5xx.map(x => `${x.k} (${x.n})`).join(' · ') : 'ninguno'}
- Consola: ${A.tecnico.consola.length ? A.tecnico.consola.map(x => `«${x.k}» (${x.n})`).join(' · ') : 'nada'}
- Pedidos fallidos (sin contar los cancelados al navegar): ${A.tecnico.fallidas.filter(x => !/ERR_ABORTED/.test(x.k)).map(x => `${x.k} (${x.n})`).join(' · ') || 'ninguno'}
`);

/* 08 · mobile (barrido) */
const anchos = [...new Set(B.map(b => b.ancho))];
const pant = [...new Set(B.map(b => b.pantalla))];
const cell = (p, w, f) => { const r = B.find(b => b.pantalla === p && b.ancho === w); return r ? f(r) : '—'; };
writeFileSync(path.join(INF, '08-mobile.md'), `# 08 · Auditoría mobile por ancho de pantalla

Barrido de ${pant.length} pantallas en ${anchos.map(w => (w === 'desktop' ? 'compu 1280' : `${w} px`)).join(', ')} (\`motor/barrido.mjs\`), con una cuenta con Celebración publicada.
Capturas comparables: \`resultados/barrido/capturas/<pantalla>-<ancho>.png\`. Medido en la compilación de producción, wifi local hacia Supabase.
Nota: «Ir al contenido» (el enlace para saltar al contenido) aparece contado como toque chico porque queda medido fuera de pantalla; no es un problema.

## Scroll lateral y elementos cortados

${B.filter(b => b.overflowX || b.cortados?.length).length ? t(B.filter(b => b.overflowX || b.cortados?.length), [['Pantalla', b => b.pantalla], ['Ancho', b => b.ancho], ['Scroll lateral', b => (b.overflowX ? `sí (${b.scrollW}px)` : 'no')], ['Fuera del borde', b => b.cortados.join(', ')]]) : 'Ninguna pantalla tiene scroll lateral.\n'}
En el catálogo y en Aportes lo que queda «fuera del borde» son tarjetas de un carrusel horizontal (diseño intencional), no contenido roto.

## Toques menores a 44 px (cantidad / interactivos visibles)

${t(pant, [['Pantalla', p => p], ...anchos.map(w => [String(w), p => cell(p, w, r => `${r.toquesChicos}/${r.interactivos}`)])])}
## Textos menores a 12 px

${t(pant, [['Pantalla', p => p], ...anchos.map(w => [String(w), p => cell(p, w, r => r.letraMenor12)])])}
Ejemplos (375 px): ${pant.map(p => { const r = B.find(b => b.pantalla === p && b.ancho === 375); return r?.ejemplosLetra?.length ? `${p}: ${r.ejemplosLetra.join(', ')}` : null; }).filter(Boolean).join(' · ')}

## Largo de página (pantallas de scroll) y acción principal

${t(pant, [['Pantalla', p => p], ...anchos.map(w => [String(w), p => cell(p, w, r => `${r.pantallasDeScroll}${r.cta ? (r.cta.noVisible ? ' · CTA no visible' : r.cta.primeraPantalla ? ' · CTA 1ª' : ` · CTA y=${r.cta.y}`) : ''}`)])])}
«CTA 1ª»: la acción principal entra en la primera pantalla. «CTA y=…»: hay que bajar hasta esa altura para verla.

## Tiempo hasta ver contenido (ms, carga directa de la ruta)

${t(pant, [['Pantalla', p => p], ...anchos.map(w => [String(w), p => cell(p, w, r => r.listoMs)])])}
Las pantallas del panel muestran «Cargando tu evento…» hasta tener los datos del servidor: por eso tardan 2,4–4 s aun con wifi.
`);

/* dashboard */
const html = readFileSync(path.resolve('auditoria-extrema/motor/dashboard.template.html'), 'utf8').replace('/*DATA*/null', JSON.stringify({ A, B: B.map(({ ejemplosChicos, ejemplosLetra, ...r }) => r) }));
writeFileSync(path.resolve('auditoria-extrema/dashboard.html'), html);
console.log('informe generado');
