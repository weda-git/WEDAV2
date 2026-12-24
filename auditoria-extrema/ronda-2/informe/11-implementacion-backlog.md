# 11 · Implementación del backlog R2

Fecha: 2026-12-21. Rama `inicio-cajas`, **sin commit, sin push y sin deploy**. Los cambios quedan sin guardar en la copia de trabajo.

Fuente: [08-hallazgos-y-backlog.md](08-hallazgos-y-backlog.md). Cada arreglo se midió dos veces con el mismo script y sobre la versión compilada de producción, con datos aislados: una vez **antes** del cambio y otra **después**. El script es [`motor/verificar-backlog.mjs`](../motor/verificar-backlog.mjs). Los resultados están en `resultados/backlog-antes*` y `resultados/backlog-despues`.

## Estado de cada hallazgo

| ID | Estado | Qué se hizo |
|---|---|---|
| R2-05 | **RESUELTO Y VALIDADO** | «Pagar» espera a que termine el guardado en curso. Antes, 3 de 3 intentos daban error; después, 3 de 3 llegan al pago. |
| R2-06 | **RESUELTO Y VALIDADO** | El borde rojo queda en el número y no en el país. |
| R2-04 | **RESUELTO Y VALIDADO** (en emulación táctil) | La barra ignora los toques de los 400 ms siguientes al cierre de una hoja. Antes, 9 de 9 veces el tercer toque cambiaba de sección; después, 0 de 9. El toque normal a la barra sigue andando 9 de 9. |
| R2-07 | **RESUELTO Y VALIDADO** | La fecha elegida se guarda en el borrador. Ahora no se pierde al recargar ni al ir atrás y adelante. |
| R2-08 | **RESUELTO Y VALIDADO** | Los nombres se guardan en el borrador mientras se escriben. Ahora no se pierden al recargar ni al abrir otra pestaña. El WhatsApp no se guarda hasta «Continuar». |
| R2-03 | **RESUELTO Y VALIDADO** la parte que se reprodujo; **NO REPRODUCIDO** que quede algo tapado al final del scroll | Cuando el navegador lleva un control a la vista, ahora lo deja por encima de la barra. Antes quedaba tapado el 100 % de las veces; después, el 0 %. |
| R2-09 | **IMPLEMENTADO PENDIENTE DE VALIDACIÓN** | Una línea debajo de los planes de la landing. Falta volver a medir si los perfiles la encuentran. |
| R2-10 | **BLOQUEADO POR INFORMACIÓN EXTERNA** | Lista de los datos legales que faltan. No se completó nada. |
| R2-01 | **REQUIERE DECISIÓN DE PRODUCTO** | Propuesta de UX más abajo. No se implementó. |
| R2-02 | **REQUIERE DECISIÓN DE PRODUCTO** | Sin cambios. Hay que decidir si se puede publicar sin fecha. |
| R2-11 | **REQUIERE DECISIÓN DE PRODUCTO** | Sin cambios. Hay que decidir si «Tu publicación» suma «Compartir por WhatsApp». |
| R2-12, R2-13 | No corresponde | Uno es un problema de la simulación y el otro de infraestructura. No tocan el producto. |

## Detalle por hallazgo

### R2-05 · «Pagar» con un guardado en curso
- **Reproducción:** se demoró 3 s cada guardado (`PUT /api/wedding`). Después se cargó el lugar y se tocó «Pagar» enseguida.
- **Antes:**
  - «Pagar» estaba habilitado y la revisión no mostraba pendientes, porque el borrador del navegador ya tenía el lugar.
  - El cobro (`POST /api/checkout`) salió a los 4,7 s, mientras el guardado seguía en camino.
  - El servidor respondió 409: «Para publicar, cargá el lugar de la ceremonia o la fiesta».
  - Pasó 3 de 3 veces. Captura: [impl-r205-antes.png](evidencia/impl-r205-antes.png).
- **Causa raíz:** `startCheckout` llamaba a `flush()`. Si ya había un guardado en vuelo, `flush()` volvía enseguida, porque solo anota que hay que volver a guardar. Entonces el servidor revisaba los pendientes con el borrador viejo. `publishRemote`, el camino sin pago, ya esperaba al guardado en curso; el camino con pago no.
- **Arreglo:** `startCheckout` espera igual que `publishRemote`. Primero corta el guardado programado, después espera el que está en vuelo, guarda lo último y recién entonces pide el cobro. Si el guardado falla, devuelve el error del guardado y no pide el cobro.
- **Después:** el cobro sale cuando el servidor ya respondió el guardado. Llegó a la pantalla de pago de prueba 3 de 3 veces, con respuesta 201. Captura: [impl-r205-despues.png](evidencia/impl-r205-despues.png).
- **Prueba automática:** [src/test/auditoria-r2.test.tsx](../../../src/test/auditoria-r2.test.tsx). Comprueba que el cobro no sale mientras el guardado sigue en camino. Falla con el código viejo y pasa con el nuevo; las dos cosas se verificaron.
- **Efecto visible:** con una conexión lenta, el estado «Pagando…» dura lo que tarde el guardado en curso. Normalmente es menos de un segundo.

### R2-06 · El borde rojo del WhatsApp
- **Antes:** el selector del país quedaba con borde rojo. El número también tenía el borde rojo, pero tenía el foco y el contorno oscuro del foco lo tapaba. Pasó 7 de 7 veces en la ronda 2 y se reprodujo de nuevo. Captura: [impl-r206-antes.png](evidencia/impl-r206-antes.png).
- **Causa raíz:** la regla `.pn-field.has-error select` de `panel.css` pinta de rojo cualquier selector dentro de un campo con error, y el país es un selector. El número sí tenía `aria-invalid`, pero el contorno del foco (`panel.css:24`) quedaba encima.
- **Arreglo:** el selector del teléfono (`.pn-phone > select`) queda fuera de esa regla. Además, un campo inválido con foco muestra el contorno en rojo.
- **Después:** el país tiene el borde neutro y el número tiene el borde y el contorno rojos. El mensaje no cambió. Captura: [impl-r206-despues.png](evidencia/impl-r206-despues.png).
- **Alcance:** los demás selectores con error siguen marcándose en rojo.

### R2-04 · Toque repetido después de cerrar una hoja
- **Antes:** se tocó «Agregar» tres veces seguidas en la hoja de invitado: 0 ms, +150 ms y +300 ms. En 320, 375 y 430 px, el botón de la hoja queda justo sobre la zona de la barra de abajo. Cuando la hoja se cierra, los toques siguientes caen en la barra y cambian de sección. Pasó 9 de 9 veces.
- **Causa raíz:** al cerrarse la hoja desaparece la capa que la cubría. Lo que queda debajo del dedo es la barra fija.
- **Arreglo:**
  - el componente común de las hojas (`DialogContent`) anota cuándo se cerró la última;
  - los accesos de la barra ignoran un toque si llega menos de 400 ms después de ese cierre;
  - no hay demoras en ningún otro lado: la hoja se cierra igual y los botones de la página responden igual.
  - Archivos: [dialog-close.ts](../../../src/components/ui/dialog-close.ts), [dialog.tsx](../../../src/components/ui/dialog.tsx) y [panel.tsx](../../../src/routes/panel.tsx).
- **Después:**
  - 0 de 9 veces cambia de sección;
  - un toque deliberado a la barra, 0,8 s después, funciona 9 de 9;
  - una prueba automática comprueba que el aviso dura solo ese instante.
- **Limitación:** se validó con toques emulados por Playwright. Falta probarlo en un teléfono real.

### R2-07 · La fecha se pierde al recargar
- **Antes:** la fecha vivía solo en la pantalla hasta tocar «Continuar». Al recargar, o al ir atrás y volver adelante, el campo quedaba vacío.
- **Causa raíz:** `crear.fecha.tsx` guardaba la fecha en el borrador recién en el envío del formulario.
- **Arreglo:** cuando la fecha está completa y no es pasada, se guarda en el borrador apenas se elige. Es el mismo borrador de siempre, que vive en el navegador y se sincroniza con la cuenta. Una fecha a medio escribir o pasada no se guarda; se sigue validando al continuar, igual que antes.
- **Después:** la fecha sigue después de recargar y después de ir atrás y adelante. Al terminar el alta, el servidor tiene la misma fecha.

### R2-08 · Los nombres se pierden si se cierra la pestaña
- **Antes:** al recargar, o al abrir `/crear` en otra pestaña, los cuatro campos quedaban vacíos.
- **Causa raíz:** `crear.index.tsx` guardaba los nombres en el borrador recién al tocar «Continuar».
- **Arreglo:** los nombres y apellidos se guardan en el borrador mientras se escriben. Es el mismo dato y el mismo lugar que ya se usaban al continuar, así que no se suma ningún dato ni se alarga cuánto se guarda.
- **Lo que no se guarda antes de tiempo:** el WhatsApp. Es un dato personal de contacto y se sigue guardando recién al continuar, ya validado.
- **Después:** los nombres siguen después de recargar y en una pestaña nueva; el WhatsApp queda vacío, como se buscaba. El alta termina igual y el servidor recibe nombres, apellido y WhatsApp.

### R2-03 · Controles debajo de la barra de abajo
La medición se rehízo con prueba de toque real: se busca qué elemento recibe un toque en el centro de cada control.

- **Lo que no se reprodujo:** en el final real del scroll no queda ningún control tapado, en 4 pantallas y 3 anchos. El espacio de abajo (76 + 56 px) es mayor que la barra (66 px).
  - La primera medición decía lo contrario por un error del método: el sitio tiene `html { scroll-behavior: smooth }` y se medía en medio de la animación.
  - El «último Agregar debajo de la barra» de la ronda 2 venía de la herramienta de pruebas, que lleva el control a la vista y lo deja en el borde de abajo.
- **Lo que sí se reprodujo:** cuando el navegador lleva un control a la vista, lo deja debajo de la barra. Pasa con el foco por teclado o por lector de pantalla, con un `scrollIntoView` de la app y con las herramientas de pruebas.
  - Antes: 8 de 8 en «Regalos individuales», 2 de 2 o 4 de 4 en «Mi lista» y 1 de 1 en «Aportes», en los tres anchos.
  - Es un problema de accesibilidad (WCAG 2.4.11, el foco no debe quedar tapado).
- **Arreglo:** en celu, cuando se muestra el panel, `scroll-padding-bottom` reserva la altura de la barra ([panel.css](../../../src/panel.css), al final del archivo).
- **Después:** 0 controles tapados al llevarlos a la vista, en 320, 375 y 430 px. Que un control pase por debajo de la barra mientras se hace scroll es lo esperable con cualquier barra fija y no cambió.

### R2-09 · Información de confianza cerca del precio
- **Cambio:** una línea debajo de los dos planes de la landing ([landing-plans.tsx](../../../src/components/landing-plans.tsx)): «El pago se hace en Mercado Pago. Cuando se confirma, tu página se publica sola. Política de privacidad», con un enlace a `/privacidad`.
- **Respaldo:** es la misma frase que ya muestra el diálogo de publicar, y el flujo hace eso: se paga en Mercado Pago y la página se publica al confirmarse el pago. No promete seguridad ni protección.
- **Visual:** el estilo es el del texto secundario de la landing. Se revisó en 320, 375 y 430 px, sin desbordes. Captura: [impl-r209-landing-320.jpg](evidencia/impl-r209-landing-320.jpg).
- **Pendiente:** volver a correr el experimento D de la ronda 2 para medir si ahora se encuentra la información. También queda a criterio de la dueña si la quiere ahí y con esas palabras.
- **Ojo:** el enlace lleva a una Política de privacidad que todavía tiene datos sin completar (ver R2-10).

### R2-10 · Datos legales que faltan
No se completó nada. Las tres páginas son BORRADOR y no fueron revisadas por un abogado. Esto es lo que figura literalmente como «a completar» o «a decidir».

**Términos** ([terminos.tsx](../../../src/routes/terminos.tsx)):
1. Fecha de publicación.
2. Razón social.
3. CUIT.
4. Alcance y límites de responsabilidad (revisión legal).
5. Ley aplicable y tribunales.
6. *A decidir:* si los precios incluyen impuestos o no.
7. *A decidir:* plazo de conservación de proyectos en pausa (DP-31).

**Privacidad** ([privacidad.tsx](../../../src/routes/privacidad.tsx)):
1. Fecha de publicación.
2. Razón social.
3. CUIT.
4. Domicilio legal.
5. Proveedor de hosting.
6. Transferencia internacional de datos (revisión legal).
7. Revisión legal de la sección de proveedores.
8. Plazo de conservación de proyectos sin publicar.
9. Plazo de conservación después de cerrar la cuenta.
10. Número de inscripción en el Registro Nacional de Bases de Datos (AAIP).

**Arrepentimiento** ([arrepentimiento.tsx](../../../src/routes/arrepentimiento.tsx)): no tiene datos marcados para completar, pero también es un borrador sin revisión legal.

Los datos de la empresa (razón social, CUIT y domicilio) los tiene que dar la responsable. Los plazos, los impuestos y la jurisdicción son decisiones de negocio o legales. Conviene completar todo esto antes de cobrar a parejas reales.

## R2-01 · Propuesta de UX (no implementada)

**Lo que medimos:** 192 de 195 cuentas nuevas ven pendientes recién después de elegir el plan, y el 12,8 % abandona ahí. En el código, los pendientes no dependen del plan: `publishSummary` arma los mismos bloqueos (regalo, cuenta de cobro, fecha y lugar) para cualquier plan. Se pueden mostrar antes de elegir sin cambiar ninguna regla.

**Propuesta, con lo que ya existe:**
1. En el paso «¿Cómo querés publicar?», arriba de las dos tarjetas, un panel gris claro del mismo estilo que los demás, con:
   - **Antes de publicar te falta:**
   - los mismos botones que hoy aparecen en la revisión: «Elegir regalos», «Configurar cobro», «Definir la fecha», «Cargar el lugar»;
   - si no falta nada, no se muestra.
2. Las tarjetas de los planes y «Elegir …» siguen iguales. Se puede elegir el plan antes de completar; F-02 lo recuerda al volver.
3. La revisión sigue como está: lo obligatorio arriba con sus enlaces y lo opcional («Completá …») plegado aparte. Lo opcional no se adelanta, para no sumar ruido al elegir.
4. No cambia cuándo se puede pagar o publicar. Los bloqueos son los mismos y los valida el servidor.

**Criterio de aceptación:** en una nueva corrida del experimento A, la duda por pendientes después de elegir el plan baja a menos del 6 %, sin que baje la tasa de llegada al pago.

**Para avanzar hace falta** el OK de la dueña. Es un cambio en el flujo de publicación, así que según CLAUDE.md conviene una spec corta en `specs/`.

## Decisiones que necesitan aprobación
1. **R2-01:** la propuesta de arriba.
2. **R2-02:** si una lista de regalos puede publicarse sin fecha. Hoy es obligatoria.
3. **R2-11:** si «Tu publicación» suma «Compartir por WhatsApp». La dueña había pedido que ese diálogo tenga solo datos.
4. **R2-09:** si la línea de confianza va en la landing y con esas palabras.
5. **R2-10:** los datos legales y las decisiones listadas.
6. **R2-08:** se eligió guardar los nombres mientras se escriben y el WhatsApp recién al continuar. Si se prefiere otra cosa, es un cambio de una línea.

## Archivos modificados
**Producto:**
- `src/lib/weda/remote.ts` (R2-05)
- `src/panel.css` (R2-06 y R2-03)
- `src/components/ui/dialog.tsx` (R2-04)
- `src/components/ui/dialog-close.ts` (nuevo, R2-04)
- `src/routes/panel.tsx` (R2-04)
- `src/routes/crear.index.tsx` (R2-08)
- `src/routes/crear.fecha.tsx` (R2-07)
- `src/components/landing-plans.tsx` (R2-09)
- `src/styles.css` (R2-09)

**Pruebas:** `src/test/auditoria-r2.test.tsx` (nuevo). Prueba R2-05 y R2-04.

**Herramientas de la auditoría** (no son del producto):
- `ronda-2/motor/verificar-backlog.mjs`
- `ronda-2/motor/sonda-barra.mjs`
- `ronda-2/motor/escenarios2.mjs`: solo se exporta `resolverUno`.

## Pruebas ejecutadas
| Prueba | Resultado |
|---|---|
| `npm run typecheck` | Pasa. |
| `npm run lint` | 0 errores y 11 avisos, los mismos que había antes. Un aviso nuevo en `dialog.tsx` se resolvió moviendo la marca a `dialog-close.ts`. |
| Pruebas que no son del servidor (vitest) | 199 de 199, en 26 archivos. Incluye las 2 nuevas. |
| `npm test` completo | 362 pasan, 2 fallan y 1 se saltea, en 365 pruebas (27 min). Las 2 que fallan son del servidor y no las causan estos arreglos, que no tocan el servidor: ver abajo. |
| `npm run build` | Pasa. Es la versión que se usó para medir. |
| Navegador, compilación de producción, datos aislados | Antes y después de cada arreglo, como se detalla arriba. Anchos: 320, 375 y 430 px en celu, y 1280 × 800 en compu para R2-05. |
| Regresión de recorridos | El mismo script recorre: registro, alta (nombres, fecha, foto), lista de regalos (agregar un pack), cobro (alias con confirmación), lugar del evento, publicación con pago de prueba e invitados (agregar). Todo terminó bien en la versión nueva. |

## Dos pruebas del servidor desactualizadas (anteriores a este trabajo)
Las dos comprueban reglas que la dueña cambió antes en esta misma rama. El producto hace lo decidido; lo viejo es la prueba.
- `wedding-flow.test.ts` › «el orden de las secciones que eligió la pareja se guarda y llega a lo publicado». Espera el orden que eligió la pareja, pero desde el 2026-12 el orden es fijo y lo define Weda (SITE-02).
- `free-amount.test.ts` › «cambiarlo en el borrador no afecta a los invitados hasta publicar (CA-3)». Espera que un cambio del mínimo del aporte libre no llegue a los invitados hasta publicar. Con la actualización automática (PUB-09), el cambio se publica al guardarse, así que un aporte de 20.000 con mínimo 50.000 se rechaza (400).

**Actualizadas el 2026-12-21, a pedido de la dueña.** La primera ahora comprueba que lo publicado usa siempre el orden de Weda, aunque el borrador traiga otro. La segunda comprueba que, con la página publicada, cambiar el mínimo o desactivar el aporte libre llega a los invitados al guardarse. Las 40 pruebas de esos dos archivos pasan.

## Riesgos que quedan
- **R2-04:** el aviso de cierre vale para cualquier hoja del panel y para la barra, también en compu. Si alguien cierra una hoja y en menos de 400 ms toca una sección, tiene que tocar de nuevo. No se probó en un teléfono real.
- **R2-05:** con un guardado lento, «Pagando…» dura más. Si el guardado falla, se muestra el error del guardado en vez de pedir el cobro.
- **R2-07 y R2-08:** cada cambio en el alta dispara un guardado en la cuenta, como ya pasaba en el panel.
- **Sin probar:** Mercado Pago real (solo el proveedor de prueba), teléfonos reales y lectores de pantalla reales. R2-03 se midió con el foco simulado.
- **R2-09:** la línea enlaza a una Política de privacidad que todavía es un borrador con datos sin completar.

## Datos de prueba
Todo se hizo en un esquema aislado de Supabase, con cuentas `@weda-audit.test` y pagos de prueba. No se tocaron cuentas reales ni se hicieron pagos reales.
