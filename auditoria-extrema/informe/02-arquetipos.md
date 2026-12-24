# 02 · Arquetipos, variantes y parámetros

Población **sintética**: 60 arquetipos. Los atributos cambian de verdad el comportamiento del motor (`motor/actor.mjs`):
la lectura y las palabras por minuto fijan el tiempo de lectura de cada pantalla; la experiencia fija la probabilidad de un toque impreciso; los errores, la probabilidad de cargar un dato inválido u omitir un campo; la paciencia es el presupuesto de tiempo **por tarea** antes de abandonar; la intención fija cuánto pesa cada duda; la sensibilidad al precio decide el plan y si compara planes; el dispositivo y la red se emulan en el navegador (ancho real, pantalla táctil, red con CDP).
Las edades y los nombres son simulados. **Estos perfiles no son personas reales**: sus tiempos son estimaciones de un modelo, no mediciones de comportamiento humano.

| ID | Arquetipo | Grupo | Edad | Exp. digital (1–5) | Lectura | Pal./min | Car./min | Paciencia por tarea (s) | Tasa de error | Precio (1–5) | Intención | Dispositivo | Red | Canal | Fecha (días) | Objetivo | Rasgos extra |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A01 | Pareja de 24 años | pareja | 24 | 4 | nada | 220 | 180 | 150 | 0.1 | 5 | media | 375 px | 4g | instagram | 200 | publicar |  |
| A02 | Pareja de 26–28 años | pareja | 27 | 4 | parcial | 220 | 180 | 200 | 0.1 | 4 | media | 390 px | 4g | instagram | 200 | publicar |  |
| A03 | Pareja de 30–32 años | pareja | 31 | 4 | parcial | 220 | 180 | 240 | 0.1 | 3 | media | 393 px | 4g | directo | 200 | publicar |  |
| A04 | Pareja de 35–40 años | pareja | 38 | 3 | todo | 200 | 180 | 300 | 0.1 | 2 | media | 414 px | wifi | google | 200 | publicar |  |
| A05 | Pareja de más de 40 | pareja | 46 | 2 | todo | 180 | 120 | 360 | 0.2 | 2 | media | compu 1280 | wifi | recomendacion | 200 | publicar |  |
| A06 | Organizan juntos | pareja | 30 | 3 | parcial | 220 | 180 | 300 | 0.1 | 3 | media | 390 px | 4g | directo | 200 | configurar |  |
| A07 | Una persona decide todo | pareja | 30 | 4 | nada | 220 | 180 | 180 | 0.1 | 3 | alta | 390 px | 4g | directo | 200 | publicar |  |
| A08 | Ninguno quiere organizar | pareja | 30 | 3 | nada | 220 | 180 | 90 | 0.1 | 3 | baja | 390 px | 4g | directo | 200 | publicar |  |
| A09 | Criterios estéticos distintos | pareja | 30 | 3 | parcial | 220 | 180 | 300 | 0.1 | 3 | media | 390 px | 4g | directo | 200 | personalizar |  |
| A10 | Delegan en familiares | pareja | 55 | 2 | todo | 170 | 110 | 300 | 0.25 | 3 | media | compu 1280 | 4g | recomendacion | 200 | publicar |  |
| A11 | Con wedding planner | pareja | 30 | 4 | parcial | 220 | 180 | 200 | 0.1 | 1 | alta | compu 1280 | 4g | directo | 200 | publicar |  |
| A12 | Primer evento importante | pareja | 25 | 3 | todo | 220 | 180 | 300 | 0.1 | 4 | media | 390 px | 4g | directo | 200 | publicar |  |
| B13 | Muy tecnológico | digital | 30 | 5 | nada | 300 | 280 | 120 | 0.03 | 3 | media | 390 px | 4g | directo | 200 | publicar |  |
| B14 | Usuario promedio de celular | digital | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 3 | media | 390 px | 4g | directo | 200 | publicar |  |
| B15 | Poca experiencia digital | digital | 50 | 1 | todo | 150 | 80 | 400 | 0.35 | 3 | media | 360 px | 3g | directo | 200 | publicar |  |
| B16 | Impaciente | digital | 30 | 4 | nada | 220 | 180 | 75 | 0.1 | 3 | media | 390 px | 4g | directo | 200 | publicar |  |
| B17 | Meticuloso que lee todo | digital | 30 | 4 | todo | 230 | 180 | 600 | 0.03 | 3 | media | 390 px | 4g | directo | 200 | publicar |  |
| B18 | No lee instrucciones | digital | 30 | 3 | nada | 220 | 180 | 240 | 0.3 | 3 | media | 390 px | 4g | directo | 200 | publicar |  |
| B19 | Clic impulsivo | digital | 30 | 3 | nada | 220 | 180 | 120 | 0.25 | 3 | media | 390 px | 4g | directo | 200 | publicar | impulsivo |
| B20 | Abre muchas pestañas | digital | 30 | 4 | parcial | 220 | 180 | 240 | 0.1 | 3 | media | compu 1280 | 4g | directo | 200 | descubrir | pestanas |
| B21 | Compara cinco competidores | digital | 30 | 4 | parcial | 220 | 180 | 90 | 0.1 | 4 | baja | compu 1280 | 4g | directo | 200 | descubrir |  |
| B22 | Necesita confirmación en cada paso | digital | 30 | 2 | todo | 220 | 180 | 360 | 0.1 | 3 | media | 390 px | 4g | directo | 200 | publicar | confirmacion |
| B23 | Se pierde en interfaces | digital | 30 | 1 | parcial | 220 | 180 | 300 | 0.3 | 3 | media | 375 px | 4g | directo | 200 | publicar | perdido |
| B24 | Vuelve a pantallas anteriores | digital | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 3 | media | 390 px | 4g | directo | 200 | publicar | retrocede |
| C25 | Busca lo más barato | precio | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 5 | media | 390 px | 4g | directo | 200 | publicar |  |
| C26 | Presupuesto ajustado | precio | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 5 | media | 390 px | 4g | directo | 200 | publicar |  |
| C27 | Relación precio-calidad | precio | 30 | 3 | todo | 220 | 180 | 300 | 0.1 | 3 | media | 390 px | 4g | directo | 200 | publicar |  |
| C28 | Paga por comodidad | precio | 30 | 3 | nada | 220 | 180 | 150 | 0.1 | 1 | alta | 390 px | 4g | directo | 200 | publicar |  |
| C29 | Premium, exige calidad visual | precio | 30 | 4 | parcial | 220 | 180 | 240 | 0.1 | 1 | media | 430 px | 4g | directo | 200 | personalizar |  |
| C30 | Abandona ante costos inesperados | precio | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 5 | baja | 390 px | 4g | directo | 200 | publicar | sorpresaCosto |
| C31 | Compara planes a fondo | precio | 30 | 3 | todo | 220 | 180 | 420 | 0.1 | 4 | media | 390 px | 4g | directo | 200 | publicar | comparaPlanes |
| C32 | Consulta el gasto con su pareja | precio | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 4 | media | 390 px | 4g | directo | 200 | publicar | consulta |
| D33 | Casamiento en 30 días | tiempo | 30 | 3 | nada | 220 | 180 | 150 | 0.1 | 3 | alta | 390 px | 4g | directo | 30 | publicar |  |
| D34 | Casamiento en 60 días | tiempo | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 3 | alta | 390 px | 4g | directo | 60 | publicar |  |
| D35 | Casamiento en 3 meses | tiempo | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 3 | media | 390 px | 4g | directo | 90 | publicar |  |
| D36 | Casamiento en 6 meses | tiempo | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 3 | media | 390 px | 4g | directo | 180 | publicar |  |
| D37 | Casamiento en un año | tiempo | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 3 | baja | 390 px | 4g | directo | 365 | descubrir |  |
| D38 | Recién comprometidos | tiempo | 30 | 3 | todo | 220 | 180 | 240 | 0.1 | 3 | baja | 390 px | 4g | directo | sin fecha | descubrir |  |
| D39 | Todavía sin fecha | tiempo | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 3 | media | 390 px | 4g | directo | sin fecha | publicar |  |
| D40 | Todo a último momento | tiempo | 30 | 3 | nada | 220 | 180 | 100 | 0.2 | 3 | alta | 390 px | 4g | directo | 12 | publicar |  |
| E41 | Llega desde Instagram | canal | 27 | 3 | nada | 220 | 180 | 120 | 0.1 | 3 | media | 390 px | 4g | instagram | 200 | publicar |  |
| E42 | Llega desde Google | canal | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 3 | alta | 390 px | 4g | google | 200 | publicar |  |
| E43 | Llega por publicidad | canal | 30 | 3 | nada | 220 | 180 | 90 | 0.1 | 3 | baja | 390 px | 4g | publicidad | 200 | publicar |  |
| E44 | Llega por recomendación | canal | 30 | 3 | parcial | 220 | 180 | 300 | 0.1 | 3 | alta | 390 px | 4g | recomendacion | 200 | publicar |  |
| E45 | Entra directo al sitio | canal | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 3 | alta | 390 px | 4g | directo | 200 | publicar |  |
| E46 | Viene del sitio de otra pareja | canal | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 3 | media | 390 px | 4g | micrositio | 200 | invitado |  |
| E47 | Solo quiere una lista de regalos | canal | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 4 | media | 390 px | 4g | google | 200 | regalos |  |
| E48 | Busca invitación digital | canal | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 2 | media | 390 px | 4g | instagram | 200 | personalizar |  |
| E49 | Quiere administrar invitados | canal | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 3 | media | compu 1280 | 4g | google | 200 | invitados |  |
| E50 | Le compartieron un link de Weda | canal | 45 | 2 | todo | 220 | 180 | 240 | 0.1 | 3 | media | 390 px | 4g | link | 200 | invitado |  |
| F51 | Desconfía de pagos online | objecion | 30 | 3 | todo | 220 | 180 | 300 | 0.1 | 3 | media | 390 px | 4g | directo | 200 | publicar | desconfia |
| F52 | No entiende qué compra | objecion | 30 | 2 | parcial | 220 | 180 | 240 | 0.1 | 3 | baja | 390 px | 4g | directo | 200 | publicar | confuso |
| F53 | No distingue funcionalidades | objecion | 30 | 2 | parcial | 220 | 180 | 240 | 0.1 | 3 | media | 390 px | 4g | directo | 200 | descubrir | confuso |
| F54 | No sabe qué plan elegir | objecion | 30 | 3 | parcial | 220 | 180 | 240 | 0.1 | 3 | media | 390 px | 4g | directo | 200 | publicar | comparaPlanes |
| F55 | Conectividad mala | objecion | 30 | 3 | parcial | 220 | 180 | 300 | 0.1 | 3 | media | 390 px | 3g | directo | 200 | publicar |  |
| F56 | Dispositivo antiguo | objecion | 30 | 2 | parcial | 220 | 180 | 240 | 0.1 | 3 | media | 320 px | 3g | directo | 200 | publicar | cpu |
| F57 | Dificultades de accesibilidad | objecion | 60 | 2 | todo | 120 | 60 | 400 | 0.2 | 3 | media | compu 1280 | 4g | directo | 200 | publicar | teclado |
| F58 | Abandona ante un error | objecion | 30 | 3 | parcial | 220 | 180 | 200 | 0.1 | 3 | media | 390 px | 4g | directo | 200 | publicar | fragilAError |
| F59 | Necesita ayuda con formularios | objecion | 30 | 1 | todo | 220 | 180 | 360 | 0.45 | 3 | media | 390 px | 4g | directo | 200 | publicar |  |
| F60 | Quiere terminar en 10 minutos | objecion | 30 | 3 | nada | 220 | 180 | 120 | 0.1 | 3 | alta | 390 px | 4g | directo | 200 | publicar |  |

**Criterio de éxito** (igual para todos, por escenario): el resultado verificado en el servidor (cuenta creada y evento guardado; publicación activa; regalo, invitado o sección persistidos; RSVP y regalo visibles en el panel de la pareja). Nunca se marca éxito por lo que muestra la pantalla.

**Probabilidad de abandono:** surge del modelo (paciencia por tarea, dudas según la intención, bloqueos reales del producto). No se fija a mano.

## Variantes conductuales (una sola variable cambiada)

| Variante | Qué cambia |
|---|---|
| base | nada |
| impaciente | paciencia × 0,4 y no lee |
| meticuloso | lee todo, paciencia × 2, casi sin errores |
| cel320 | pantalla de 320 px |
| cel430 | pantalla de 430 px |
| red3g | red 3G (300 ms, 1,6 Mb/s) |
| latencia | latencia de 800 ms |
| errores | +35 % de datos inválidos |
| noEntiende | no entiende conceptos (exp. −2) |
| intencionBaja | intención de compra baja |
| recarga | recarga la página en el medio |
| atras | usa «atrás» del navegador |
| desktop | compu 1280 × 800 |

## Redes emuladas

| Red | Latencia (ms) | Bajada (Mb/s) |
|---|---|---|
| wifi | sin emular | — |
| 4g | 70 | 9 |
| 3g | 300 | 1.6 |
| latencia | 800 | 5 |

## Escenarios

| Escenario | Necesita |
|---|---|
| descubrir | nada |
| alta | cuenta nueva (registro real) |
| publicar | cuenta nueva (registro real) |
| regalos | cuenta existente con sesión |
| sitio | cuenta existente con sesión |
| invitados | cuenta con Celebración publicada |
| retomar | cuenta existente, ingreso real por la interfaz |
| rsvp | un sitio publicado (como invitado, sin cuenta) |
| aporte | un sitio publicado (como invitado, sin cuenta) |
| encontrar | un sitio publicado (como invitado, sin cuenta) |

Escenarios por objetivo: **publicar** → publicar, alta, regalos, sitio, retomar · **configurar** → sitio, regalos, invitados, retomar, publicar · **personalizar** → sitio, regalos, publicar, retomar · **descubrir** → descubrir, alta, publicar, encontrar · **regalos** → regalos, publicar, descubrir, aporte · **invitados** → invitados, sitio, publicar, retomar · **invitado** → rsvp, aporte, encontrar, descubrir.
Mezcla de cada lote: 60 % escenarios del objetivo del arquetipo, 25 % cualquier escenario de la pareja, 15 % el mismo perfil como invitado. Variante: 40 % base, 60 % repartido entre las demás. Todo sale de la semilla del lote (`lote.json`) y la de cada recorrido (`seed` en `runs.jsonl`).
