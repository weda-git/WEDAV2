# 07 · Fricciones curadas (con severidad y evidencia)

Base: lotes `lote-1000` + `lote-1000c` + `lote-1000d` (1.098 recorridos; 1.044 válidos), el barrido mobile (`08-mobile.md`) y sondas puntuales (`motor/sonda-*.mjs`).
Cada fila dice **qué tipo de evidencia** la respalda:
- **Comprobado:** reproducido a propósito y visto en la app o en el servidor.
- **Medido:** contado en los recorridos, sin una explicación propia.
- **Hipótesis:** el hecho está medido, pero su efecto sobre la conversión real es una suposición.

Severidad: **P0** bloquea una tarea crítica · **P1** pérdida importante de conversión o de datos · **P2** confusión o esfuerzo innecesario · **P3** comodidad o visual.
Los tiempos «conductuales» son estimaciones del modelo, no de personas.

---

### F-01 · P0 · En compu, la hoja de edición de una sección queda fuera de pantalla
- **Pantalla / ruta:** Tu sitio → cualquier sección (Eventos, Cronograma…) · `/panel/sitio`. También al resolver el pendiente «Cargar el lugar» desde Publicar.
- **Afecta a:** todos los arquetipos en compu (A11, B21, F57, variante `desktop`…). En celu no pasa.
- **Qué pasa:** la hoja se abre corrida hacia arriba: a 1280×800 su borde superior queda en `top: -266px`, y a 1440×900 en `-216px`. El título, el nombre del evento y los nombres sugeridos («Ceremonia», «Fiesta») no se ven ni se pueden tocar. La causa es un doble centrado: `translate: -50% -50%` más `transform: matrix(…, -260, -333)`.
- **Esperado:** la hoja entera dentro de la ventana, como en celu (`top: 62px`).
- **Consecuencia y frecuencia:** fallaron **14 de 44** recorridos en compu que tenían que cargar un evento: 10 de 24 en «publicar» y 4 de 20 en «sitio». Los demás pasaron solo porque el evento ya tenía nombre y no necesitaron los nombres sugeridos.
- **Evidencia:** comprobado. Capturas `resultados/reconocimiento/hoja-1280.png`, `lote-1000/capturas/lote-1000-00071-4-no_responde.png` y `lote-1000-00070-1-no_responde.png`. Reproducible siempre.
- **Recomendación:** dejar un solo mecanismo de centrado en el contenedor de la hoja en compu (sacar el `translate` o el `transform`). Entró con el rediseño de la rama `inicio-cajas`.
- **Criterio de aceptación:** a 1280×800 y 1440×900, el borde superior de la hoja es ≥ 16 px y el inferior ≤ alto de la ventana − 16 px. «Ceremonia» se puede tocar sin hacer scroll.

### F-02 · P1 · Al volver de un pendiente, «Publicar» olvida el plan elegido
- **Pantalla:** diálogo Publicar → revisión → un pendiente (por ejemplo «Elegir regalos») → volver a tocar «Publicar».
- **Afecta a:** todos los que eligen un plan antes de tener todo listo: **138 de 138** recorridos que pasaron por un pendiente (el 88 % de los que eligieron plan).
- **Qué pasa:** el diálogo vuelve a la lista de planes. Hay que elegir el plan de nuevo y volver a leer la revisión. La causa es que el plan elegido y el paso viven en el estado del componente (`picked`, `step` en `src/components/panel/publish-dialog.tsx:43-44`) y se pierden al cerrar el diálogo.
- **Esperado:** al volver, el diálogo abre directo en la revisión del plan ya elegido, con los pendientes actualizados.
- **Consecuencia:** una decisión de más en el momento de pagar, repetida por cada pendiente. El paso «elegir plan» lleva 11 s de mediana conductual por vez.
- **Evidencia:** comprobado (código y 138 recorridos). Reproducible siempre.
- **Criterio de aceptación:** elegir Celebración → «Elegir regalos» → agregar un regalo → «Publicar» muestra «Publicar Celebración» sin pasar por la lista de planes.

### F-03 · P1 · Los pendientes aparecen recién al momento de pagar
- **Pantalla:** Publicar → revisión. Bloquean el pago: al menos un regalo, la cuenta de cobro, la fecha y el lugar.
- **Afecta a:** el 88 % de los que eligen plan (138 de 157). La tasa de abandono es mayor con intención baja (40 %) que con intención media (14 %) o alta (3,8 %).
- **Qué pasa:** la persona decide pagar y recién ahí se entera de que le faltan dos o tres cosas. Cada pendiente la saca del diálogo (ver F-02).
- **Consecuencia:**
  - **19 de 158** recorridos (12 %) abandonaron justo ahí («aparecen 2 pendientes antes de pagar»). Es la causa de abandono más grande del embudo.
  - Resolver los pendientes lleva una mediana conductual de 83 s (p90: 223 s) y 24 s de tiempo técnico.
- **Evidencia:** el abandono es una **hipótesis** del modelo (la duda está modelada según la intención). Lo **medido** es que 138 de 157 llegan al pago con pendientes.
- **Recomendación:** mostrar en el Inicio y en el botón Publicar qué falta para poder publicar, antes de elegir plan (el Inicio ya tiene la guía de tres pasos: alcanza con que «Publicar» la use). Otra opción es dejar resolver los pendientes dentro del mismo diálogo.
- **Criterio de aceptación:** en una cuenta recién creada, antes de tocar «Elegir Celebración» se ven los pendientes. Al menos los dos más comunes (regalos y cobro) se resuelven sin perder la revisión del plan.

### F-04 · P1 · En 3G o con mucha latencia, lo escrito antes de que cargue la página se pierde
- **Pantalla:** registro, ingreso y alta (`/?cuenta=crear`, `/?cuenta=ingresar`).
- **Afecta a:** red 3G y latencia alta (F55, F56 y las variantes `red3g` y `latencia`).
- **Qué pasa:** en 3G el formulario se ve a los 1,65 s, pero responde recién a los 5,5 s (medido en `hidratacion.json`). Lo que se escribe en ese lapso se borra al hidratar, y al enviar aparece «Ingresá un correo válido» aunque la persona lo escribió.
- **Frecuencia:**
  - 7 de 66 recorridos con red lenta: 4 ingresos fallidos y 3 textos borrados.
  - 0 de 377 en 4G o wifi.
- **Evidencia:** comprobado y medido. Captura `lote-1000/capturas/lote-1000-00127-1-ingreso_fallido.png`.
- **Recomendación:** que el formulario no se pueda editar hasta que responda (o que conserve lo escrito al hidratar). Además, bajar el JavaScript de la landing (≈177 KB) para acortar ese lapso.
- **Criterio de aceptación:** con 3G emulado, escribir correo y clave a los 2 s de ver el formulario y enviar a los 6 s ingresa sin error.

### F-05 · P1 · Un doble toque en «Agregar» duplica al invitado
- **Pantalla:** Invitados → Agregar → «Agregar» (`/panel/invitados`).
- **Afecta a:** personas impulsivas o con el pulgar inquieto (B19 y otros), sobre todo en celu.
- **Qué pasa:** dos toques a 120 ms en el botón del diálogo agregan **dos** invitados iguales. El diálogo no deshabilita el botón después del primero.
- **Evidencia:** comprobado, 3 de 3 (`motor/sonda-doble.mjs`: antes 0 → después 2; 2 → 4; 4 → 6). El motor lo encontró por casualidad al tocar durante la animación de cierre.
- **Recomendación:** deshabilitar el botón al primer envío o ignorar envíos repetidos mientras el diálogo se cierra. Conviene revisar el mismo patrón en «Crear regalo» y en el diálogo de RSVP.
- **Criterio de aceptación:** dos toques seguidos en «Agregar» crean un solo invitado.

### F-06 · P1 · Pagar con un guardado todavía en curso devuelve «cargá el lugar» aunque ya se cargó
- **Pantalla:** Publicar → revisión → «Pagar», justo después de cargar el lugar desde el pendiente.
- **Qué pasa:** el panel muestra el lugar, pero el servidor todavía no recibió ese guardado (hubo un 409 de revisión) y rechaza el checkout con «No se pudo publicar: Para publicar, cargá el lugar de la ceremonia o la fiesta.».
- **Frecuencia:** 1 de unos 64 recorridos que cargaron el lugar y pagaron (`lote-1000-00685`), y 1 más en el piloto 2. Es intermitente.
- **Evidencia:** medido, con capturas `lote-1000/capturas/lote-1000-00685-7-checkout_no_abre.png` y `piloto2/capturas/piloto2-00043-6-checkout_no_abre.png`. No se reprodujo a pedido.
- **Recomendación:** antes de iniciar el checkout, esperar a que no haya guardados pendientes (o mandar el guardado junto con el pedido de pago).
- **Criterio de aceptación:** cargar el lugar y tocar «Pagar» en menos de 1 s abre el checkout en 20 de 20 intentos.

### F-07 · P1 · Sin fecha no se puede publicar, y eso se descubre al final
- **Pantalla:** el alta permite «Todavía no la sabemos», pero Publicar exige la fecha.
- **Afecta a:** D38 (recién comprometidos) y D39 (sin fecha): **9 de 9** recorridos de publicar terminaron sin publicar; 7 frenados por esa regla en el pendiente «Definir la fecha».
- **Evidencia:** comprobado (regla en `src/lib/weda/publish.ts`).
- **Recomendación:** es una regla de negocio. Si se mantiene, decirlo en el alta, por ejemplo en la opción «Todavía no la sabemos»: «Podés armar todo; para publicar vas a necesitar la fecha». Cambiar la regla es una decisión pendiente (DP), no un cambio de UX.
- **Criterio de aceptación:** quien elige «Todavía no la sabemos» ve, antes de llegar al panel, que la fecha hace falta para publicar.

### F-08 · P2 · La landing no dice dónde va la plata ni cómo se paga
- **Pantalla:** `/`.
- **Qué pasa:** en la landing no aparece «Mercado Pago», «pago seguro», «la plata va directo a tu cuenta» ni nada sobre transferencias. Solo está «Alias para recibir», en la lista de un plan. **0 de 64** recorridos de descubrimiento lo encontraron, incluidos los meticulosos que recorrieron la página entera.
- **Consecuencia:** el 29,7 % de los recorridos de descubrimiento abandonaron por paciencia buscando esa información. «Qué pasa después de pagar» lo encontró solo el 56 %.
- **Evidencia:** la ausencia del texto está **medida**. El efecto en la conversión es una **hipótesis**: el abandono depende de que el perfil busque esa información.
- **Recomendación:** una línea en la sección de planes o en Regalos: cómo se paga el plan (Mercado Pago, pago único) y que los regalos llegan a la cuenta de la pareja. Solo afirmaciones que ya son ciertas en el producto.
- **Criterio de aceptación:** en celu, la frase está a ≤ 2 pantallas del precio.

### F-09 · P2 · El WhatsApp es obligatorio en el primer paso del alta
- **Pantalla:** `/crear` (nombres + WhatsApp).
- **Qué pasa:** «Escribí tu WhatsApp.» frena a quien no lo quiere dar. El 1,3 % de las altas abandonó ahí (2 de 150, perfiles desconfiados).
- **Evidencia:** la regla está **comprobada**; el efecto es una **hipótesis**.
- **Recomendación:** explicar para qué se usa, o pasarlo a opcional. Lo segundo es una decisión de negocio.

### F-10 · P2 · Con un correo mal escrito, el aviso dice que «falta»
- **Pantalla:** sitio público → Regalar → «Tus datos».
- **Qué pasa:** con `correo-mal`, «Continuar» queda deshabilitado y la pista dice «Para seguir falta: tu correo.», aunque el campo tiene texto. No dice que el correo está mal.
- **Evidencia:** comprobado. Captura `lote-1000c/capturas/lote-1000c-00002-2-mensaje_impreciso.png`.
- **Criterio de aceptación:** con texto inválido, la pista dice «Revisá tu correo» o similar.

### F-11 · P2 · Dos dispositivos editando a la vez: se descartan los cambios del segundo
- **Afecta a:** parejas que organizan juntas (A06) o con familiares (A10).
- **Qué pasa:** si otro dispositivo guardó antes, el panel toma lo del servidor y descarta lo propio sin guardar, con el aviso «Actualizamos con los cambios hechos en otro dispositivo.» (`src/lib/weda/remote.ts:325-336`).
- **Evidencia:** observado cuando dos recorridos usaron la misma cuenta a la vez: en 18 recorridos superpuestos se perdieron regalos o invitados en 3. El comportamiento está **comprobado** en el código. Esos recorridos se excluyeron de las tasas, porque fue un error del motor usar la misma cuenta.
- **Recomendación:** fusionar por elemento (un invitado o un regalo) en vez de reemplazar todo, o al menos decir qué se perdió.

### F-12 · P2 · El panel tarda en mostrar contenido y los guardados son lentos
- **Medido en local, con la base en Supabase:**
  - Las pantallas del panel muestran «Cargando tu evento…» entre 2,4 y 4 s con wifi (barrido); las públicas, en ≈1 s.
  - Hubo **360** guardados (`PUT /api/wedding`) de más de 3 s, con 8 recorridos a la vez.
  - Tocar «Pagar» y llegar al checkout lleva una mediana de 2,9 s (p90: 4,6 s). Aprobar el pago y ver «¡Felicitaciones!» lleva una mediana de **14,2 s** (p90: 19,3 s).
- **Evidencia:** medido, pero en un entorno que no es el de producción (servidor local con la base remota y concurrencia de 8). Es una **hipótesis** para producción: hay que medirlo en Vercel.
- **Recomendación:**
  - Medir lo mismo en el despliegue.
  - Si se confirma, mostrar el panel con lo guardado en el navegador mientras llega el servidor.
  - En la vuelta del pago, mostrar el avance («Confirmando el pago…»), que ya existe, con una estimación de tiempo.

### F-13 · P2 · «Invitados» se ve desde el primer día, pero no se puede usar sin Celebración
- **Pantalla:** `/panel/invitados`. «Agregar invitado» está deshabilitado y abre «Ver qué incluye».
- **Evidencia:** comprobado en el reconocimiento. No se midió en los recorridos, porque el escenario de invitados usa cuentas con Celebración.
- **Recomendación:** que la pantalla explique el plan en lugar de mostrar un botón gris. Es una decisión de diseño.

### F-14 · P3 · Toques menores a 44 px en acciones frecuentes (celu)
Barrido a 375 px; las cantidades son toques chicos sobre interactivos visibles. Más detalle en `08-mobile.md`.

| Elemento | Tamaño | Dónde |
|---|---|---|
| «Crear mi evento» (cabecera) | 126×40 | Landing |
| Solapas Mi lista · Catálogo · Aportes · Moneda y cobro | 40 de alto | Regalos |
| «Packs armados», «Agregar el pack…» | 38 de alto | Catálogo |
| «Editar» de cada paso, «Ver mi sitio» | 52×32, 84×32 | Inicio |
| «Regalos» / «Confirmar» (cabecera) | 77×30, 92×30, letra de 10 px | Sitio público |
| «Regalar» | 329×38; no entra en la primera pantalla en ningún ancho | Sitio público → regalos |
| Cerrar el modal de registro | 32×32 | Landing |
| «Guardar cuenta» | 147×40, al lado de «Tu sitio» | Moneda y cobro |

El modelo de toque impreciso registró, por ejemplo, 18 toques dudosos en «Quitar» y 18 en «Crear mi evento».
- **Evidencia:** medido. Que eso termine en un toque equivocado es una **hipótesis** del modelo.

### F-15 · P3 · Textos de 9–11 px
- **Landing:** los precios y los botones de las demos animadas están en 9,4–10 px (hasta 60 elementos menores a 12 px por pantalla).
- **Sitio público:** la cabecera está en 10 px y las unidades de la cuenta regresiva («DÍAS», «HS») en 11 px.
- **Evidencia:** medido.

### F-16 · P3 · Un toque en «Publicar» justo al llegar al panel no abrió nada (intermitente)
- 2 de 158 recorridos, en celu con 4G (`lote-1000-00168`, `lote-1000-00917`). No se reprodujo a pedido; queda como **observación**.

### F-17 · P3 · Accesibilidad: en celu el botón dice solo «Agregar»
- En Invitados, el texto « invitado» se oculta en celu y el nombre accesible queda en «Agregar». Un lector de pantalla no dice qué agrega. **Comprobado.**

---

## Lo que funciona bien (no tocar)

- **Registro y alta:** el 98,7 % de las altas terminan. Los mensajes de error son claros y aparecen junto al campo: correo inválido, clave débil y «Credenciales incorrectas.».
- **Lista de regalos:** 183 de 183 recorridos agregaron regalos del catálogo y propios, quitaron y deshicieron sin un solo fracaso.
- **Invitado que regala** (aporte con comprobante): 54 de 54. **RSVP:** 46 de 47; la falla fue en 3G y no se reprodujo.
- **Encontrar una lista** (`/encontrar`): 70 de 70.
- **Checkout de prueba:** los 19 recorridos con un pago rechazado o cancelado reintentaron y publicaron; ninguno quedó en un estado raro.
- **Ancho de pantalla:** ninguna pantalla tiene scroll lateral en 320–430 px. Lo que «sale del borde» en el catálogo y en Aportes son carruseles horizontales a propósito.
- **Sesión:** 128 de 132 recorridos de «retomar» encontraron sus datos intactos; las 4 fallas fueron de red lenta (F-04).
