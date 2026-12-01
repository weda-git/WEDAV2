# Auditoría y propuesta · Weda mobile (2026-12-01)

> Pedido de la dueña: «Mobile UX/UI overhaul». Documento **histórico** (fotografía de esta fecha). Fase 1 a 3: relevamiento, diagnóstico y propuesta. **Todavía no se cambió nada del código por este documento**; la implementación empieza cuando la dueña lo apruebe.
> Base: el panel publicado en `main` + la rama `panel-sin-amarillos` (sin amarillos, packs compactos), en un teléfono de 390 × 844.
> Skill usada: `ui-ux-pro-max` (reglas de UX mobile: zonas táctiles de 44 px, 16 px en campos, sin scroll lateral, estados con algo más que color, jerarquía, feedback). Su buscador no corre en esta Mac (Python viejo); se leyeron sus datos directamente.

---

## 0. Resumen en seis decisiones

1. **Inicio como tablero, no como instructivo.** Hoy es un saludo grande y tres pasos altos. Propuesta: encabezado compacto + **una tarjeta de progreso** (qué sigue, con un botón) + **métricas reales** (regalos, aportes, confirmados) + **accesos rápidos** de una línea. Todo en una pantalla.
2. **Cabecera de sección única y baja.** Hoy cada sección arranca con un título de 28–30 px, un renglón de contexto, pestañas y una fila de herramientas: el contenido empieza a mitad de pantalla (y = 425 en «Mi lista»). Propuesta: título de 22 px, pestañas pegadas, herramientas en una sola fila → el contenido arranca en y ≈ 230.
3. **Filas compactas en lugar de tarjetas altas** donde el dato importa más que la foto: catálogo individual, packs, invitados, secciones del sitio. Las fotos grandes quedan para «Mi lista» (lo emocional).
4. **Una escala de tamaños y una sola familia de íconos** (Lucide, trazo 1.75, 20 px en filas y 18 px en botones, dentro de contenedores de 36 px neutros). Hoy conviven 15, 16, 17, 18, 20, 21, 22, 24 y 28 px con trazos 1.2 a 2.6.
5. **Color con función:** superficie blanca y gris muy claro; **verde Weda solo para la acción principal y el progreso**; rojo para «no / error»; gris para «pendiente». Sin fondos de color por sección.
6. **Publicar siempre a la vista y entendible:** un estado de una palabra arriba (Borrador / Publicado / Cambios sin publicar) y una sola ventana de publicar que entre en una pantalla.

---

## 1. Relevamiento (Fase 1)

### Rutas del panel y flujos
- Entrada: landing → registro/ingreso (encima de la landing) → onboarding en 3 pasos (`/crear`, `/crear/fecha`, `/crear/foto`) → panel.
- Panel (`/panel/*`): Inicio · Regalos (Mi lista, Catálogo, Aportes, Moneda y cobro) · Tu sitio (editor de secciones + vista previa) · Invitados (lista, mesas y grupos, importar) · Perfil · Publicar (ventana) · Vista previa (ventana).
- Componentes compartidos: `ui.tsx` (Field, toasts, avisos de plan), `get-started.tsx` (pasos del Inicio), `contributions-board.tsx` (aportes), `payout-form.tsx` (cuentas), `publish-dialog.tsx`, `onboarding.tsx`.
- Estilos: `panel.css` (~3.500 líneas, capas sucesivas de rediseños con `!important`), `gift-card.css`, `typography.css` (regla global de títulos con `!important`).

### Medición en celular (390 × 844)

| Pantalla | Alto | Título | Dónde empieza el contenido | Palabras | Botones/enlaces |
|---|---|---|---|---|---|
| Inicio | 1,3 pantallas | 25 px | y = 185 | 83 | 4 |
| Mi lista (16 regalos) | 2,9 | 30 px | **y = 425** | 197 | 41 |
| Catálogo (8 packs) | **3,4** | 30 px | **y = 437** | 169 | 25 |
| Aportes (vacío) | 1,1 | 30 px | y = 229 | 61 | 6 |
| Moneda y cobro | 2,1 | 30 px | y = 229 | 83 | 10 |
| Tu sitio | 1,4 | 28 px | y = 200 | 92 | 23 |
| Invitados (vacío) | 1,0 | 28 px | **y = 383** | 67 | 5 |
| Mesas y grupos | 1,0 | 28 px | **y = 501** | 69 | 8 |
| Perfil | 1,8 | 28 px | y = 176 | 107 | 6 |
| Ventana «Publicar» | **1,55** | 24 px | — | 89 | — |

Lectura: en Mi lista, Catálogo, Invitados y Mesas **media pantalla se va en encabezados, avisos y herramientas** antes del primer dato.

---

## 2. Qué enseñan las referencias

No se copian; se toman sus decisiones.

| Referencia | Decisión que funciona | Cómo aplica a Weda |
|---|---|---|
| Eventos (verde, «Hello, Reginald») | Saludo de una línea con avatar; buscador + filtro en una fila; **3 accesos rápidos cuadrados**; listas con etiqueta de tipo + dato clave a la derecha | Inicio con accesos rápidos; Invitados con buscador + filtro; filas con badge de estado |
| Tenis (foto + tarjeta oscura) | **Una tarjeta oscura** para lo único importante; debajo, lista compacta con miniatura y botón corto «Book» | Tarjeta de progreso «Lo que sigue»; catálogo individual como filas con «Agregar» |
| Top Spots | Chips horizontales de categoría; filas de 72 px con miniatura cuadrada | Catálogo por categorías con chips; filas de regalos |
| Finanzas («Net worth») | **Un número grande** y debajo acciones en píldoras; segmentado de dos opciones; filas con badge de variación | Aportes: total grande + acciones; Moneda: segmentado |
| Envíos (tracking) | **Stepper horizontal** de 3 estados; detalle en filas «etiqueta · valor» | Progreso del casamiento en 3 puntos; detalle del aporte (ya hecho) |
| Airbnb | Carruseles horizontales para explorar; tarjetas con esquinas muy redondeadas; mucho blanco | Packs en carrusel horizontal (explorar sin bajar 3 pantallas) |

Patrones comunes: superficie blanca/gris clarísimo, **una** acción oscura o de color por pantalla, títulos de 20–22 px, filas de 56–72 px, íconos de una sola familia en contenedores redondos neutros, chips para filtrar, stepper para progreso.

---

## 3. Diagnóstico (Fase 2)

Impacto: A alto · M medio · B bajo. Esfuerzo: 1 chico · 2 medio · 3 grande.

### Jerarquía y densidad
| # | Hallazgo | Dónde | Imp. | Esf. |
|---|---|---|---|---|
| D1 | Títulos de sección de 28–30 px + renglón «Moneda: …» + pestañas + herramientas: el contenido arranca a mitad de pantalla | Regalos, Invitados, Mesas | A | 1 |
| D2 | Pasos del Inicio: tres bloques altos (el actual mide ~170 px); el progreso se lee en texto, no se ve | Inicio | A | 2 |
| D3 | El Inicio no muestra **ningún dato** del casamiento (cuántos regalos, aportes, confirmados): obliga a entrar a cada sección | Inicio | A | 2 |
| D4 | Catálogo: 8 packs en tarjetas verticales = 3,4 pantallas para explorar | Catálogo | A | 2 |
| D5 | Catálogo individual: tarjetas de 2 columnas con foto cuadrada y botón de 44 px: ~260 px por regalo | Catálogo | M | 2 |
| D6 | Invitados: aviso de plan (3 renglones) + dos botones + selector de vista antes de la lista | Invitados | A | 1 |
| D7 | Mesas: «Cargá a tus invitados para poder sentarlos» + botón + tarjeta con «Ocupación», «INVITADOS (0)», «Mesa vacía…» y un selector, todo para una mesa vacía | Mesas | M | 2 |
| D8 | Perfil: formulario largo (1,8 pantallas) con el bloque de cuenta mezclado; textos de ayuda permanentes | Perfil | M | 1 |
| D9 | Ventana «Publicar»: 1,55 pantallas para elegir entre dos planes; listas largas de características | Publicar | A | 2 |

### Navegación y redundancias
| # | Hallazgo | Imp. | Esf. |
|---|---|---|---|
| N1 | «Vista previa» aparece en la barra de arriba, en «Tu sitio» (botón ancho «Ver mi sitio»), en el paso «Publicar» y en Aportes: cuatro entradas a lo mismo con nombres distintos | M | 1 |
| N2 | «Crear regalo» en Mi lista y en Catálogo; «Ideas del catálogo» en Mi lista lleva a otra pestaña (correcto), pero el «+» de Mi lista y el de Catálogo hacen lo mismo con distinto aspecto | B | 1 |
| N3 | El estado de publicación se ve como «Borrador» chiquito debajo del nombre y como botón «Publicar»; con cambios sin publicar es solo un puntito | M | 1 |
| N4 | En celular la pestaña activa de Regalos depende del scroll horizontal (resuelto en `panel-sin-amarillos` con «Cobro»). La barra de abajo no indica en qué subsección estás | B | 1 |
| N5 | Mesas y grupos está escondido como segunda vista de Invitados **y** como tarjeta en el Inicio | B | 1 |

### Comprensión y texto
| # | Hallazgo | Imp. | Esf. |
|---|---|---|---|
| C1 | Textos explicativos permanentes: «No se publica: es para vos.», «Empezá por el primero: lo demás se arma solo.», «Es un regalo del catálogo: la foto y el monto no se cambian…», «Al cerrar sesión se borra de este dispositivo…» | M | 1 |
| C2 | Los pasos del Inicio dicen «16 regalos elegidos · falta cómo vas a recibirlos (podés hacerlo después)»: tres ideas en una línea | M | 1 |
| C3 | El plan Regalos dice «Alias **y tarjeta** para recibir»: la tarjeta ya no existe (decisión pendiente de la auditoría anterior; ver §6) | A | 1 |
| C4 | Estados con solo color en algunos lugares (punto del borrador, puntito de «Cobro») | M | 1 |

### Consistencia visual
| # | Hallazgo | Imp. | Esf. |
|---|---|---|---|
| V1 | Íconos de 15 a 28 px con trazos 1.2 a 2.6; contenedores de 36, 40, 44 y 48 px con radios distintos | A | 2 |
| V2 | Radios de tarjeta 12, 14, 16, 18, 22, 24 y 26 px | M | 1 |
| V3 | Tres estilos de «segmentado» distintos (pestañas de Regalos, packs/individuales, lista/mesas) | M | 1 |
| V4 | `panel.css` acumula capas de rediseños con `!important`: cada cambio pisa al anterior y aparecen bugs como el botón «Agregar» blanco sobre blanco | A | 3 |

### Conversión
| # | Hallazgo | Imp. | Esf. |
|---|---|---|---|
| K1 | Lo que falta para publicar se ve recién dentro de la ventana de publicar; el Inicio no lo lista | A | 2 |
| K2 | No hay un «qué sigue» persistente fuera del Inicio: en Regalos o Tu sitio no se ve cuánto falta | M | 2 |
| K3 | Publicado el sitio, el Inicio no ofrece **compartir** (copiar link / WhatsApp) en primer plano, que es la acción que más valor genera después | A | 1 |

---

## 4. Propuesta de sistema (Fase 3)

### Escala tipográfica (celular · compu)
| Rol | Celular | Compu | Peso |
|---|---|---|---|
| Título de pantalla | 22 px | 28 px | 600 |
| Título de bloque | 17 px | 18 px | 600 |
| Cuerpo / filas | 15 px | 15 px | 400–500 |
| Secundario | 13 px | 13 px | 400 |
| Etiqueta / badge | 12 px | 12 px | 500 |
| Número de métrica | 24 px | 28 px | 600, cifras tabulares |
Campos de formulario siempre 16 px (evita el zoom del teléfono).

### Espaciado y tamaños
- Base 4 px. Separación entre bloques: 16 px (celular) / 24 px (compu). Dentro de una tarjeta: 12 px.
- Padding de tarjeta: 14 px celular / 18 px compu. Radio único: **16 px** tarjetas, **12 px** controles, píldoras 999 px.
- Fila compacta: 56 px (texto) o 72 px (con miniatura 48 px). Botón principal: 44 px. Botón de fila: 36 px de alto (zona táctil de 44 con margen invisible).
- Barra de arriba 56 px; barra de abajo 60 px + zona segura.

### Iconografía
- Solo **Lucide**, trazo **1.75**.
- 20 px en filas y navegación; 18 px dentro de botones; 16 px junto a texto secundario.
- Contenedor de ícono: 36 px, radio 10, fondo `#f3f3f0`, ícono `#3b3c3a`. Activo: fondo verde Weda, ícono blanco. Completado: badge de tilde verde de 16 px en la esquina.
- Un ícono por función, siempre el mismo: regalos `Gift`, sitio `Globe`, invitados `Users`, mesas `LayoutGrid`, aportes `HandCoins`, cuenta `Wallet`, publicar `Send`, vista previa `Eye`, WhatsApp (marca), comprobante `Receipt`.

### Color
- Superficies: blanco `#fff` y gris de fondo `#f7f7f5` para separar zonas; borde `#ecebe6`; sombra suave solo en tarjetas flotantes.
- Texto: `#2f3326` principal, `#6b6c64` secundario.
- **Verde Weda `#747453`**: botón principal, progreso, pestaña/segmento activo. Nada más.
- Rojo `#a2493c` (y su fondo `#f7e6e2`): «No asiste», error, eliminar.
- Gris `#f1f1ee` / `#55564e`: pendiente, falta, opcional. Sin amarillos ni ocres.
- Estados siempre con ícono o texto además del color.

### Componentes (reutilizables, en un solo archivo de estilos nuevo que reemplace las capas)
1. **Cabecera de sección**: título 22 px + acción a la derecha (ícono o píldora) + subnavegación segmentada debajo.
2. **Tarjeta de progreso**: fondo verde Weda, «Lo que sigue», un renglón, un botón blanco; stepper de 3 puntos (Regalos · Sitio · Publicar).
3. **Métrica**: número + etiqueta, en grilla de 2 o 3.
4. **Acceso rápido**: ícono en contenedor + etiqueta de una palabra, grilla de 3 o 4.
5. **Fila compacta**: miniatura/ícono · título + secundario · dato o badge · acción corta o chevron.
6. **Badge de estado**: 12 px, píldora, ícono + texto.
7. **Chips de filtro**: scroll horizontal, activo en verde Weda.
8. **Segmentado**: un solo estilo para pestañas internas.
9. **Hoja inferior** (bottom sheet) para detalle y edición en celular (ya se usa: aportes, regalo).
10. **Estado vacío**: ícono + una frase + una acción.

---

## 5. Propuesta por pantalla

### Inicio
- Cabecera: avatar + «Hola, Sofía & Julián» (una línea) + fecha corta con días que faltan; a la derecha el estado (Borrador / Publicado) en badge.
- **Tarjeta «Lo que sigue»** (verde Weda): título del siguiente paso, un renglón, botón; debajo stepper de 3 puntos. Reemplaza los tres bloques altos.
- **Métricas** (grilla de 3): Regalos en tu lista · Recaudado · Confirmados. Cada una lleva a su pantalla.
- **Accesos rápidos** (grilla de 4, iconos): Agregar regalo · Aportes · Editar sitio · Invitados.
- Publicado: la tarjeta se convierte en «Compartí tu sitio» con «Copiar link» y «WhatsApp».
- Sale: «Organización / No se publica: es para vos.» (queda en accesos rápidos).

### Regalos
- Cabecera: «Regalos» + segmentado (Mi lista · Catálogo · Aportes · Cobro). La moneda pasa a un badge al lado del título (toca → Cobro).
- **Mi lista**: buscador con «+» integrado; grilla de 2 con foto 4:3 (hoy 1:1); el aviso de cuenta como **fila compacta** de 56 px.
- **Catálogo**: chips de categoría arriba (Packs · Luna de miel · Hogar · Experiencias · …). Packs en **carrusel horizontal** de tarjetas compactas; individuales como **filas de 72 px** con miniatura, nombre, precio y botón «Agregar». Objetivo: de 3,4 a ~1,5 pantallas.
- **Aportes**: total recaudado grande arriba (como «Net worth») con las monedas en una línea; debajo Por agradecer / Agradecidos como métricas; filas ya compactas.
- **Cobro**: segmentado Pesos · Dólares · Ambas (en lugar de tres opciones grandes) y la(s) cuenta(s) debajo en el mismo bloque.

### Tu sitio
- Cabecera con «Vista previa» como ícono (no botón ancho).
- Secciones como filas de 56 px: ícono · nombre · badge de estado · chevron; el orden con arrastrar o un modo «Ordenar» (hoy tres botones por fila).
- «Sumá más secciones» como chips de una línea con «+».

### Invitados
- Cabecera: «Invitados» + «+» + menú (Importar, Exportar).
- Métricas en una fila: Total · Confirmados · Pendientes · No asisten (cada una filtra al tocarla).
- Buscador + chips de estado (reemplazan los selectores).
- Filas de 56 px: inicial · nombre · badge de estado · chevron. Acompañantes y mesa como secundario.
- Aviso de plan: una fila compacta con candado, no un bloque de 3 renglones.
- Mesas: segmentado con Lista; mesa vacía en una fila («Mesa 1 · 0 de 10»), detalle al tocarla.

### Perfil
- Dos grupos con filas «etiqueta · valor · chevron» (estilo «Delivery details»): Datos del casamiento y Cuenta. Se edita en hoja inferior. Sin textos de ayuda permanentes.

### Publicar
- Ventana de una pantalla: dos opciones como **segmentado con precio** y debajo «Incluye» con 4 íconos; lo que falta para publicar como checklist corto; un botón.

### Registro y onboarding
- Ya simplificados (sin subtítulos). Propuesta menor: barra de progreso con los 3 nombres de paso; «Omitir» de la foto más visible.

---

## 6. Cambios de comportamiento propuestos (separados de lo visual, necesitan OK)
- **C3 · «Alias y tarjeta para recibir»** en el plan Regalos: la tarjeta ya no existe. Propuesta: «Alias para recibir». Es texto comercial de un plan → decisión de la dueña.
- **Accesos rápidos e indicadores del Inicio**: usan datos que ya existen (regalos, aportes, invitados); no agregan funciones.
- **Compartir desde el Inicio** cuando está publicado: reutiliza «Copiar link» de la ventana de publicación; agrega el botón de WhatsApp con un enlace `wa.me` con el link (nuevo, chico).
- **Ordenar secciones del sitio arrastrando** en vez de flechas: cambia la interacción (no los datos).
- **Filtros de invitados como chips**: misma lógica de filtrado, otro control.
Nada de esto toca API, base, sesiones, permisos ni publicación.

---

## 7. Plan de implementación (Fase 4) y validación (Fase 5)

Por etapas, cada una en su rama con capturas antes/después en 360, 390 y 1440 px:

1. **Base del sistema** (esf. 2): archivo de estilos nuevo con escala, espaciado, radios, color, íconos y los 10 componentes; reemplaza las capas acumuladas de `panel.css` para el panel (resuelve V1–V4).
2. **Inicio** (D2, D3, K1, K3).
3. **Regalos** (D1, D4, D5, N2).
4. **Invitados y Mesas** (D6, D7).
5. **Tu sitio, Perfil y Publicar** (D8, D9, N1, N3).

Validación por etapa: typecheck, lint, pruebas, build, recorridos en el navegador (celular y compu) y revisión manual de: botones, formularios, estados vacíos, de carga, de error y completados, publicar/republicar, invitados, regalos, aportes y cobro.

## 8. Lo que no se toca
Reglas de negocio, API, base de datos, autenticación, permisos, publicación/descarga/republicación y datos reales (sin mocks). Ninguna acción funcional se elimina: las que se mueven se listan con su nuevo lugar en cada etapa.
