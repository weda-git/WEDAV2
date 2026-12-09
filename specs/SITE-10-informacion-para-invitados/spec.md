# SITE-10 · Información para invitados: cronograma, guía, preguntas frecuentes y canción de fondo — spec

- **Estado:** aprobada (2026-12-07, la dueña respondió todas las preguntas) · falta el plan
- **Tamaño:** mediana (secciones nuevas en la invitación y el panel, sin dinero ni datos personales)
- **Plan:** se escribe cuando la spec esté aprobada

## Problema
Comparando con Confites, Joy, Zola, The Knot y Minted, a la invitación de Weda le falta la información práctica que los invitados preguntan por WhatsApp: a qué hora pasa cada cosa, dónde dormir, cómo llegar, y respuestas a dudas comunes. La dueña (2026-12-07) pidió sumarla **sin cargar la página**.

Qué entra, según la dueña:
- **Cronograma del día:** sí, minimalista.
- **Guía para invitados** (viaje, alojamiento, traslados): sí. Las listas largas, como los hoteles, no se muestran enteras: un botón «Ver lista de hoteles» abre una ventana con los resultados.
- **Preguntas frecuentes:** sí, en esta entrega (decidido 2026-12-07).
- **Canción de fondo:** sí.
- **No entran:** nuestra historia y fotos de invitados.

## Reglas y decisiones que aplica
| ID | Dónde está | Estado | Qué toma de ahí |
|---|---|---|---|
| SITE-01 | `docs/product-blueprint/01-feature-inventory.md` | Implementada | Bloques de la invitación (`BlockId`), orden y encendido desde el panel |
| SITE-04 | ídem | Implementada | La música es el reproductor de Spotify de la pareja; no hay API de Spotify |
| Una sola fuente | `CLAUDE.md` | Vigente | Panel, vista previa y sitio leen el mismo estado (`src/lib/weda/`) |
| Una sola letra | memoria de diseño | Vigente | Todo en Cormorant |

## Decisiones de la funcionalidad (propuestas, a confirmar)

### Cronograma (`cronograma`)
- Lista vertical de horario y momento, por ejemplo «19:00 · Ceremonia», «20:30 · Recepción», «00:00 · Fiesta». Máximo 8 filas.
- Una línea fina con puntos, sin íconos ni tarjetas. Si no hay filas, la sección no aparece.
- Va después de los eventos.

### Guía para invitados (`guia`)
- Una franja con hasta tres accesos: **Alojamiento**, **Cómo llegar** y **Recomendaciones**. Cada uno es un botón de texto que abre una ventana (en celular, una hoja que sube desde abajo).
- Dentro de **Alojamiento**: tarjetas simples con nombre, distancia o zona, un texto corto, un enlace y un código de descuento opcional.
- Lo que no se abre no se descarga: el contenido está en el estado, pero las imágenes (si hay) cargan recién al abrir.
- Solo aparecen los accesos que tienen contenido.

### Preguntas frecuentes (`faq`)
- Acordeón: pregunta visible, respuesta al tocar. Máximo 10.
- Ofrecer 4 o 5 preguntas sugeridas para que la pareja complete («¿Puedo ir con chicos?», «¿Hay estacionamiento?», «¿Hasta qué hora es?»), sin respuestas inventadas.

### Canción de fondo
- **Nunca suena sola:** los navegadores bloquean el sonido automático. Un botón flotante chico con ícono de nota («Escuchar») la pone y la pausa. Recuerda la elección durante la visita.
- Con «reducir movimiento» o datos móviles no cambia nada: igual espera el toque.
- **Fuente (decidido 2026-12-07, dueña):** una lista corta de temas instrumentales libres que ofrece Weda. La pareja elige uno; no sube audio ni usa Spotify. El audio carga recién al tocar «Escuchar». Subir un MP3 propio queda para más adelante, si lo piden.

### Común a todas
- **Planes** (decidido 2026-12-07, dueña): cronograma, guía y preguntas frecuentes en Regalos y Celebración; la canción de fondo solo en Celebración, como la playlist. El plan Regalos no la publica aunque esté cargada.
- Los datos viven en el borrador (`draft` JSON), como el resto de las secciones: **no cambia el esquema**.
- Se encienden, se apagan y se ordenan como los otros bloques. El ejemplo `/ejemplo` muestra cronograma y guía con datos de muestra.

## Criterios de aceptación
| # | Criterio | Cómo se verifica |
|---|---|---|
| CA-1 | Cada sección nueva aparece solo si está encendida y tiene contenido | Prueba de `logic`/`site-model` · recorrido |
| CA-2 | El panel, la vista previa y el sitio muestran lo mismo | Recorrido |
| CA-3 | La lista de hoteles no está en la página hasta tocar «Ver alojamiento»; la ventana se cierra con Escape, con la X y tocando afuera, y devuelve el foco | Recorrido en celular y compu · teclado |
| CA-4 | La canción no suena hasta que el invitado toca el botón; el botón tiene nombre accesible y estado (sonando o pausada) | Recorrido |
| CA-5 | El peso inicial de la invitación no crece más de 15 KB (sin contar el audio, que carga al tocar) | Comparar el build antes y después |
| CA-6 | Los enlaces que carga la pareja (hoteles, mapas, audio) pasan por el mismo saneado que los demás (solo `https:`) | Prueba de `sanitizeDraft` |

## Fuera de alcance
- Nuestra historia y fotos de invitados (la dueña dijo que no).
- Buscar hoteles automáticamente o mostrar precios en vivo.
- Reservas desde Weda.

## Preguntas abiertas
1. ~~¿En qué plan entra cada sección?~~ → decidido (2026-12-07, dueña): cronograma, guía y preguntas frecuentes en los dos planes; canción de fondo solo en Celebración.
2. ~~¿Las preguntas frecuentes entran ahora?~~ → decidido (2026-12-07, dueña): sí, en esta entrega.
3. ~~Canción de fondo, de dónde sale~~ → decidido: temas libres de Weda. Falta elegir cuáles (3 a 5 temas con licencia libre para uso comercial, guardando la licencia de cada uno) y alojarlos en Weda.
4. ~~¿La guía lleva «Recomendaciones»?~~ → decidido (2026-12-07, dueña): sí, como tercer acceso, en ventana igual que los hoteles.

## Revisión de consistencia
- Agrega bloques nuevos a `BlockId`; hay que actualizar el inventario (SITE-10) y el Blueprint al cerrar.
- No toca dinero ni datos de invitados.

## Verificación al cerrar
`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` y recorrido en celular y compu (ejemplo, panel y vista previa).
