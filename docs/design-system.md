# Weda · Sistema de diseño (lo que hoy existe en el código)

Este documento describe **lo que está implementado**. No es una propuesta. Donde no hay una definición en el código o en la documentación, figura en «Vacíos» y no se inventa una respuesta. Los criterios de decisión (cuándo y por qué) están en [product-principles.md](product-principles.md).

**Principio de identidad:** hay tres contextos visuales y **no se mezclan**. Un cambio en uno no debe filtrarse a los otros (no tocar estilos globales para resolver un problema local).

| Contexto | Dónde vive | Archivos de estilos |
|---|---|---|
| Landing | `/` | `src/styles.css` (+ componentes en `src/components/feature-demos.tsx`, `float-nav.tsx`) |
| Administración (crear evento y panel) | `/crear*`, `/panel*` | `src/panel.css` (prefijo `pn-`) |
| Página pública de la pareja | `/ejemplo*`, `/sitio/$slug*` | `src/ejemplo.css`, `src/invitacion.css`, `src/demo.css` (raíz `.dm-root`, prefijos `ej-`, `iv-`, `rg-`, `dm-`) |

## 1. Tipografía

**Geist (variable)** en landing, onboarding y panel (decisión de 2026-10; reemplaza a Arial). **Excepción: el micrositio mantiene su tipografía anterior** — Cormorant Garamond en la portada y en las secciones de la invitación posteriores a la portada, y Arial en la barra superior, el pie, los pop-ups y la lista de regalos — y lo mismo en todo lo que lo reproduce: `/ejemplo*`, `/sitio/*` y la tarjeta de demostración «Sitio del casamiento» de la landing (`fd-*`, incluida su portada). Esos archivos (`invitacion.css`, `ejemplo.css`, `demo.css`) siguen igual. **Desde 2026-10-24 Cormorant Garamond se sirve localmente** (`public/fonts/cormorant/`, variable, `latin` y `latin-ext`, SIL OFL 1.1; `@font-face` en `src/typography.css`, `preload` en `/ejemplo` y `/sitio`): ya no se pide a Google Fonts (sin otro dominio ni hoja de estilos externa). La tipografía visible no cambia. Se sirve desde `public/fonts/geist/` (`latin` y `latin-ext`, licencia SIL OFL 1.1 en `OFL.txt`), con `@font-face` y los tokens en `src/typography.css` (cargado desde `__root.tsx`, con `preload` del subconjunto latino). Pila de respaldo: `ui-sans-serif, system-ui, …, Arial`. No hay otras familias ni Google Fonts.

| Token | Celular | ≥ 768 px | Uso |
|---|---|---|---|
| `--t-display-xl` | 42 | 64 | Título del hero de la landing (con tope `min(…, 8.6vw)` para que entre en un renglón) |
| `--t-display-l` | 36 | 48 | Techo de los títulos de sección de la landing |
| `--t-page` | 28 | 32 | Títulos de página (panel, onboarding), mínimo de los títulos de sección de la landing |
| `--t-section` | 22 | 24 | Títulos de tarjeta/sección |
| `--t-subtitle` | 18 | 20 | Subtítulos |
| `--t-body` / `--t-small` / `--t-label` / `--t-btn` | 16 / 14 / 13 / 15 | igual | Texto, secundario, etiquetas, botones |

Pesos: `--w-regular` 400 (texto), `--w-medium` 500 (navegación, botones, etiquetas, títulos secundarios, hero), `--w-semibold` 600 (énfasis, métricas, precios, títulos de página y los nombres de la pareja en la portada). Interlineado: `--lh-display` 1.05, `--lh-title` 1.15, `--lh-snug` 1.3, `--lh-body` 1.5. Tracking: `--ls-display` −.03em, `--ls-title` −.02em, `--ls-section` −.01em. Sin mayúsculas sostenidas ni tracking ancho: los rótulos van en minúscula (excepciones: ninguna). Números con `tabular-nums` (montos, contadores, conteos).

- Los tamaños de componentes que no están en la escala se siguen definiendo a mano (ver Vacíos); migrar el resto a los tokens es trabajo pendiente.

## 2. Color

> **Desde el 2026-12-05 (#103):** hay **un solo verde de acción**, `--weda-primary` `#747453` (hover `#646446`, en `typography.css`), en la landing, la cuenta, el armado y el panel. Los botones comunes del panel son suaves (`--pn-btn` `#f0f0ec`), no gris oscuro. Lo que sigue sobre `#4a4a4a` como primario o `#b9b793` en «Publicar» describe el estado anterior. Detalle al final, en «Panel claro y un solo verde».

**Base común (landing y panel):** tinta `#3b3c3a`, texto secundario `#575757`, líneas `rgb(59 60 58 / .16–.30)`.

**Landing (`styles.css`):** fondo `oklch(0.948 0.008 106)`; `--primary` `#c0bfa4` (verde clarito de Weda, con texto `--ink`); `--accent` `#dfdecc`; anillo de foco (`--color-ring`) en `--foreground`; `--destructive` `oklch(0.55 0.18 26)`; además `--paper #f5f2eb`, `--slate #959571`, `--section #f3f0e8`. El verde oscuro y el lima heredados de la plantilla original ya no se usan.

**Panel (`panel.css`, variables `--pn-*`):**
- grises neutros del panel (sin azul, decisión de la dueña 2026-10-21): `--pn-slate #6b6b6b` (acentos y estados activos), `--pn-slate-d #4a4a4a` (botones primarios, énfasis), `--pn-slate-l #9a9a9a`; superficies tintadas `rgb(60 60 60 / .08)`;
- **fondo blanco** en todo el panel (decisión de la autora; `--pn-bg` y `--pn-paper` son `#fff`), con bordes finos para separar bloques;
- estados con color además de texto: verde (`#e7efe4` / `#34502c`) = completo, ámbar (`#fbf0dc` / `#6b4a10`) = falta completar, neutro = oculto o sin empezar, rojo `#b3402f` = destructivo y error de guardado.

**Página pública (`invitacion.css`):** `--iv-ink #3b3c3a`, `--iv-muted #575757`, `--iv-slate #66747f` (un punto más profundo para que el texto blanco llegue a 4,5:1), `--iv-paper #f5f2eb`, `--iv-section #f3f0e8`, `--iv-tonal #f4f4f2`; `/ejemplo` usa además `--ej-slate #5A646C`.

## 2b. Logo (v2.0, 2026-11-07)

- **Archivo oficial:** `public/weda-logo.svg`; en la interfaz se usa el componente `WedaLogo` (`src/components/weda-logo.tsx`), con la misma geometría y dentro de un enlace `.seed-logo` que tiene su nombre accesible («Weda, …»).
- **Ajuste aprobado por la dueña:** las letras se ven apenas más finas que en el archivo (un filtro `feMorphology` de 6 unidades) y se acercan 12 unidades por letra, así el interletrado visual queda igual. Los círculos no cambian. Para volver al grosor del archivo, `THIN = 0`.
- **Color, solo los dos del manual:** `#ECE9E2` (White Tea, `--logo-on-dark`) sobre fondos oscuros, que es la barra de la landing, el pie de la landing y el pie de cada sitio; y `#5D573F` (Dragon, `--logo-on-light`) sobre fondos claros, que es el panel, el armado del casamiento y las páginas legales. No se usa sobre `#9B9779` ni `#9F9E88`.
- **Tamaño:** alto `1em` del enlace (ancho proporcional 4,63:1) y mínimo 80 px de ancho. Barra: 21 px de alto; pie de la landing: 38 px.
- **Ícono de la pestaña:** `public/favicon.svg`, con los dos círculos del logo en Dragon. `favicon.ico` y `apple-touch-icon.png` todavía son los anteriores.

## 3. Forma y espacio

- **Botones en píldora** (`border-radius: 999px`) en los tres contextos; alto mínimo 48 px en el panel (`.pn-btn`), 44 px en los botones chicos (`is-small`) y filas táctiles.
- **Campos:** alto mínimo 48 px, borde 1 px, radio 12 px, texto 16 px (evita el zoom en iOS).
- **Diálogos:** radio 24 px, fondo blanco, ancho máximo 560 px (`is-small` 440, `is-wide` 760, `is-preview` 460).
- Tarjetas de regalo: radio 22 px, foto cuadrada, monto sobre la foto (mismo orden que la página pública).
- El espaciado es ad hoc (valores en px y `clamp()` por componente).

## 4. Componentes del panel (`src/components/panel/`, `src/routes/panel.*.tsx`)

| Componente | Qué hace y reglas de uso |
|---|---|
| `Field` | Etiqueta + control + ayuda + error con ids asociados. Los opcionales se marcan «· opcional». |
| `ToastProvider` / `useToast` | Avisos breves; admiten acción «Deshacer» (botón de 44 px). Se cierran al cambiar de ruta y, con un diálogo abierto, suben a la parte superior para no tapar sus botones. |
| `ConfirmDialog` | Confirmación de acciones destructivas (eliminar invitado, grupo, reiniciar la demo). |
| `Locked`, `LockedBlock` | Función no incluida en el plan elegido: qué es, en qué plan está y que lo cargado se conserva como borrador; el botón «Ver los planes» abre el diálogo de planes. Sin upsell en el resto de las pantallas. |
| `PlansProvider` / `usePlans` | Diálogo «Elegí tu plan para publicar» (precio por evento, qué incluye, borradores). Se abre desde «Publicar», «Elegir plan» y `Locked`. |
| Landing: `LandingPlans` | Tres tarjetas con la misma jerarquía (nombre, frase, precio, 4–5 funciones, «Ver lo que incluye» abre un diálogo, CTA «Empezar gratis»). Cada tarjeta es una sola superficie crema (`--section`), sin caja gris arriba ni borde (2026-11-01). Sin plan «recomendado». Todo sale de `plans.ts`. |
| `PreviewFrame` | La página pública real en un `iframe` del mismo origen; puede llevar la vista a una sección (`anchor`; `jump` repite el pedido para la misma sección y espera si la sección todavía no existe). |
| `PublishDialog` (`panel/publish-dialog.tsx`) | Elegir → revisar y pagar (pago de prueba) → publicada; con publicación existente, «Tu publicación» (bajar, volver a publicar; el cambio de plan está bloqueado mientras DP-23 siga pendiente, D-05). Clases `.pn-pay` (lista de datos), `.pn-upgrade` (se retira con PAY-01), `.pn-spin`. Ver `ux-flows.md`. |
| `SaveStatus` | «Cambios guardados en este dispositivo» / «Guardando…» / «No se pudieron guardar los últimos cambios». |
| `PhotoPicker`, `CoupleDialog` | Foto de portada y datos del casamiento. Patrón compacto: botón «Subir una foto» + fila de miniaturas (`pn-cover-pick`: «Tu foto» si ya subió una, y las imágenes de muestra), selección visible con borde y nombre en negrita. |
| `GroupsView` | Mesas y grupos dentro de Invitados. |
| Chips de estado | `is-ok`, `is-todo`, `is-off`, `is-doing`, `is-done`. |
| Selector segmentado `.pn-switch` | Alternar vistas (Invitados / Mesas y grupos, Editar / Vista previa, filtros de asistencia). |
| Solapas `.pn-tabs` | Módulo de regalos. Hasta 560 px ocupan todo el ancho en columnas iguales y usan la etiqueta corta (`pn-tab-short`); el título largo va dentro de cada panel. Nunca deben necesitar scroll lateral. |
| Lista ordenable (`SortableGrid`, Mis regalos) | Las tarjetas se arrastran para ordenarse (mouse: agarrar y llevar; celular: mantener apretado un instante y llevar), Alt + flechas con teclado; tocar una tarjeta abre su edición. Sin flechas de subir/bajar. |

| Editor de «Tu página» | Rediseño del 2026-11-25: una sola columna (hasta 880 px), **sin vista previa dentro del editor**. Arriba, «Tu página» y el botón verde «Ver mi página», que abre el pop-up de vista previa. Debajo, dos tarjetas: «Tus secciones», con barra de avance «N de M listas», y «Sumá más secciones». Al editar, una barra con «← Tu página», el nombre y el lugar de la sección («Eventos · 3 de 5») con flechas para moverla, y «Listo» en verde. |
| Tarjetas de la lista | `.rg-grid` / `.rg-card`: foto, monto sobre la foto y nombre, con «Editar» y «Quitar»; toda la tarjeta abre la edición. |
| Más opciones `.pn-more` | `<details>` para campos opcionales de un formulario corto. |

**Patrones de interacción vigentes (obligatorios al agregar pantallas):**
- Botones de un diálogo o formulario: **Cancelar a la izquierda, acción principal a la derecha** (`.pn-actions.is-end`).
- Quitar algo reversible: aviso con **Deshacer**; destructivo e irreversible: `ConfirmDialog`.
- Los cambios del panel **se guardan solos**; no hay botón «Guardar» por pantalla (los diálogos de edición sí confirman).
- Botón «Vista previa» siempre visible en la cabecera del panel (abre un pop-up con la página pública).
- En pantallas táctiles todo botón llega a 44 px (`pointer: coarse`).
- Ver el resultado: «Ver mi página», arriba de «Tu página», y «Vista previa», en la barra del panel, abren la página real en un pop-up. El editor no repite una vista previa al costado (decisión de la dueña, 2026-11-25).
- Una acción principal por pantalla; las secundarias son «ghost» (borde, sin relleno).
- El plan restringe el acceso, no borra datos: al cambiar de plan se conservan.

## 4b. Landing en celular (hasta 640 px)

Reglas vigentes: la barra superior (`FloatNav`) **conserva sus dos píldoras translúcidas** (sin relleno arriba de todo, «globo» de vidrio al scrollear); no se le pone `backdrop-filter` ni `transform` al header, porque el menú es `position: fixed` y se desancla; alturas de pantalla con `svh` (no `lvh`/`vh`); objetivos táctiles de 44 px; los ajustes de celular van al final de `styles.css`, dentro de `@media (max-width: 640px)`, para no tocar tablet, escritorio ni `/encontrar`.

## 4b-bis. Landing · rediseño de secciones (2026-11-01, pedido de la dueña)

Se mantienen la tipografía (Geist), la paleta, el video, las fotos, la barra (`FloatNav`) y el texto y los botones del hero. Cambió la composición de las secciones de abajo. Los estilos van en un bloque al final de `styles.css` («REDISEÑO LANDING 2026-11»).

- **Espaciado y jerarquía (como The Knot):** cada sección deja 60 px arriba y abajo en compu y 40 px en celular (`--k-pad`); el contenido llega hasta 1200 px con 32 px a los costados (20 px en celular). Títulos de sección 36 px (28 px en celular, `--k-h2`); «Testimonios» un escalón más grande. La primera sección después del hero deja 28 px arriba en celular para que su título asome. Regalos arranca con las esquinas curvas (`--curve`) sobre la sección anterior.
- **Testimonios (`.tk`):** como The Knot: título centrado y una fila de tarjetas grises (cita, foto chica y nombre) que se desplaza de costado; 3 por pantalla en compu, 2 en tablet y una y algo en celular. Las flechas, a la derecha, avanzan de a una tarjeta y al llegar a una punta vuelven a la otra.
- **Tarjetas de «Todo para compartir»:** son enlaces a `/crear/cuenta`; al pasar el mouse la demo se agranda un 5 % (sin efecto en pantallas táctiles ni con «reducir movimiento»).
- **Ritmo de secciones (como The Knot):** bloques planos, sin curvas entre secciones, alternando blanco y el gris casi imperceptible de las demos de «Todo para compartir» (`#f6f7f8`): funciones blanco · regalos gris · testimonios blanco (sin foto de fondo, letras oscuras) · planes gris (tarjetas blancas) · cierre verde oscuro · pie gris oscuro (`--foreground`).
- **Cierre (`.closing-section`):** franja `#959571` con letras blancas antes del pie: la frase «Empezá a armar tu casamiento hoy.» (2026-11-20; antes «Weda reúne la lista de regalos, el sitio y las confirmaciones de tu casamiento.», «Crear mi evento» (píldora blanca) y el enlace «Encontrá una lista de regalos» (`/encontrar`). Por eso el pie ya no repite «Crear mi evento».
- **Regalos (`#regalos`, `.duo-split.is-path`)** *(desde 2026-11-19 está en `/lista-de-regalos`, no en la landing)*: sin foto (pedido de la dueña); todo va centrado sobre el gris `#f6f7f8`. Los cuatro pasos forman un recorrido: cada ícono va en un círculo blanco de 64 px y una línea fina los une. El botón va en el verde oscuro `#959571` con letras blancas, como el cierre (pedido de la dueña); fuera de esos dos lugares la landing no usa verde. En compu van en fila; hasta 900 px, en columna con la línea vertical y el texto a la derecha. El número de cada paso queda solo para lectores de pantalla (el orden lo da la lista). El botón «Crear mi lista de regalos» va centrado debajo.
- **Testimonios (`.tq.is-people`):** rótulo «Testimonios» en minúscula y sin barra, sin comillas decorativas ni barra de progreso. Bajo la cita va solo la foto de la pareja que habla, con su nombre al lado (`.tq-by`, nombre con `aria-live`). Las cuatro fotos ocupan el mismo lugar (`.tq-avatar`) y cambian con un fundido junto con la cita; no hay fila con todas las parejas (pedido de la dueña). Se pasa de una a otra con las flechas. La sección usa `overflow: clip` (con `hidden` se desplazaba de costado al hacer clic).
- **Planes:** ver `LandingPlans` en la tabla de componentes.
- **Pie:** botón «Crear mi evento» (blanco) debajo de la frase; texto legal a 13 px.
- **«Todo para compartir su casamiento»:** sin cambios. Agrandar la demo de regalos deformaba las tres escenas, que están armadas para cajas cuadradas (`container-type: size`).

## 4c. Panel · mejora visual móvil (2026-10)

Dirección: mismo Arial, misma paleta pizarra, menos contenedores. Valores vigentes en `src/panel.css` (se agregaron como tokens `--pn-r-*` en `.pn-root`/`.pn-dialog`):

- **Radios:** controles 12 px (`--pn-r-ctl`), tarjetas y fotos 16 px (`--pn-r-card`), diálogos y hojas 20 px (`--pn-r-sheet`), píldoras 999 px, círculos 50 %. Excepciones deliberadas: el marco del celular de la vista previa  (copia la invitación). Lista completa de tokens en §4c-bis.
- **Tipografía (panel):** 12 · 13 · 14 · 15 · 16 · 18 · 20 · 26 px. Se unificaron 11.5/12.5/14.5/17/19/22.
- **Estado «seleccionado» en regalos:** tilde circular arriba a la izquierda de la foto (pizarra en tarjetas, blanco sobre las fotos de los sets) + aro interior de 3 px. Se reemplazan los halos dobles y las sombras.
- **Tarjeta de regalo** (`.pn-gcard`): sin caja ni sombra; foto cuadrada, nombre (2 renglones), monto en negrita pizarra y una sola acción. En «Tu lista» las acciones son íconos de 44 px (`Editar`, `Quitar`), sin borde.
- **Sets** (`.pn-settile`): degradé inferior reforzado (0.05 → 0.86) para que el nombre y el contador se lean sobre cualquier foto.
- **Barra de selección** (`.pn-selbar`): cantidad y monto a la izquierda, «Ver» a la derecha; `.pn-pick` deja 80 px al final para que no tape el contenido.
- **Invitados (2026-10-21):** una sola lista para todos los anchos (`.gl-*`): cuatro bloques de totales (Total, Confirmados, Sin responder, Con restricción), buscador, filtros desplegables combinables (Respuesta, Restricción, Grupo o mesa y Origen, con «Limpiar filtros») y una fila por persona con avatar, nombre y etiquetas de estado, grupo o mesa, restricción y origen. Tocar la fila abre la edición (estado, grupo y menú se cambian ahí); el tacho elimina con «Deshacer». En el celular los totales se compactan y queda solo el tacho. Ya no hay tabla con selectores.
- **Celular, ajustes de la auditoría responsive (2026-10-20):** en «Regalos» el encabezado apila título y descripción a lo ancho con «Copiar enlace»/«Crear regalo» en una fila debajo, y las solapas no se parten en dos renglones (una línea cada una, con desplazamiento horizontal). En los diálogos con formulario (≤ 560 px) Cancelar y Guardar comparten fila y la acción destructiva («Eliminar») queda aparte, arriba. Los íconos dentro de `.pn-btn` no se encogen. La auditoría (320–768 px) no encontró desborde horizontal en el panel; falta validar en dispositivos reales.
- **Hoja inferior** (`.pn-dialog.is-sheet`, ≤ 560 px): pegada abajo, hasta 90 dvh, botones fijos al pie. Todo `.pn-dialog .pn-actions.is-end` queda a la vista en celular.
- **Mesas:** accesos con conteo (`.pn-mesa-nav`: «Sin lugar N», una píldora por mesa), selector compacto por persona («Asignar a…» si no tiene mesa). No hay capacidad por mesa en el modelo, por eso no se muestra.
- **Editor del sitio en celular:** la barra de la vista previa dice «Editando: sección», la vista se oculta con un botón y se pliega sola cuando el teclado reduce el `visualViewport` más de 150 px con foco en un campo de la página.
- **Segunda ronda (superficies, referencias visuales).** Principios adoptados (sin copiar estilos): grupos sobre una *superficie tintada* en vez de bordes (`--pn-surface` = pizarra al 8 %, `--pn-surface-2` al 16 %); «seleccionado» = pizarra sólida con texto blanco (píldoras, solapas, categorías) o aro interior de 2 px (tarjetas, planes, secciones abiertas, totales); filas con inicial + título + detalle + estado + chevron; hojas inferiores con asa y cierre circular. El fondo de la página sigue siendo blanco y no se agregaron colores.
  - Solapas y selectores de vista (≤ 560 px): píldoras sobre superficie; la activa en pizarra.
  - Barra inferior (< 900 px): el ítem activo es una píldora tintada (se eliminó la barra superior de 3 px).
  - Diálogos (≤ 560 px): todos son hojas pegadas abajo (`.pn-dialog`, hasta 92 dvh), con asa, cierre circular de 44 px (texto accesible «Cerrar») y botones fijos al pie.
  - Regalos: categorías como píldoras con scroll horizontal (`.pn-chips`/`.pn-chipbtn`), tarjetas sobre superficie (`.pn-gcard`), barra de selección flotante con sombra funcional. A ≤ 380 px el monto de «Tu lista» ocupa su renglón.
  - Invitados (≤ 760 px): fila = tarjeta suave con inicial (`.pn-avatar`), nombre, detalle (mesa · restricción) y chip de estado (`.pn-gchip`). Eliminar vive en la hoja «Editar invitado».
  - Mesas: cada grupo es una tarjeta sobre superficie. Editor: cada sección es una tarjeta; la abierta lleva aro. Inicio: cada etapa es una tarjeta; la siguiente lleva aro.
  - Estados deshabilitados: el botón «Elegí un plan» explica el motivo; al llegar al máximo de fotos, el texto dice qué hacer.
- **Cabecera:** botón «Vista previa» de 44 px y bajadas (`.pn-sub`) de 15 px en celular.

## 4c-bis. Tokens del panel (`panel.css`, 2026-10-28)

Se definen en `.pn-root, .pn-dialog` (arriba de `panel.css`). Solo valen dentro del panel y del alta: no se usan en la landing ni en la página pública. Un valor literal igual a un token **no** se reemplaza si cumple otra función (por ejemplo, el cuadrado de un ícono de 44 px no es un objetivo táctil).

| Token | Valor | Para qué se usa |
|---|---|---|
| `--pn-r-ctl` | 12 px | Controles: campos, botones del panel, selector segmentado, botones de la barra lateral, opciones de ícono. Los anidados restan su margen: botón chico `calc(var(--pn-r-ctl) - 2px)`, opción dentro de la pista de `.pn-switch` `- 3px` |
| `--pn-r-note` | 12 px | Avisos y cajas chicas dentro de una pantalla o diálogo: `.pn-banner`, resultado de importar, `.mg-empty`, cita de un regalo recibido, nota de la ventana en vivo, `.pn-pay`, opciones de `.pn-upgrade` |
| `--pn-r-card` | 16 px | Tarjetas y bloques: `.pn-cfg-block`, `.mg-card`, totales y herramientas de Invitados, perfil de la barra lateral, ventana en vivo, escenario de la vista previa, foto de regalo propio |
| `--pn-r-gift` | 22 px (18 px a ≤ 640 px en `.rg-grid` y `.pn-catalog`) | Tarjetas de regalo (`.rg-card`, `.pn-gcard` del catálogo, «Regalo propio»). La foto interior usa `calc(var(--pn-r-gift) - 5px)` y sigue sola el cambio de celular |
| `--pn-r-sheet` | 20 px | Diálogos y hojas inferiores |
| `--pn-h-ctl` | 48 px | Campo de texto y control grande: inputs, buscador de Invitados, botón del alta, solapas, `summary` de «Más opciones» y de ayuda, filas de navegación del celular |
| `--pn-h-touch` | 44 px | Mínimo táctil: botón del panel y de los diálogos, casillas, enlaces y botones chicos con `pointer: coarse`, «Volver»/«Listo» del constructor |
| `--pn-h-small` | 40 px | Control chico con mouse: `.pn-btn.is-small`, `.pn-link`, selectores, opciones de `.pn-switch`, «Vista previa» y «Publicar» de la cabecera |
| `--pn-fs-label` | 14 px | Rótulo de un campo (`.pn-field > label`, `legend`, `.pn-label`) |
| `--pn-fs-help` | 13 px | Ayuda, error y detalle debajo de un campo o fila: `.pn-hint`, `.pn-error`, `.pn-terms`, `.pn-status-line`, `.ed-hint`, estado de una fila del constructor, detalle de `.pn-upgrade` |
| `--pn-hover` | `rgb(59 60 58 / .05)` | Hover de filas y opciones (navegación lateral, filas y opciones de ícono del constructor) |
| `--pn-hover-ghost` | `rgb(59 60 58 / .06)` | Hover del botón con borde (`is-ghost`) fuera de la jerarquía del panel (alta y cuenta) |
| `--pn-disabled` | .5 | Opacidad de `.pn-btn` y `.pn-link` deshabilitados (una sola regla). Los íconos (`.pn-icon`) usan .3 a propósito: sin texto, el estado se lee por el contraste |

- **Foco:** una sola regla para todo el panel y los diálogos: `outline` 2 px `--pn-slate-d` con 2 px de separación (`:focus-visible`); en el alta, el contorno usa `--pn-ink`.
- **`.pn-label` vs. `.pn-group-label`:** `.pn-label` es el rótulo de un campo. El título de grupo del diálogo «Publicar» («Se publica», «Antes de publicar», «Mejorar tu plan») es `.pn-group-label` (13 px, semibold, `--pn-slate-d`). Antes compartían clase y la regla de «Publicar» le ganaba a todo el panel.
- **Excepción:** el aviso breve (`.pn-toast`) se dibuja fuera de `.pn-root` y no puede usar los tokens; lleva los mismos valores escritos a mano (12 px, 44 px).

## 4d. Rediseño de la arquitectura del panel (2026-10)

- **Acciones (panel y diálogos):** primaria = gris oscuro (`#4a4a4a`) en negrita con esquinas de 12 px; secundaria (`is-ghost`) = superficie tintada sin borde; terciaria = enlace (`pn-link`); destructiva = rojo (`is-danger`). Las píldoras quedan para filtros, solapas, selectores de vista y la barra flotante de regalos. Encabezados compactos (`.pn-page-head.is-compact`): título de 24 px y una acción chica a la derecha (baja a un segundo renglón a ≤ 380 px).
- **Inicio:** pareja y fecha, UNA tarjeta «Siguiente paso» (copia y destino salen de `nextAction()` en `journey.ts`; «Configurar aportes» abre `/panel/regalos?tab=cobro`), «Estado» con un conteo real («N de M pasos listos», sin porcentajes: los segmentos reflejan el estado de cada etapa) y tres accesos (Invitación, Regalos, Invitados) con su dato real. Publicar queda como acción secundaria. En escritorio, siguiente paso y estado van en dos columnas.
- **Editor de la página:** navegación de secciones con punto de estado (verde completa, ámbar falta, gris oculta/sin cargar): Portada · Eventos · Confirmación · Dress code · Fotos · Mensaje final · Música (las que el plan no incluye quedan marcadas con su plan). Solo se ven los campos de la sección elegida; en «Eventos» cada momento es una fila que se abre sola (una a la vez) y tiene su «Mostrar». Celular: «Vista previa» abre la página pública real a pantalla completa (`.pn-pvfull`, con «Volver a editar»); la navegación de secciones queda fija arriba. Escritorio (≥ 1100 px): secciones | campos | vista previa fija. El botón «Vista previa» del encabezado se oculta en el editor del celular para no duplicar la acción.
- **Regalos:** encabezado «Tu lista de regalos» + «N regalos · $ total» y «Agregar regalos» como acción principal (se oculta en «Elegir regalos»). Solapas: Elegir · Mi lista · Aportes · Recibidos (mismos contenidos que antes; «Cobro» pasó a llamarse «Aportes»).
- **Invitados:** cuatro cuadrados de resumen siempre visibles (`.gl-stats`, también en cero); alta con el botón «Agregar invitado», que abre el formulario completo (sin campo de alta rápida); filtros como píldoras con conteo; estado vacío centrado y a todo el ancho (`.pn-empty.is-centered`) con «Agregar invitado», «Importar desde Excel» y un enlace.

- **Alta (`/crear/*`: registro, datos y foto):** de fondo, la propia landing oscurecida con un velo (un `iframe` decorativo en `src/routes/crear.tsx`; los tres pasos de arranque van sobre blanco) y una tarjeta blanca (`#fff`, radio 20) con los campos; el cierre es un círculo blanco. Los botones principales son gris claro neutro (`#e8e9ea`, texto oscuro) y los secundarios blancos con borde gris; el interruptor activo va en gris medio `#9a9d9f`. Todo en la gama de blancos y grises. Sin sombras. En el paso de la foto en celular, la tarjeta ocupa la pantalla sin scroll.

## 4d-bis. Inicio del panel en dos capas (2026-10-21)

- **Inicio, secciones** (`.hm-path` y `.hm-manage`, ambas con `.hm-grid` y `.hm-tile`): tarjetas de borde fino con ícono en cuadrado tenue, título, una línea de texto y flecha; sin numeración y sin etiquetas de estado (solo la de plan bloqueado). Una columna en celular, dos desde 720 px (con cantidad impar, la última ocupa el ancho), tres desde 1100 px. «Gestión de invitados» va abajo, separada por una línea fina.
- **«Publicar» siempre a mano:** `.pn-publish-btn` (verde clarito `#dfdecc` de la marca, píldora; texto e ícono de corazón en gris oscuro) en `.pn-top-actions` junto a «Vista previa» en todas las pantallas del panel; en celular (≤ 767 px) la cabecera es una sola fila, sin logo: avatar con los nombres de la pareja y «Borrador» a la izquierda (lleva al perfil), y «Vista previa» (solo ícono, el nombre sigue accesible) y «Publicar» a la derecha. El diálogo «¿Qué querés publicar?» en compu (≥ 860 px) resume cada opción (3 puntos destacados; el resto en «Ver más») para entrar sin scroll. «Publicar» no va en el menú (no es una sección): la barra lateral y la inferior muestran solo Inicio, Regalos, Tu página e Invitados. Excepción deliberada a «botones suaves»: es la acción principal.
- Regla: una pantalla puede tener una capa principal (con pasos y un cierre destacado) y otra de administración quieta; no mezclar los accesos de ambas en la misma grilla.

## 4d-ter. Publicar: tres cuadrados de producto (2026-10-21)

> **Reemplazado 2026-11-03 (D-01):** con dos planes el diálogo muestra **dos** cuadrados (Regalos y Celebración), con las mismas piezas. Lo que sigue describe la versión de tres.
>
> **Trial y pausa (2026-11-04, PAY-07):** `.pn-trial` es una línea discreta, de 13 px y gris, sin fondo ni borde: «Te quedan 13 días y 5 horas para crear gratis, hasta el 18 de noviembre a las 09:00 (hora de Argentina)» + enlace «Elegir plan» (`trialRemaining` en `plans.ts`: períodos de 24 h, sin días de calendario). La pausa usa `.pn-banner is-info` con el texto de BR-64, y el contenido del panel en `fieldset.pn-readonly`. En el diálogo de publicar, Celebración lleva `.pn-prod-tag.is-recommended` («Recomendado», gris oscuro del panel, sin color nuevo), y la fila de datos dice «Sin renovaciones» en lugar de la duración.
>
> **Operaciones bloqueadas (2026-11-04, PAY-01, BR-62):** `OperationNotice` (`panel/ui.tsx`, `.pn-opnotice`) reemplaza a `Locked` (`.pn-locked`, retirados): un aviso en línea, gris, con candado, «Se habilita al publicar con Celebración» y «Ver qué incluye»; no tapa la sección. Los controles bloqueados van dentro de `fieldset.pn-readonly disabled` (sin borde ni relleno), con `aria-describedby` al aviso. «Tu publicación» ya no tiene «Mejorar tu plan» (se retiraron `.pn-upgrade`, `.pn-nav-lock` y `.pn-spanel.is-locked`).

- `.pn-prods` / `.pn-prod`: tres tarjetas sobre superficie (`--pn-surface`). Orden interno: ícono en círculo blanco (`.pn-prod-ico`) + nombre (22 px) + frase corta; precio en 28 px; fila de datos con ícono (`.pn-prod-facts`: «Pago único», «Publicada 1 año»); puntos con ícono (`.pn-feats`, 15 px, una línea por punto; el primero, «Todo lo de …», va atenuado); «Ver más» plegable (`.pn-prod-more`, con el detalle y los avisos); y dos acciones apiladas: «Ver link» (secundaria, blanca) y «Publicar» (principal). Poco texto visible: el detalle es a pedido.
- Tres columnas desde 860 px; una columna en celular (hoja inferior, sin scroll horizontal). El diálogo se ensancha (`.is-products`, hasta 1080 px) solo al elegir; el resumen vuelve a 560 px. La elección actual lleva aro de 2 px y la etiqueta «Tu elección actual». Los íconos salen de `HIGHLIGHT_ICON` / `PLAN_ICON` en `ui.tsx` (los datos, en `plans.ts`).
- Mismo criterio que las tarjetas de plan de la landing: las tres con la misma jerarquía, sin opción «recomendada».

## 4e. Versión web del panel (≥ 1024 px): esquema de dashboard

Tomado del ejemplo de dashboard del 2026-10, con la tipografía y la paleta de Weda:
- **Lienzo y tarjeta:** el fondo de la administración es un gris claro (`--pn-canvas` `#eceeef`) y el contenido va en una tarjeta blanca (`.pn-main`, radio 20, borde de 1 px y una sombra muy suave que la separa del lienzo). El encabezado de cada página tiene un separador fino debajo.
- **Columna izquierda:** logo, pareja y plan, navegación con el ítem activo en blanco con borde, y abajo un indicador de avance real («N de M pasos listos» con un segmento por etapa, calculado con `stages()`; sin porcentajes) que lleva al Inicio.
- **Controles segmentados** (`.pn-tabs`, `.pn-switch`): pista gris tenue y opción elegida blanca con borde y sombra mínima. En celular siguen las píldoras de siempre.
- **Grupos:** bloques de configuración, mesas y guías sobre superficie gris (`--pn-surface`), con los campos blancos adentro. Los inputs llevan una sombra mínima y los botones secundarios son blancos con borde.
- **Editor de «Tu página»:** desde 1280 px, tres zonas (secciones con ícono y estado | campos | vista previa fija). Entre 1024 y 1279 px usa el patrón del celular (chips con ícono y «Vista previa» a pantalla completa) dentro de la tarjeta.

## 5. Páginas públicas

Los componentes de la página pública son **los mismos** para `/ejemplo` y `/sitio/$slug`: `src/components/site/{invitation,gifts-page,site-cover,site-shell,site-providers}.tsx`, alimentados por `useSite()` (`demoSiteData` o `siteFromState`). No se crea una segunda versión de la página. El formulario de confirmación es `src/components/rsvp-dialog.tsx`.

- **Títulos de un renglón (`useFitOneLine`, `site-shell.tsx`):** el hook mide el título con `nowrap` y lo achica si no entra. Por eso el contenedor no puede crecer con el texto: un bloque centrado con grilla (`display: grid; justify-items: center`) necesita `grid-template-columns: minmax(0, 1fr)` y el título `justify-self: stretch` (el texto ya va centrado). El hook aplica el tamaño con prioridad (`!important` en línea), porque varios títulos fijan el suyo con `!important`. Así se arreglaron la playlist y el cierre (2026-10-28). Cualquier bloque nuevo con uno de esos títulos sigue la misma regla.

## 6. Accesibilidad vigente

Enlace «Ir al contenido», `aria-current` en la navegación, `aria-live` en avisos de estado, foco visible (`outline` 2 px), etiquetas asociadas a cada campo, nombres accesibles en botones con ícono, contraste de texto blanco sobre la pizarra pública ≥ 4,5:1. `prefers-reduced-motion` está contemplado en `styles.css`, `ejemplo.css` e `invitacion.css`; en `panel.css` hay una sola regla.

## 7. Vacíos (no definidos en el código ni en la documentación)

- No existe una **escala de espaciado** formal; cada componente fija sus valores. En el panel hay tokens de radio, alto de control, rótulo/ayuda y estados (§4c-bis), pero el resto de los tamaños de texto se escribe a mano dentro de la escala de §4c.
- Los **puntos de corte** no están centralizados. En `panel.css` se usan, entre otros, 560, 720, 900 y 1100 px; en el resto de los archivos otros valores.
- **Color primario de Weda:** la landing usa `--primary` verde clarito (`#c0bfa4`; `#dfdecc` en fondos y en «Publicar») y el panel usa grises neutros (`#4a4a4a`). Los verdes de estado del panel (`#34502c`, `#3f7236` = completo / confirmado) son semánticos y se mantienen.
- No hay guía de **iconografía** más allá del uso de `lucide-react`, ni de **ilustración** ni de **animación** (solo transiciones puntuales).
- **`!important` en la página pública (`invitacion.css`):** quedan 44 (eran 129). Regla para lo nuevo: no sumar `!important` para pisar una capa anterior del mismo archivo. Se edita la regla existente o se sube la especificidad. Antes de quitar uno, verificar con estilos calculados en todas las vistas: varios se respaldan entre sí.
- **Inicio (diseño de la dueña, 2026-10-28):** única excepción a la paleta gris del panel. Los íconos de los pasos y de los accesos llevan un fondo de tinte muy suave: rosa `#f6e8e6` (regalos), salvia `#e5eee3` (sitio) y celeste `#e3ecf3` (publicar). Solo de fondo del ícono; botones y textos siguen en grises y en el oscuro del panel. Clases `hx-*` y `.hm-ico.is-sage` / `.is-sky` (`panel.css`).
- **Barra de contexto al editar (panel):** en cada sección de «Tu página» hay una barra arriba con:
  - la flecha para volver (nombre accesible «Volver a Tu página»);
  - el nombre y el lugar de la sección (`.ed-place`, «Eventos · 3 de 5») con «Subir» y «Bajar»;
  - «Listo», en verde Weda.

  En el celular la barra es fija y opaca. «Quitar de tu página» va al pie como enlace discreto, lejos de «Listo». Clases: `.ed-stick`, `.ed-bar`, `.ed-place`, `.ed-done` (`panel.css`).
- **Movimiento en la landing:** scroll suave con inercia (Lenis, `src/lib/smooth-scroll.ts`, `lerp 0.075`; solo con mouse/trackpad, el táctil queda nativo); al cargar, el fondo del hero entra con fundido y leve acercamiento y el texto sube escalonado; al scrollear, los bloques (`src/lib/reveal.ts`) suben 28 px y se funden (0,8 s, escalonado de 90 ms entre tarjetas). Con «reducir movimiento» no se anima nada y sin JavaScript todo queda visible.
- No hay modo oscuro.
- La cobertura de `prefers-reduced-motion` en el panel no está auditada.
- No hay biblioteca de componentes documentada (Storybook o similar); la fuente es el código.

- **Menú lateral recogible (web):** `.pn-side-toggle` con el ícono `SideMenuIcon` (`src/components/panel/side-menu-icon.tsx`: tres rayitas). `data-side='open|collapsed'` en `.pn-app`: 248 px abierto, 72 px recogido (solo íconos); toggle, perfil, secciones y ayuda ocupan exactamente el mismo lugar en los dos estados (perfil de 66 px + 40 px de margen, íconos a 26 px del borde); transición de 220 ms que se anula con `prefers-reduced-motion`.
- **Estado vacío centrado** (`.pn-empty.is-centered`, 2026-10-21): ícono circular, título, texto de hasta 46 caracteres de ancho y acciones centradas, sobre fondo suave que llena el ancho (Mis regalos, Aportes recibidos, Invitados). **Cuadrados de resumen** (`.gl-stats`; `.is-three` para tres, en celular el primero a lo ancho): están siempre, también en cero.

- **Auditoría de UI (2026-10-23):** en `.pn-page-head.is-compact` (≥ 561 px) el texto cede ancho y las acciones (`.pn-head-actions`, `.rg-head-actions`) se quedan en una sola fila. El 404 y la pantalla de error usan `seed-button` / `seed-link-button` y el token de título de página (no utilidades de Tailwind para el color del botón: `a { color: inherit }` las anula). El panel ya no usa tamaños de fuente a medio píxel: solo la escala 12 · 13 · 14 · 15 · 16 · 18 · 20 · 22 · 24 · 26 · 28 px. El scrim de `.pn-cover` es más marcado (20 % → .62) para que la etiqueta y la fecha se lean sobre fotos claras.

- **Alta y datos del casamiento (2026-10-23):** fecha y lugar son campos opcionales («· opcional») sin interruptores; el diálogo de publicar enlaza «Definir la fecha» a `/panel?editar=datos`. El pie de `/ejemplo*` suma el enlace de texto `.iv-footer-cta` («Empezar gratis»), solo en la demo.

## Editor de la invitación (2026-10-27)
- **«Save the date» en la estructura:** fila reordenable como las demás (sin «Quitar»); aparece solo con fecha. Detalle en `ux-flows.md` §15.
- **Lista de secciones** (`.ed-list`, `.ed-item`). Cada fila tiene:
  - el lugar;
  - el ícono de referencia en un cuadradito suave (`.ed-tile-ico`);
  - el nombre, qué trae en una línea y una etiqueta de estado con ícono y texto (`.ed-chip`: verde si está lista, ámbar si falta algo, gris si está oculta);
  - las acciones Subir, Bajar y Quitar, en gris.

  La portada dice «Siempre primera». «Sumá más secciones» usa tarjetas livianas (`.ed-tile`) con el ícono, qué trae y un «+» redondo. Las opciones sí/no son interruptores con su explicación (`.ed-option`, `.ed-switch`). Los pasos de «cómo funciona» van en `.ed-how`.
- **Vista previa escalada** (`SitePreview`, `.sp-stage` / `.sp-device`): iframe al ancho lógico del dispositivo con `transform: scale`; selección con borde de 3 px del verde de la invitación (`#959571`) y borde punteado al pasar; no se usan sombras ni colores nuevos. Selector Celular / Compu con `.pn-switch`.
- **Mover/quitar:** siempre reversibles (botones + «Deshacer»), con el foco devuelto al botón y anuncio por `aria-live`.
- Las reglas viejas `.pn-snav`, `.pn-live`, `.lc-*`, `.sp-*` y `.ed-view` ya no se usan (la ventana en vivo y la vista previa del editor se sacaron el 2026-11-25); quedan por limpiar en `panel.css`.

## Sin azul en botones (2026-10-27)
- La pizarra azulada `#5A646C` ya no se usa en ningún botón ni opción seleccionada. En `ejemplo.css`, `--ej-slate` pasó a ser el verde de la invitación (`#959571`) y se usa para fondos, bordes y foco (filtros activos, «Continuar» y «Enviar» del carrito, opción «Alias» elegida, comprobante cargado, barra del carrito, «Siguiente»); el texto y los íconos neutros usan `--ej-ink` (gris oscuro).
- Verificación: un escaneo en el navegador de los estilos calculados (fondo, texto, borde y contorno con matiz azul) en landing, cuenta, `/ejemplo`, sus diálogos (asistencia y regalos, con opciones elegidas, hover y foco) y todas las pantallas del panel + «Publicar»: no queda ningún botón, campo ni opción con matiz azul. Quedan, por ser contenido y no controles: los círculos «Pizarra» y «Bosque» del dress code de ejemplo, el título «Save the date» y los números de la cuenta regresiva de `/ejemplo`.
- Pendiente fuera de botones: el fondo de la portada sin foto (`.iv-cover.is-plain`) y la banda `.iv-band` siguen en pizarra; la escena de fondo de la demo en la landing (`.fd-stage`) tiene un degradé grisáceo-azulado.

### Verdes del panel (2026-10-28, pedido de la dueña)
- Botón **«Publicar»** de la barra superior: `#b9b793` (hover `#a9a780`), el mismo verde de «Cómo llegar» en la invitación, un tono más que el fondo de eventos `#dfdecc`. Texto en tinta (contraste ≈ 5,4:1).
- Recuadro de **pasos del Inicio** (`.hx-steps`): fondo verde clarito `#f0efe4` (`--hx-bg`), igual en los tres pasos; el aro del número activo usa la misma variable.
- Son excepciones pedidas a la paleta neutra del panel; no extender a otros botones o fondos sin pedido.

### Página «Lista de regalos» (`/lista-de-regalos`, 2026-11-03)
- **Cambio 2026-11-20 (pedido de la dueña):** la página es solo las tres hojas apiladas. El `h1` «Lista de regalos» va centrado arriba, dentro de la primera hoja (`GiftFeatures` con `heading`). Los fondos alternan: blanca, gris `#f6f7f8` y blanca. Se sacaron la portada con la animación (`GiftDemo`) y el cierre. Cada hoja mide exactamente una pantalla, con el contenido centrado, para que el scroll mueva la página desde el primer momento. La maqueta se achica en pantallas bajas y por debajo de 600 px de alto las hojas dejan de quedar fijas. El `h1` va de 32 a 48 px, un poco más chico que el `h1` global; los `h2` usan la escala global. Lo que sigue abajo es historia.
- **Cambio 2026-11-19 (pedido de la dueña):** las tres ventajas (sin comisión, cada bolsillo y quién te regaló qué) **salieron de la landing** y quedaron solo en esta página, con el mismo formato de hojas apiladas (`.duo-section`, botón «Crear mi lista de regalos» dentro de la última). Se sacaron las preguntas frecuentes y su `FAQPage`. La página queda: portada con el botón, las tres hojas y el cierre «Armá tu lista de regalos gratis y pagá recién al publicarla». Donde abajo dice «en la landing» sobre las hojas de Regalos, hoy aplica a esta página.
- Página informativa para SEO y GEO, armada con la estructura de la página de registro de The Knot: portada con la maqueta real (`GiftDemo`), tres ventajas al estilo The Knot (título grande, botón y maqueta: foto inclinada con una pieza de la interfaz encima) —sin comisión, regalos para cada bolsillo (filtros por monto reales) y quién te regaló qué—, preguntas frecuentes en `<details>` y el cierre verde.
- No figura en el menú de arriba: se llega desde «Lista de regalos» del pie (`src/components/site-footer.tsx`, compartido con la landing) y está en `SITEMAP_PATHS`.
- Un solo `h1`, párrafo inicial que define qué es una lista de regalos online y datos estructurados `FAQPage` y `WebPage` generados desde el mismo contenido visible.
- Todo lo que dice sale del producto real (PRODUCT.md): regalo por transferencia al alias con comprobante, Weda no cobra ni mueve dinero, tarjeta todavía no disponible, precio del plan leído de `plans.ts`.
- Se sacaron «Armá tu lista en tres pasos» y «Lo que dicen las parejas» (pedido de la dueña, 2026-11-03); con los pasos se fue también el `HowTo`.
- Estilos en `src/lista-regalos.css`, con el mismo ritmo de secciones (blanco / #f6f7f8, 60/40 px) que la landing.
- Las ventajas son tres (se sacó «Pedí en grande», 2026-11-03): sin comisión, regalos para cada bolsillo y quién te regaló qué. Viven en `src/components/gift-features.tsx` (maquetas en `gift-mocks.tsx`, estilos en `src/gift-mocks.css`) y se usan en `/lista-de-regalos` (con un botón cada una) y en la sección Regalos de la landing, en lugar de los cuatro pasos: una debajo de la otra, alternando el lado, y cada bloque aparece al bajar (`.gift-feature` en `src/lib/reveal.ts`).
- En la landing las tres ventajas se apilan como hojas (2026-11-03): cada una es un panel de ancho completo y alto de pantalla, fijo arriba (`position: sticky`), y el siguiente sube y lo tapa. Fondos gris #f6f7f8, blanco y gris. La sección usa `overflow: clip` (no `hidden`) para que el sticky funcione; en pantallas de menos de 700 px de alto no se fijan. En `/lista-de-regalos` siguen uno debajo del otro con la aparición suave.
- La sección Regalos de la landing no lleva título propio (se sacó «Regalos · Una lista de regalos hecha para ustedes», 2026-11-03): arranca en el panel «Sin comisión», los títulos de los bloques son los `h2` y el botón «Crear mi lista de regalos» va dentro del último panel (`endCta` de `GiftFeatures`). El contenido de cada panel arranca arriba, no centrado en la pantalla.
- Testimonios con foto (2026-11-19): el fondo es la foto de la pareja de la mano (`public/testimonios-fondo.webp`), en blanco y negro, con un velo blanco al 62 %. Desde 2026-11-20 es nítida y fija en la pantalla: la sección se mueve encima como una ventana (`.tq-bg` con `position: fixed` y `clip-path` en la sección) para que el texto oscuro se lea igual que sobre blanco. Desde 2026-11-20 el velo es oscuro (`rgb(20 20 18 / .45)`, lo más claro con contraste ≥ 4,5 para el texto blanco aun sobre lo más claro de la foto), el texto va en blanco, las flechas blancas con el ícono negro (`.tq.is-dark`, sin verde) y se sacó el circulito con la foto de la pareja.
- *(Reemplazado el 2026-12-05, #102: los dos planes se ven iguales, sin «Recomendado».)* Planes sin verde (2026-11-20): las dos tarjetas son blancas. Celebración (recomendado) se destaca con un borde oscuro de 1,5 px, sombra y, en compu, 10 px más arriba; «Recomendado» va en gris oscuro con letras blancas. En celular va primero Regalos y después Celebración. Se sacó la bajada «Tenés 14 días para crear todo gratis…». «Recomendado» va en la esquina de arriba a la derecha, montado sobre el borde; «Empezar» va delineado (sin relleno); los precios dicen «ARS $140.000».
- Testimonios (2026-11-03): vuelve el carrusel de una cita a la vez (comillas, barra de progreso, foto de la pareja con «01 / 04» y flechas a la derecha), ahora sobre blanco (`.tq.is-white`). Las tarjetas estilo The Knot (`.tk`) quedaron sin uso.
- Repaso responsive (2026-11-03, iPhone 320–440 px y iPad 744–1366 px, vertical y horizontal): el título de Planes ya no se corta en 320 px (se parte solo en celular); las hojas de Regalos miden como mucho 900 px de alto; en la maqueta «Sin comisión» el panel de pago va arriba, sobre la foto, para no tapar el monto; en «Regalos recibidos» los montos bajan de renglón en vez de cortarse. Sin scroll horizontal en ningún tamaño.
- Celular primero (2026-11-03): en pantallas de hasta 640 px las tres maquetas de Regalos usan la misma caja (alto `clamp(300px, 92vw, 400px)`), con su contenido adentro, y en columna única (hasta 900 px) el título, el texto y el botón van centrados. Los tres paneles quedan con la maqueta y el texto a la misma altura, así el pase de una hoja a otra es parejo.

### Tokens de la landing (2026-11-03, auditoría F-15)
- `styles.css` define en `:root` la escala de texto (`--fs-10` … `--fs-30`, más `--fs-logo` y `--fs-logo-sm` para el logo de la barra), los radios (`--r-xs` 4, `--r-sm` 8, `--r-md` 12, `--r-lg` 16, `--r-xl` 20, `--r-2xl` 24, `--r-pill`, `--r-round`, y `--r-menu`/`--r-menu-tile` para el menú) y las sombras (`--sh-float`, `--sh-float-ink`, `--sh-card`, `--sh-card-soft`, `--ring-soft`, `--ring-inset`, `--ring-inset-strong`). Usarlos en vez de números sueltos.
- Las maquetas de las demos (`calc(N * var(--px))`, `cqw`) quedan con su escala propia.
- Los CSS de cada pantalla se importan desde un componente que solo usa esa pantalla (`components/panel/ui.tsx`, `components/panel/create-layout.tsx`, `components/gift-list-page.tsx`), no desde el archivo de la ruta: así no se cargan en la landing.
- Hero: el texto y los botones no se animan con opacidad (siempre visibles); en celular se usa `hero-mobile.mp4` (vertical, recortado).

### Planes de la landing (2026-11-03)
- Dos planes, de `src/lib/weda/plans.ts`: **Regalos** (lista de regalos, ARS 95.000) y **Celebración** (sitio completo con invitación y gestión + lista de regalos, ARS 140.000), publicados 1 año, pago único. «Celebración Plus» se integró a Celebración (`normalizePlanId`).
- `src/components/landing-plans.tsx`: dos tarjetas lado a lado (`.pl-card`), con todo lo que incluye cada una a la vista (sin «Ver lo que incluye»). Regalos en blanco con botón oscuro; Celebración en el verde #959571 con texto blanco, botón blanco y el cartel «Más elegido». Celebración muestra «Todo lo de Regalos, y además:». Precio, «Pago único · Publicada 1 año» y «Empezar» al pie. En celular van una debajo de la otra y Celebración se ve primero (`order: -1`).
- Se quitaron las reglas viejas de `.plan-card`, `.plan-media`, `.plan-dialog` y afines (74 reglas).

### Pie de página (2026-11-20)
- Toma la estructura del pie de Seed, con lo que tiene Weda.
- **Fondo:** negro `#161615`.
- **Izquierda:** el logo y la frase «Tu casamiento empieza antes del gran día.», los dos chicos.
- **Derecha:** columnas con un título chico en mayúsculas.
  - **Producto:** Lista de regalos.
  - **Legal:** Términos y condiciones y Privacidad.
  - **Contacto:** hola@weda.app (`mailto`).
- **Abajo:** una línea fina y «© 2026 Weda».
- **Alineación:** todo a la izquierda, también en el celular. Ahí las columnas van de a dos.
- Se sacaron «Sitio del casamiento», «Confirmación de asistencia» y «Ver ejemplo» hasta que lleven a una página propia.
- No tiene newsletter: Weda no tiene uno.

### Panel · rediseño (2026-11-21)
Capa final de `src/panel.css` («Rediseño del panel»), mobile-first. La landing no cambia.
- **Acciones:**
  - Una sola acción principal por pantalla, oscura y llena (`--rd-ink`): la del encabezado de cada sección, la del paso actual del Inicio, «Listo» al editar una sección, la que confirma en un diálogo y `.pn-btn.is-primary` cuando algo falta hacer (configurar el cobro).
  - Las secundarias van con borde y sin relleno (`.is-ghost`, «Agregar» de las secciones).
  - «Publicar» arriba conserva su verde claro con texto oscuro: es el único botón de ese color.
- **Aviso de prueba:** se sacó el 2026-11-23 (pedido de la dueña). Solo queda el aviso de cuando terminó el período gratuito.
- **Encabezados:** el mismo título (28 a 34 px) y el mismo aire. En el celular, las dos acciones van lado a lado, con la principal primero.
- **Inicio:**
  - encabezado: el nombre de la pareja arriba, chico, y «Hola de nuevo» grande (34 a 48 px), sin bajada (2026-11-23);
  - «Tu casamiento en tres pasos» (repensado desde cero): lista vertical con los tres pasos a la vista y un anillo de avance «x/3»;
  - el paso actual va en una tarjeta blanca, con una línea de qué falta y un solo botón; los hechos llevan tilde, «Listo» y «Editar»; los que vienen quedan apagados;
  - «Publicar» usa el verde de la marca cuando le toca, y publicada muestra «Ver mi página»;
  - sin la foto en arco (repetía la del perfil y se metía en los pasos) y sin los accesos que repetían los pasos 2 y 3;
  - «Organización» (invitados y mesas) como lista liviana.
- **Menos cajas:** los números de invitados van en una sola superficie.
- **Movimiento:**
  - cada sección entra subiendo apenas (0,28 s);
  - los botones responden al tocar (escala 0,98);
  - el anillo de avance se anima;
  - la vista en vivo muestra un brillo suave mientras carga.
  
  Todo se apaga con «reducir movimiento».

### Panel · vidrio (2026-11-21)
Capa «Vidrio» al final de `src/panel.css`, sobre el rediseño. Referencia: un dashboard con paneles translúcidos que mandó la dueña.
- **Fondo:** casi blanco con un gris muy suave (`--gl-bg`, #f7f7f5 a #f4f4f1), con dos manchas de color apenas perceptibles. Así hay poca diferencia con los paneles (cambio del 2026-11-23: antes era un degradé cálido más oscuro). También se ve mientras carga (`.pn-root-wait`).
- **Compu:**
  - el menú y el contenido son paneles flotantes translúcidos (`--gl-panel`, `--gl-panel-strong`), con desenfoque (`--gl-blur`), borde claro y esquinas de 26 a 28 px;
  - el logo ocupa la misma fila de 72 px que «Vista previa» y «Publicar», que van adentro del panel del contenido, arriba a la derecha (2026-11-23).
- **Celular:** las barras de arriba y de abajo son de vidrio.
- **«Publicar»:** verde Weda fuerte (`--weda-green` #747453, texto blanco; contraste ≥ 4,5:1), con una sombra verde suave.
- **Inicio:**
  - el paso actual va en un degradé verde Weda con texto blanco y el botón en blanco;
  - toda la tarjeta lleva a su sección (el botón se estira por debajo);
  - el verde pasa suave al paso siguiente cuando completás uno;
  - los pasos hechos llevan la línea y el tilde en verde.

### Tarjeta de regalo única (2026-11-23)
`src/gift-card.css`. Es la misma tarjeta en «Mis regalos», en el catálogo, en la invitación y en el ejemplo.
- **Anatomía:** foto cuadrada (bordes de 13 px) con el monto en un globito abajo a la izquierda (letra normal, 15 px, como el nombre), el nombre sin negrita en dos renglones como máximo (15 px, 16 en compu) y, si corresponde, una acción («Agregar», «Regalar»).
- **«Mis regalos»:** editar y quitar van como botoncitos redondos sobre la foto, sin categoría ni fila extra.
- **Gift cards** (2026-11-23, en reemplazo del aporte libre en el panel):
  - un pack «Gift cards» en el catálogo, con seis montos fijos ($ 50.000, $ 100.000, $ 150.000, $ 250.000, $ 300.000 y $ 500.000) y su categoría propia (cambio del 2026-11-23: sale la de $ 25.000);
  - cada una tiene su imagen (`public/gift-card-<monto>.svg`): la tarjeta en el mismo verde Weda, con «weda», «GIFT CARD» y el monto grande; la tarjeta va arriba para que el globito del monto no la tape. El pack tiene su portada (`public/gift-card-pack.svg`);
  - las imágenes de $ 25.000 y $ 200.000 se conservan para las listas que ya las tenían;
  - se agregan y se quitan como cualquier regalo.
- **Aporte libre:** ya no se ofrece. Si una pareja ya lo tenía activado, su tarjeta sigue en «Mis regalos» para editar el mínimo o quitarlo, y en la invitación conserva el campo para escribir el monto.
- **Catálogo y packs:** el monto siempre visible en cada regalo; los packs muestran cuántos regalos incluyen, sin total (2026-11-23).
- **Regalos del catálogo:** la foto y el monto no se cambian; el nombre y la categoría sí. Para otra foto u otro monto se crea un regalo propio.
- **Encabezado de cada pestaña** (Mis regalos, Catálogo, Aportes, Cobro): el mismo lugar, letra y tamaño (20 px; 19 en el celular) con una línea debajo.
- **Aportes recibidos:** sin el total en dólares hasta que la pareja pueda elegir la moneda de la lista (pendiente, lleva spec).
- **Alias:** si falta y la lista ya tiene 3 regalos o más, aparece un banner en «Mis regalos»: ícono, «Ya elegiste N regalos», una línea y «Cargar alias». En el catálogo no aparece.
- **Pestañas en el celular:** cuatro parejas en una fila (Mis regalos · Catálogo · Aportes · Cobro).

### Montos y moneda (GIFT-10 v2, 2026-11-23)
- Un solo formato para los montos de la lista (`formatMoney` en `src/lib/weda/money.ts`): «$ 250.000» en pesos (igual que antes) y «US$ 250» en dólares, siempre enteros, redondos y con espacio que no se corta.
- **Círculos de moneda** (referencia de la dueña): «AR$» (verde Weda) y «US$» (gris oscuro); con «Las dos», superpuestos. Se usan en el diálogo para elegir, en el chip «Cambiar» de «Mis regalos» y el catálogo, y en las pestañas de «Datos de cobro».
- **Elegir la moneda:** se pregunta al agregar el primer regalo («¿En qué moneda armás tu lista?», tres opciones: Pesos, Dólares, Las dos). Después, el chip con la moneda y «Cambiar» abre el mismo diálogo, con «Moneda actual».
- **Precio en el globito:** con una moneda, como siempre; con «Las dos», pesos arriba y dólares abajo, más chico.
- **Regalo propio con «Las dos»:** dos campos con su símbolo; al escribir uno se completa el otro, redondeado, hasta que se escriba el otro a mano.
- **Datos de cobro:** una pestaña por moneda («Cuenta en pesos», «Cuenta en dólares»), con tilde si está cargada y punto si la lista la necesita.
- **Invitación con «Las dos»** (2026-11-24): al entrar, «ELEGÍ LA MONEDA» (como la referencia de la dueña: título en mayúsculas con la X a la derecha, una línea, las dos monedas en fila con círculo y sigla —la elegida, oscura— y «Moneda actual») (cerrar sin elegir deja pesos; se recuerda en la pestaña). Después queda como un filtro más: dos botones chicos «AR$ · US$» junto al buscador (celular) o al monto (compu); el elegido, oscuro.
- **Barra de la lista de regalos** (2026-11-24): una sola, igual en celular y compu. Buscador y tres desplegables: «Categorías», «Cualquier monto» y, con «Las dos», «Pesos / Dólares». En celular, buscador y moneda arriba; categoría y monto abajo, mitad y mitad. La cantidad de regalos ya no se muestra. El ejemplo (Vera y Santiago) está en pesos y dólares.
- **Resumen del regalo** (2026-11-24, referencia de la dueña): «REGALO PARA VERA & SANTIAGO» en mayúsculas con la X en un círculo; columnas Cantidad (siempre 1), Precio y Subtotal; foto redonda; total sobre arena muy clara; «Agregar otro regalo» con borde fino y «Continuar» en arena. Gama clara: nada de negro ni de verde. En celular, cada regalo en una fila (foto, nombre, «1 × precio», subtotal y X) y los botones uno arriba del otro.
- **Camino del regalo** (2026-11-24, referencia de la dueña): después de «Continuar», cuatro pasos numerados unidos por una línea (Cómo regalás · Tus datos · Dedicatoria · Transferí); el actual con borde gris oscuro y los hechos en arena con tilde. Paso 1: dos tarjetas grandes con ícono («Regalo solo», «Regalo grupal») que pasan solas al siguiente. Paso 2: con grupal, «¿De parte de quiénes?» y los datos de quien transfiere. Paso 3: la dedicatoria. Paso 4: el monto, la cuenta para copiar y el comprobante, con «Confirmar regalo». Misma gama clara: nada de verde ni de negro.
- **Filtro por monto de la invitación:** en pesos, cortes en 200.000 y 500.000; en dólares, en 150 y 350.

## Panel claro y un solo verde (2026-11-28 al 2026-12-09)

Origen: los pedidos de la dueña de esas fechas (PR #75 a #106). Los tokens se verificaron en el código el 2026-12-15; la apariencia no se volvió a recorrer en el navegador. Donde contradice secciones anteriores, manda esta.

- **Verde de acción único:** `--weda-primary` `#747453`, hover `#646446` (`typography.css`). Tiene contraste 4,8:1 con texto blanco. Lo usan «Publicar» (`.pn-publish-btn`), «Actualizar mi sitio», el punto de estado, la moneda elegida y las gift cards seleccionadas (#103).
- **Panel claro:** base blanca. Las superficies son `--pn-soft` `#f5f5f2` y `--pn-surface` `#f8f8f6`, las líneas finas `--pn-hair`, y los botones comunes son suaves (`--pn-btn` `#f0f0ec`, hover `#e6e6e1`), sin negro (`panel.css`, «Rediseño del panel: luz, aire y líneas finas»).
- **Compu (≥ 1024 px):** barra lateral angosta y blanca, con la marca arriba y Ayuda, Cerrar sesión y la foto abajo (#96).
- **Inicio:** una pantalla sin scroll, con un banner de foto (hojas en horizontal, la izquierda oscurecida y el saludo en claro) y los tres pasos (#95, #99).
- **Tipografía:** Geist carga de verdad desde #103. Antes el `@font-face` usaba `var()` en `font-family` y el navegador lo descartaba. Precios y montos van con la letra del panel, sin la mono del cero cruzado (#89).
- **Landing:** íconos propios de Weda en lugar de Lucide; los dos planes se ven iguales, sin destacado (#102). La portada tiene tres fotos que rotan cada 9 s (#59 a #62).

