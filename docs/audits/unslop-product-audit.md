# Weda · Auditoría integral UX/UI, Unslop y Performance

- **Fecha:** 2026-12-04
- **Modo:** diagnóstico. No se modificó código, estilos, datos, configuración ni dependencias. Este archivo es la única escritura.
- **Base revisada:** repo `WEDAV2-supabase`.
  - Rama `landing-planes-simple`, con cambios sin commitear: planes sin destacado e íconos propios en la landing.
  - Servidor de desarrollo en `127.0.0.1:8084`, con Supabase.
  - Build de producción local en `.output`, revisada como archivos, sin servirla.
- **Método:**
  - Recorridos con Playwright, en compu (1440×900) y celular (390×844, táctil).
  - CDP para fuentes y métricas (LCP, CLS, duración de eventos), con y sin CPU ×4.
  - Lectura de código, CSS y build.
  - Metodología *unslop* (Damir Sokolovsky, CC BY 4.0) en sus 9 áreas.
- **Cuenta usada:** la de prueba «Sofía & Julián»: 200 invitados, 5 regalos, publicada en `/sitio/sofia-y-julian-6`, sin datos de cobro.
  - Solo se abrieron pantallas y diálogos.
  - Ninguna petición de escritura (POST/PUT/DELETE) salió del navegador; se registró en cada recorrido.

> Las métricas de tiempo salen del **servidor de desarrollo** (Vite sin minificar, HMR, Supabase remoto), así que sirven para comparar pantallas entre sí, no como cifras de producción. Cada número dice de dónde sale.

---

## A. Resumen ejecutivo

Weda tiene una base de producto sólida:
- un recorrido claro en tres pasos (regalos → sitio → publicar);
- una sola fuente de datos para el panel, la vista previa y el sitio público;
- demos reales del producto en la landing;
- una paleta oliva cálida y propia.

Los problemas más serios no son de estética sino de **tres fallas silenciosas** que bajan la calidad percibida y la confianza:

1. **Geist nunca se carga.** Las reglas `@font-face` de `src/typography.css` usan `font-family: var(--font-ui)`, que no es válido dentro de `@font-face`, y el navegador las descarta.
   - Todo el producto se ve en la fuente del sistema: San Francisco en Mac, Roboto en Android, Segoe en Windows.
   - Por eso la marca «se ve como cualquier sitio» y cambia según el dispositivo.
   - Comprobado con CDP: los `h1`/`h3` de `/` y `/crear/cuenta` se dibujan en `.SF NS`, y `document.fonts` no tiene ninguna cara Geist.
2. **El verde de la marca, usado como fondo de texto blanco, no alcanza el contraste mínimo.** Blanco sobre `#959571` da 3,08:1, y AA pide 4,5:1 para texto normal.
   - Afecta el botón principal del hero («Crear mi evento»), la barra de anuncio, «Registrarme» y el pie del sitio público.
3. **La pareja no ve con claridad qué ven sus invitados.**
   - El panel muestra 5 regalos, pero el sitio público dice «Esta lista todavía se está armando».
   - La única pista en el panel es un punto chico en «Publicado». El aviso completo («Publicado, con cambios para actualizar») está escondido dentro del diálogo.
   - Además, la cuenta de prueba está publicada sin datos para recibir aportes y sin fecha.

Le siguen:
- la **fricción del invitado al regalar**: modal de moneda obligatorio, después carrito, después 4 pasos antes de ver el alias;
- **pedir cuenta antes de mostrar valor** en `/crear`;
- **tres colores de botón principal** distintos (landing, onboarding, panel);
- una capa de **CSS con muchas pisadas** (`panel-system.css` tiene 346 `!important`);
- un **store que re-renderiza todo** en cada cambio, lo que en celular lleva las interacciones a 1–2 s con CPU ×4.

### Los 10 cambios con más impacto

| # | Cambio | Por qué |
|---|---|---|
| 1 | Arreglar la carga de Geist (`@font-face` con nombre literal) | Recupera la tipografía de marca en todo el producto; es un cambio de una línea por cara |
| 2 | Llevar el texto blanco a un verde más oscuro (Artichoke/Dragon), o el texto a oscuro sobre Grassland | Cumple AA en los CTA principales |
| 3 | Aviso visible en el panel cuando lo publicado difiere del borrador («Tus invitados todavía ven la versión anterior · Actualizar») | Evita que la pareja comparta un sitio que no muestra lo que cree |
| 4 | Bloquear o avisar antes de publicar sin datos de cobro ni fecha | El invitado llega a regalar y no hay a dónde transferir |
| 5 | Sacar el modal de moneda de entrada y acortar el regalo del invitado (alias visible antes) | Es el embudo de dinero del producto |
| 6 | Unificar el botón principal (un verde de marca, un gris secundario) en landing, onboarding y panel | Hoy son tres colores distintos para la misma acción |
| 7 | Dejar ver el producto antes de crear la cuenta (o pedirla al final del onboarding) | Baja la fricción de la primera visita |
| 8 | Imágenes responsivas (`srcset`/`sizes`) en la landing y el catálogo | El hero pesa ~358 KB a 1330 px aun en un celular de 390 px |
| 9 | Sacar las etiquetas en mayúscula espaciada con barra («/TESTIMONIOS», «PRODUCTO») y los encabezados en mayúscula de Cobro y del regalo | Es la marca más reconocible de plantilla genérica y contradice `docs/design-system.md` |
| 10 | Upsert de invitados en lote en `saveWedding` | Hoy son 2 consultas por invitado contra Postgres remoto |

---

## B. Inventario de pantallas

| Pantalla | Ruta | Contexto CSS | Revisada | Notas |
|---|---|---|---|---|
| Landing | `/` | `styles.css` | Compu y celular | Con los cambios sin commitear de planes e íconos |
| Ejemplo (sitio demo) | `/ejemplo`, `/ejemplo/regalos` | `ejemplo.css`, `site-providers` | Compu y celular | Recorrido de regalo hasta el paso 4, sin enviar |
| Crear cuenta | `/crear/cuenta` | `styles.css` + onboarding | Compu y celular | No se envió el formulario |
| Onboarding 3 pasos | `/crear`, `/crear/fecha`, `/crear/foto` | onboarding | Compu y celular | Con la sesión de prueba |
| Ingresar | `/ingresar` | onboarding | Compu y celular | No se envió |
| Panel · Inicio | `/panel` | `panel.css`, `panel-system.css` | Compu y celular | |
| Panel · Regalos | `/panel/regalos` (pestañas Lista, Catálogo, Cobro) | ídem | Compu y celular | |
| Panel · Aportes | `/panel/aportes` | ídem | Compu y celular | Tablero vacío |
| Panel · Tu sitio | `/panel/sitio` y sus secciones | ídem | Compu y celular | |
| Panel · Invitados y mesas | `/panel/invitados`, pestaña Mesas | ídem | Compu y celular | 200 invitados |
| Panel · Perfil | `/panel/perfil` | ídem | Compu y celular | |
| Panel · Pago | `/panel/pago` | ídem | Compu y celular | Estado vacío |
| Diálogo de publicación | botón «Publicado» | ídem | Compu y celular | Solo abierto |
| Vista previa | overlay «Así lo ven tus invitados» | ídem + sitio | Compu y celular | |
| Sitio público | `/sitio/sofia-y-julian-6` y `/regalos` | `invitacion.css`, `site-providers` | Compu y celular | |
| RSVP público | sección del sitio | ídem | Solo visual | No se envió |
| Admin | `/admin` | — | **No** | Devuelve un 404 suave sin `WEDA_ADMIN_EMAIL` |
| Legales | `/terminos`, `/privacidad` | `styles.css` | Lectura rápida | |

---

## C. Auditoría visual Unslop (9 áreas)

Severidad: **Crítica** (rompe marca, accesibilidad o confianza), **Alta**, **Media**, **Baja**.

### C1. Tipografía

| ID | Sev. | Pantalla | Problema | Evidencia | Por qué importa | Recomendación |
|---|---|---|---|---|---|---|
| T-01 | Crítica | Todas | Geist no se registra; todo cae a la fuente del sistema | `src/typography.css`: `@font-face { font-family: var(--font-ui) … }`. CDP `getPlatformFontsForNode` → `.SF NS` en h1/h3; `document.fonts` sin Geist. Introducido en ba7ddf2 | La tipografía principal de marca no existe en pantalla, y el producto se ve distinto en cada sistema operativo | Usar el nombre literal (`font-family: 'Geist Variable'`) en cada `@font-face`; confirmar con `document.fonts.check('16px "Geist Variable"')` |
| T-02 | Media | Landing, footer | Etiquetas mono en mayúscula espaciada con barra («/TESTIMONIOS», «PRODUCTO / LEGAL / CONTACTO») | Capturas `scroll_*` | Es un recurso de plantilla, y `docs/design-system.md` pide no usar mayúscula decorativa | Títulos de sección en Geist con caja normal |
| T-03 | Media | Regalos › Cobro, regalo del invitado | Encabezados de formulario en mayúscula espaciada («CONFIGURACIÓN DE MONEDA», «PESOS (ARS)», pasos del regalo) | `priv_regalos_cobro_*`, `g1–g3.png` | Se leen peor y suenan a sistema, no a casamiento | Etiquetas en caja normal, peso 500 |
| T-04 | Baja | Cobro | Placeholder del alias en mono («tomas.martina») | captura Cobro | Mezcla una tercera familia en un campo común | Geist normal; dejar la mono solo para datos copiables si hace falta |
| T-05 | Baja | Inicio | El saludo «Hola, Sofía & Julián» es el titular más grande; la tarea real queda debajo | `priv_inicio_*` | La jerarquía premia el saludo, no la próxima acción | Bajar el saludo a texto y subir «Tu casamiento en tres pasos» |

### C2. Color y contraste

| ID | Sev. | Pantalla | Problema | Evidencia | Por qué importa | Recomendación |
|---|---|---|---|---|---|---|
| C-01 | Crítica | Landing, crear cuenta, sitio público | Texto blanco sobre `#959571`: 3,08:1 | Medido: CTA hero 14 px, barra de anuncio 13 px, «Registrarme» 16 px/500, pie del sitio público 15 px | No cumple WCAG AA (4,5:1); afecta los CTA de conversión | Fondo Artichoke/Dragon con texto blanco, o texto Dragon sobre Grassland; definir un único token `--btn-primary` que pase AA |
| C-02 | Alta | Landing / onboarding / panel | Tres colores distintos para el botón principal: oliva claro (landing), gris oscuro `#4a4a4a` (onboarding), `#747453` (panel) | Capturas `ob_*`, `pub_*`, `priv_*` | La acción principal cambia de cara justo en el paso de alta | Un solo primario de marca en todo el recorrido |
| C-03 | Media | Testimonios (landing) | Fondo fotográfico en escala de grises con recorte (`clip-path`) que funciona como ventana fija | `scroll_*` | Efecto llamativo que rompe la calma de la paleta y pesa al hacer scroll | Fondo liso White Tea, foto chica opcional |
| C-04 | Baja | Panel | Uso del verde «meta» para Publicar además del primario | `get-started.tsx` `is-goal` | Con C-02 resuelto conviene revisar que no haya dos verdes compitiendo | Un primario y un acento, no más |

### C3. Layout y composición

| ID | Sev. | Pantalla | Problema | Evidencia | Por qué importa | Recomendación |
|---|---|---|---|---|---|---|
| L-01 | Media | Landing (hero) | Hero centrado y apilado (titular, bajada, CTA) sobre fotos de casamiento de stock | `pub_landing_*` | Es la composición por defecto de los generadores, y las fotos no son del producto | Hero asimétrico con el producto (panel o sitio) como protagonista |
| L-02 | Media | Tu sitio (compu) | Contenido limitado a ~880 px; quedan ~400 px vacíos a 1440 | `priv_sitio_pc` | Parece una pantalla de celular estirada | Dos columnas: lista de secciones + vista previa en vivo |
| L-03 | Media | Regalos | Dos niveles de navegación (pestañas + segmentado Packs/Individuales) y una barra de 4 controles | `priv_regalos_*` | Mucha decisión antes de agregar el primer regalo | Un solo nivel; mover moneda a Cobro y «ideas» a un enlace |
| L-04 | Baja | Mesas (celular) | Posible área en blanco al final de la página | `priv_invitados_mesas_cel` | Sensación de pantalla rota | Revisar `min-height` del contenedor |
| L-05 | Baja | Inicio (celular) | La URL del sitio aparece cortada («Tu sitio está en línea: /…») | `priv_inicio_cel` | El dato más útil del paso es ilegible | Mostrar dominio + slug en dos líneas o un botón «Copiar link» |

### C4. Componentes

| ID | Sev. | Pantalla | Problema | Evidencia | Por qué importa | Recomendación |
|---|---|---|---|---|---|---|
| K-01 | Alta | Regalos (todas las pestañas) | El aviso «Cargá tu cuenta» se repite en cada pestaña | `priv_regalos_*` | Pierde fuerza por repetición y empuja el contenido | Mostrarlo una vez (Inicio o Cobro) y como bloqueo al publicar |
| K-02 | Media | Invitados | Íconos de editar y borrar en cada fila de 200 | `priv_invitados_*` | Ruido visual y riesgo de borrar por error | Fila clickeable para editar; borrar dentro del detalle |
| K-03 | Media | Invitados | El mismo chip mezcla grupo y mesa | ídem | Dos datos distintos con la misma forma | Columna o etiqueta separada para mesa |
| K-04 | Media | Catálogo de regalos | Una «X» de quitar en cada tarjeta | `priv_regalos_lista_*` | Acción destructiva siempre visible | Mostrarla al pasar o en un menú |
| K-05 | Baja | Perfil | Círculos grises de relleno para la foto | `priv_perfil_*` | Se ven como un estado roto | Estado vacío con instrucción («Subí una foto») |
| K-06 | Baja | Pago | Migas «Plan» pero título «Tu pago»; estado vacío sin salida | `priv_pago_*` | Desorienta y no lleva a ningún lado | Mismo nombre en migas y título; CTA a planes |

### C5. Iconografía

| ID | Sev. | Pantalla | Problema | Evidencia | Por qué importa | Recomendación |
|---|---|---|---|---|---|---|
| I-01 | Media | Panel completo | El panel sigue con Lucide (p. ej. `get-started.tsx` importa `ArrowRight, Check, Eye…`) mientras la landing pasa a `weda-icons.tsx` | código | Dos familias de íconos dentro del mismo producto | Llevar el set propio al panel cuando se publique la landing |
| I-02 | Media | Regalos | Ícono de brillos para «Ver por categorías e ideas» | captura | Los brillos son el ícono por defecto de «IA» y no dicen nada | Texto o ícono de categoría |
| I-03 | Baja | Invitados (celular) | Íconos de descargar/subir sin texto en el encabezado | `priv_invitados_cel` | En celular no hay tooltip; no se entiende qué hacen | Texto «Importar» / «Exportar» o menú |

### C6. Imágenes

| ID | Sev. | Pantalla | Problema | Evidencia | Por qué importa | Recomendación |
|---|---|---|---|---|---|---|
| F-01 | Alta | Catálogo | Estilos mezclados: una baldosa de ícono de línea, fotos color, una foto B/N y una imagen con «GIFT CARDS» en inglés dentro del archivo | `priv_regalos_*` | El catálogo es la vitrina del producto y se ve armado de partes sueltas | Un estilo único (fotos con el mismo fondo y tono) y sin texto incrustado |
| F-02 | Media | Landing | Fotos de casamiento de stock en el hero y el giro | `pub_landing_*` | Derechos de terceros y poca diferenciación | Fotos propias o capturas del producto |
| F-03 | Baja | Repo | `public/hero.mp4` (1,7 MB) y `hero-mobile.mp4` sin uso | búsqueda en `src/` | Peso en el repo y en el deploy | Borrarlos cuando se haga limpieza |

### C7. Movimiento

| ID | Sev. | Pantalla | Problema | Evidencia | Por qué importa | Recomendación |
|---|---|---|---|---|---|---|
| M-01 | Media | Landing | Lenis secuestra el scroll en compu (inercia) | `src/lib/smooth-scroll.ts` | Se siente ajeno al sistema, molesta con trackpad y suma 19 KB | Scroll nativo |
| M-02 | Media | Landing | Contenido oculto hasta que entra en pantalla (reveal on scroll) | Capturas de página completa salen en blanco sin scroll | Si el JS tarda o falla, hay secciones invisibles; también afecta a buscadores y lectores | Mostrar por defecto y animar solo como mejora, respetando `prefers-reduced-motion` |
| M-03 | Baja | Landing (testimonios) | Efecto ventana/parallax | ver C-03 | Movimiento decorativo | Quitar |

### C8. Textos (copy)

| ID | Sev. | Pantalla | Problema | Evidencia | Por qué importa | Recomendación |
|---|---|---|---|---|---|---|
| X-01 | Media | Inicio | El anillo dice 1/3 y «Completalos para compartir» aunque el sitio ya está publicado | `get-started.tsx` + captura | Mensaje contradictorio: está compartido pero dice que falta | Si está publicado, el encabezado habla de lo que falta para que funcione bien (cobro, fecha) |
| X-02 | Baja | Sitio público, Tu sitio | Anglicismos: «RSVP», «Save the date», «Playlist de Spotify» | capturas | El público es rioplatense; «RSVP» es jerga | «Confirmá tu asistencia», «Reservá la fecha», «Música» |
| X-03 | Baja | Crear cuenta | «¡Bienvenidos!» con exclamación y placeholders que hacen de etiqueta | `ob_cuenta_*` | Tono genérico; los placeholders desaparecen al escribir (accesibilidad) | Etiquetas visibles; saludo sobrio |
| X-04 | Baja | Footer landing | La columna «Producto» solo tiene «Lista de regalos» | captura | Columna casi vacía | Juntar columnas o sumar enlaces reales (Ejemplo, Planes) |

### C9. Detalles e interacción

| ID | Sev. | Pantalla | Problema | Evidencia | Por qué importa | Recomendación |
|---|---|---|---|---|---|---|
| D-01 | Alta | Regalos › Cobro (celular) | El botón Guardar queda debajo de la barra inferior | `priv_regalos_cobro_cel` | No se puede guardar sin scroll fino; es el dato de dinero | `padding-bottom` igual a la barra + safe area |
| D-02 | Media | Invitados | 200 invitados sin orden alfabético ni agrupación | captura | Encontrar a alguien depende de la búsqueda | Ordenar por nombre o por grupo por defecto |
| D-03 | Baja | Invitados (celular) | Nombres truncados en la tabla | captura | Se pierde el dato principal | Dos líneas o tarjeta compacta |

---

## D. Performance

> **Corrección 2026-12-05 (medido con la build de producción local, `.output`):**
> - **Velocidad del panel.** Tipear, buscar, ir a Regalos y abrir la vista previa responden en 30–80 ms en compu y en 100–220 ms con CPU ×4. Los 0,6–2 s de abajo eran del servidor de desarrollo.
>   - Solo abrir «Agregar invitado» queda en ~340 ms. De eso, ~90 ms es trabajo de la página; el resto es pintar el cuadro en Chrome sin GPU.
> - **Imágenes.** Medidas con la densidad real de pantalla (3× en celular, 2× en compu), casi ninguna está sobredimensionada. La portada de 1330 px es la adecuada para un celular 3×.
>   - El desperdicio real eran las fotos 2 y 3 de la portada (~550 KB): bajaban junto con la primera. Se corrigió en la rama `auditoria-arreglos`.

### D1. Medido (servidor de desarrollo, Chrome local)

| Pantalla | Compu | Celular / CPU ×4 | Comentario |
|---|---|---|---|
| Landing | FCP 1144 ms, LCP 1584 ms, CLS 0 | LCP 316 ms (celular sin throttling) | Bien; el LCP de compu es el hero |
| `/crear/*` | CLS 0,105–0,114 | — | Pasa el umbral «bueno» (0,1); probable salto al cargar la fuente o el layout |
| Panel (carga) | networkidle 3,5–5,5 s | — | 4 peticiones: `/api/me`, `/api/payments`, `/api/wedding`, `/api/contributions` |
| Panel · Aportes | LCP 3,9–4,3 s | — | El contenido llega tarde (espera datos) |
| Ir a Regalos | evento 584 ms | hasta ~2,1 s | INP «malo» (>500 ms) |
| Limpiar búsqueda (Invitados) | 648 ms | 1–2 s | Re-render de 200 filas |
| Abrir «Agregar invitado» | 336 ms | ~1 s | |
| Pestaña Mesas | 264 ms | ~1 s | |
| Abrir vista previa | 1957 ms hasta verse | 4,3 s | Monta el sitio completo dentro del panel |

### D2. Revisado en código y build (`.output`)

| Hallazgo | Dato | Impacto | Causa | Recomendación | Archivos |
|---|---|---|---|---|---|
| JS principal en todas las rutas | 367 KB crudo / 115 KB gz | Alto en celular | Mucho código compartido en el chunk `index` | Revisar qué entra al chunk común (store, lógica de panel) y separar por ruta | `src/routes/__root.tsx`, `src/lib/weda/*` |
| CSS del panel | 211 KB / 38 KB gz, más `site-providers` 97 KB | Medio | Capas de overrides; `panel-system.css` con 346 `!important` | Consolidar tokens y quitar pisadas | `src/panel.css`, `src/panel-system.css` |
| CSS de landing | 98 KB / 20 KB gz; `styles.css` de 1713 líneas con reglas repetidas | Medio | Iteraciones sin limpieza | Unificar reglas duplicadas | `src/styles.css` |
| Store de estado completo | `useAppState()` usado en 22 lugares | Alto en interacción | `useSyncExternalStore` con el estado entero: cualquier cambio re-renderiza a todos | Pasar a `useAppSelector` con selectores finos (ya existe) | `src/lib/weda/store.ts` |
| Persistencia local | Todo el estado a `localStorage` (`weda-app`) con debounce | Medio (y privacidad) | Serializa invitados con teléfonos en cada cambio | Persistir solo borradores mínimos; no guardar datos personales de invitados | `src/lib/weda/store.ts` |
| Guardado N+1 de invitados | `SELECT` + `UPDATE/INSERT` por invitado; `DELETE` uno por uno | Alto con 200 invitados | Bucle secuencial en `saveWedding` | Upsert en lote (`INSERT … ON CONFLICT`) y `DELETE … WHERE id = ANY(...)` | `src/server/service.ts` (~262–292) |
| Sincronización | `PUT /api/wedding` manda el borrador entero + diffs | Medio | Diseño simple de sync | Mantener, pero con el lote de arriba | `src/lib/weda/remote.ts` |
| Imágenes sin `srcset` | 27 de 27 en la landing | Alto en celular | `<img>` con una sola fuente | `srcset`/`sizes` con 2–3 anchos | `src/routes/index.tsx` y componentes de landing |
| Hero sobredimensionado | ~358 KB a 1330 px servido a 390 px | Alto en celular | ídem | Variante de ~640 px | `public/` |
| Catálogo sobredimensionado | `lista-de-regalos-olla.jpg` 710 px natural vs 157 px mostrados | Medio | ídem | Miniaturas de ~320 px | `public/` |
| Lenis | 19 KB | Bajo | Scroll suave | Quitar (ver M-01) | `src/lib/smooth-scroll.ts` |

### D3. Sospechas (no confirmadas)

- El CLS de `/crear/*` puede venir del cambio de fuente o de un bloque que aparece tras hidratar. Hay que confirmarlo con la fuente ya arreglada.
- La lentitud de Aportes puede deberse a que espera `/api/contributions` antes de pintar, sin esqueleto. No se midió la latencia del servidor por separado.
- En producción (minificado, Vercel) los tiempos de interacción deberían bajar. El patrón de re-render global no cambia con el minificado.

---

## E. Conversión y UX

### E1. Landing

- **Bien:**
  - Las demos muestran el producto real.
  - Los planes son claros, con precio y qué incluye.
  - El CTA está visible arriba.
- **Falta:**
  - Una sección de **cómo funciona** (3 pasos: armás la lista → compartís el link → recibís los aportes en tu cuenta).
  - Una **explicación de confianza del dinero**: a dónde va la plata, si Weda la toca o no, qué ve el invitado.
  - Un **FAQ** corto.
  - Hoy las demos muestran lo que ve el invitado, pero no el panel de la pareja, que es lo que la pareja compra.
- **Frena:**
  - El contraste del CTA (C-01).
  - Contenido oculto hasta que entra en pantalla (M-02).
  - Fotos de stock (F-02).

### E2. Alta y panel

- **Cuenta primero:** `/crear/*` lleva a `/crear/cuenta` sin sesión. La pareja tiene que registrarse antes de ver cualquier cosa propia.
- **Duplicación:** el Perfil vuelve a pedir nombres, fecha y lugar, que ya se cargaron en el onboarding y en Tu sitio. No queda claro cuál es «el» lugar para editar.
- **Inicio:**
  - El recorrido en tres pasos funciona bien.
  - Falla el estado «publicado pero incompleto» (X-01): debería convertirse en una lista de lo que falta para que los invitados puedan regalar (cobro, fecha).
- **Borrador vs. publicado:**
  - El diálogo de publicación lo explica bien («Tenés cambios que tus invitados todavía no ven… Actualizar mi sitio»), pero hay que abrirlo para saberlo.
  - El panel necesita una franja visible.
- **Publicar sin cobro:** se puede publicar una lista de regalos sin dónde recibir el dinero.
  - Esto es una regla de negocio. Antes de decidir si se bloquea o solo se avisa, conviene revisar las decisiones abiertas del Blueprint (DP-xx).

### E3. Invitados (sitio público)

- **Regalar en `/ejemplo/regalos`:**
  1. Al entrar aparece un modal de moneda, aunque ya hay una elegida («Moneda actual: pesos»).
  2. Después, un diálogo de carrito.
  3. Después, un asistente de 4 pasos: Cómo regalás → Tus datos → Dedicatoria → Transferí.
  - El alias aparece recién al final. Para un regalo de transferencia es mucho camino.
  - Recomendación: moneda como control discreto en la página, sin modal; carrito opcional; datos y dedicatoria en un paso; alias visible desde el primer paso.
- **Lista vacía:** si la versión publicada no tiene regalos, el invitado ve «Esta lista todavía se está armando». El mensaje es correcto, pero en este caso el panel sí tiene regalos (ver A.3).
- **Navegación:** «RSVP» en el menú (X-02).

---

## F. Recorridos (10)

| # | Recorrido | Resultado | Fricciones principales |
|---|---|---|---|
| 1 | Visitante llega a la landing y entiende qué es Weda | Bien | No hay «cómo funciona» ni explicación del dinero; CTA con bajo contraste |
| 2 | Visitante decide crear su evento | Fricción alta | Cuenta obligatoria antes de ver nada; formulario con placeholders como etiquetas; botón gris distinto al de la landing |
| 3 | Onboarding: nombres, fecha, foto | Bien | Tres pasos cortos; CLS ~0,11 en compu; el primario cambia de color |
| 4 | Armar la lista de regalos | Media | Dos niveles de pestañas, 4 controles, aviso de cuenta repetido, catálogo visualmente mezclado |
| 5 | Cargar datos de cobro | Media | Encabezados en mayúscula; en celular el botón Guardar queda bajo la barra |
| 6 | Armar el sitio | Bien | Buena lista de secciones con estado; en compu desperdicia el ancho; anglicismos |
| 7 | Ver la vista previa | Bien con demora | Queda fija en el sitio público (correcto); tarda ~2 s en compu y ~4 s con CPU ×4 |
| 8 | Publicar y compartir | Riesgo | Se puede publicar sin cobro ni fecha; el estado «con cambios» solo se ve dentro del diálogo; URL cortada en celular |
| 9 | Invitado regala | Fricción alta | Modal de moneda, carrito y 4 pasos antes del alias; mayúsculas espaciadas |
| 10 | Pareja gestiona invitados y mesas | Media | Sin orden, íconos por fila, chips mezclados; filtros por estadística y paginación bien resueltos; interacción lenta con 200 filas |

No se ejecutaron envíos (registro, RSVP, aporte, publicación, pago). Los recorridos 2, 8 y 9 se cortaron antes de enviar.

---

## G. Transversales

- **Una sola fuente de datos:** se respeta. Panel, vista previa y sitio leen `src/lib/weda/`. La diferencia entre panel y sitio público es la versión publicada, no una copia.
- **Sistema visual:**
  - Coexisten tres contextos de CSS (landing, panel y sitio), y cada uno tiene su propio primario y sus etiquetas.
  - `docs/design-system.md` describe una cosa y el CSS hace otra en las mayúsculas y en el color del botón.
- **Accesibilidad:**
  - Buena base: etiquetas aria, texto oculto para lectores, navegación inferior con texto.
  - Fallan el contraste (C-01), los placeholders usados como etiquetas (X-03) y los íconos sin texto en celular (I-03).
- **Privacidad:** el estado completo, con los teléfonos de los invitados, queda en `localStorage` del navegador de la pareja (D2).
- **Documentación desactualizada:**
  - `CLAUDE.md` todavía dice SQLite y «sin hosting»; el código usa Postgres (Supabase) y la memoria del proyecto indica Vercel.
  - `store.ts` dice «Es una DEMO sin backend».
- **Pruebas:**
  - En la rama actual, `src/test/landing-plans.test.tsx` sigue esperando la etiqueta «Recomendado», que el cambio sin commitear quitó.
  - Los e2e no corren en esta máquina porque falta el navegador de Playwright (`npx playwright install`).

---

## H. Backlog

| ID | Problema | Área | Impacto | Esfuerzo | Prioridad | Pantallas |
|---|---|---|---|---|---|---|
| T-01 | Geist no se carga | Tipografía | Alto | Bajo | P0 | Todas |
| C-01 | Contraste del verde con texto blanco | Color / a11y | Alto | Bajo | P0 | Landing, cuenta, sitio |
| E-01 | Panel no avisa que lo publicado difiere del borrador | UX | Alto | Bajo | P0 | Panel, sitio |
| E-02 | Se puede publicar sin cobro ni fecha | UX / negocio (DP) | Alto | Medio | P0 | Publicación |
| D-01 | Guardar de Cobro tapado en celular | Interacción | Alto | Bajo | P0 | Cobro |
| E-03 | Regalo del invitado: modal de moneda + 4 pasos | Conversión | Alto | Medio | P1 | Sitio público |
| C-02 | Tres primarios distintos | Color | Medio | Bajo | P1 | Landing, onboarding, panel |
| P-01 | Store que re-renderiza todo | Performance | Alto | Medio | P1 | Panel |
| P-02 | N+1 al guardar invitados | Backend | Alto | Bajo | P1 | Invitados |
| P-03 | Imágenes sin `srcset` | Performance | Medio | Bajo | P1 | Landing, catálogo |
| X-01 | Inicio contradictorio cuando está publicado | Copy | Medio | Bajo | P1 | Inicio |
| E-04 | Cuenta antes de ver valor | Conversión | Medio | Alto | P2 | `/crear` |
| E-05 | Landing sin «cómo funciona», confianza ni FAQ | Conversión | Medio | Medio | P2 | Landing |
| T-02/T-03 | Mayúsculas espaciadas y etiquetas con barra | Tipografía | Medio | Bajo | P2 | Landing, Cobro, regalo |
| L-03/K-01 | Regalos: dos niveles, 4 controles, aviso repetido | Layout | Medio | Medio | P2 | Regalos |
| F-01 | Catálogo visualmente mezclado | Imágenes | Medio | Medio | P2 | Catálogo |
| M-01/M-02 | Lenis y reveal on scroll | Movimiento | Medio | Bajo | P2 | Landing |
| P-04 | Persistir datos de invitados en `localStorage` | Privacidad | Medio | Medio | P2 | Panel |
| P-05 | CSS con pisadas y `!important` | Mantenimiento | Medio | Alto | P2 | Panel |
| I-01 | Lucide en el panel, set propio en la landing | Iconografía | Bajo | Medio | P3 | Panel |
| L-02 | Tu sitio desperdicia el ancho en compu | Layout | Bajo | Medio | P3 | Tu sitio |
| K-02/K-03/D-02 | Lista de invitados: orden, íconos, chips | Componentes | Bajo | Bajo | P3 | Invitados |
| E-06 | Perfil duplica datos del casamiento | UX | Bajo | Medio | P3 | Perfil |
| X-02/X-03/X-04 | Anglicismos, exclamaciones, footer | Copy | Bajo | Bajo | P3 | Varias |
| K-05/K-06 | Estados vacíos de Perfil y Pago | Componentes | Bajo | Bajo | P3 | Perfil, Pago |
| F-03 | Videos sin uso en `public/` | Limpieza | Bajo | Bajo | P3 | — |
| G-01 | Docs desactualizados (CLAUDE.md, store.ts) | Docs | Bajo | Bajo | P3 | — |

---

## I. Roadmap

1. **Arreglos rápidos (días):**
   - T-01 Geist;
   - C-01 contraste;
   - C-02 un solo primario;
   - D-01 botón Guardar;
   - E-01 franja de «cambios sin publicar»;
   - X-01 texto del Inicio;
   - P-03 `srcset` y variantes del hero;
   - F-03 limpieza de videos.
2. **Alto impacto (1–2 semanas):**
   - E-03 regalo del invitado más corto (lleva spec, porque toca el flujo de dinero);
   - E-02 regla de publicación sin cobro (requiere decisión de negocio);
   - P-01 selectores en el store;
   - P-02 upsert en lote.
3. **Estructurales:**
   - E-04 valor antes de la cuenta;
   - E-05 secciones de confianza en la landing;
   - P-04 qué se persiste localmente;
   - P-05 consolidar el CSS del panel;
   - I-01 un solo set de íconos.
4. **Refinamientos:**
   - mayúsculas y etiquetas;
   - Regalos en un nivel;
   - catálogo homogéneo;
   - lista de invitados;
   - Perfil;
   - estados vacíos;
   - anglicismos.

---

## J. Qué NO cambiaría

- **Las demos reales del producto en la landing.** Muestran lo que se compra en vez de ilustrarlo.
- **Los íconos dibujados a mano de la invitación.** Tienen carácter propio y no son de librería.
- **La barra inferior del panel en celular con texto bajo cada ícono.** Es clara y cómoda.
- **Los recuadros de estadísticas de Invitados que funcionan como filtros**, más la paginación de 40.
- **La lista de secciones de Tu sitio con su estado.** Se entiende de un vistazo qué falta.
- **La claridad de los planes:** dos planes, precio a la vista, qué incluye cada uno. Más todavía sin el plan destacado.
- **El tablero de Aportes.**
- **La paleta oliva cálida (White Tea, Aloe, Grassland, Artichoke, Dragon) y el logotipo.** Solo hay que ajustar qué tono lleva texto blanco.
- **El recorrido en tres pasos del Inicio** como columna del panel.
- **La vista previa que queda fija en el sitio público** y respeta el dispositivo.
- **Una sola fuente de datos** para panel, vista previa y sitio.
- **La base de accesibilidad** (aria, textos para lectores).

---

## K. Limitaciones

- **Producción:** no se levantó la build de producción ni se midió en Vercel. Todos los tiempos son del servidor de desarrollo y sirven para comparar pantallas, no como valores absolutos.
- **Sin envíos:** no se creó ninguna cuenta ni se envió ningún formulario. Quedaron sin ejercitar el registro, el ingreso, el RSVP, el aporte del invitado, la publicación, la actualización del sitio y el pago.
- **Admin:** no se revisó (requiere `WEDA_ADMIN_EMAIL`).
- **Dispositivos:** no se probó en dispositivos reales, solo con emulación de Chrome. Tampoco en Safari iOS ni Firefox.
- **Rama sin commitear:** el estado revisado incluye los cambios de la landing (planes sin destacado e íconos propios).
- **Datos:** la cuenta de prueba no tiene aportes reales, así que el tablero de Aportes se vio vacío.
- **Lectores de pantalla y teclado:** no se hizo una auditoría completa de accesibilidad. El contraste se midió en los puntos citados, no en todo el producto.
- **E2E:** no corrieron en esta máquina por falta del navegador de Playwright.
