# 08 · Hallazgos y backlog priorizado

**Orden:** impacto en la conversión, cantidad de personas afectadas, severidad, confianza de la evidencia y esfuerzo. Que un problema aparezca muchas veces en los registros no lo sube por sí solo.

**Severidad:**
- **P0:** bloquea.
- **P1:** pierde conversión.
- **P2:** confunde.
- **P3:** comodidad.

**Confianza:**
- **alta:** medido en la app y reproducible;
- **media:** medido, pero depende del modelo;
- **baja:** visto una vez.

## Backlog

| # | Id | Hallazgo | Clase | Sev. | Confianza | Esfuerzo |
|---|---|---|---|---|---|---|
| 1 | R2-10 | Términos y Privacidad publicados con textos «a completar» | Contenido | P1 | alta | bajo (datos legales de la dueña) |
| 2 | R2-01 | Los pendientes aparecen después de elegir el plan (F-03 sigue) | Usabilidad | P1 | media | medio |
| 3 | R2-09 | Seguridad, datos y qué pasa al pagar: solo en Términos | Descubrimiento | P1 | alta | bajo |
| 4 | R2-05 | «Pagar» habilitado mientras un cambio se está guardando | Hipótesis pendiente | P2 | baja | bajo |
| 5 | R2-02 | La fecha es obligatoria para publicar y frena a quien no la tiene | Hipótesis pendiente | P2 | media | — (decisión de producto) |
| 6 | R2-03 | El último control de una lista queda pegado a la barra de abajo en celu | Usabilidad | P2 | media | bajo |
| 7 | R2-07 | La fecha escrita se pierde al recargar o al volver adelante en el onboarding | Usabilidad | P3 | alta | bajo |
| 8 | R2-06 | WhatsApp incompleto: el borde rojo marca el país, no el número | Bug confirmado | P3 | alta | muy bajo |
| 9 | R2-04 | Un toque repetido después de cerrar una hoja cae en la barra de abajo | Usabilidad | P3 | media | bajo |
| 10 | R2-08 | Los nombres se pierden si se cierra la pestaña antes de «Continuar» | Usabilidad | P3 | alta | bajo |
| 11 | R2-11 | «Tu publicación» no ofrece compartir por WhatsApp | Descubrimiento | P3 | alta | muy bajo |
| — | R2-12 | Etiquetas de 18 px contadas como toques chicos | Simulación | — | alta | — |
| — | R2-13 | Pantallas que no cargan en 30 s con 4 procesos en paralelo | Infraestructura | — | media | — |

**Lo que funciona y no hay que tocar:**
- los mensajes de error del registro: dicen qué campo, cómo corregirlo y conservan lo escrito (21 de 21);
- el ingreso con la clave equivocada (15 de 15);
- el reintento de pago, que vuelve al plan correcto (25 de 25);
- los arreglos F-01, F-02 y F-05;
- «Quitar regalo» de 36 px, que no falló en 147 toques;
- el aviso en el diálogo de publicar: «El pago se hace en Mercado Pago. Cuando se confirma, tu página se publica sola.».

---

## Detalle

### R2-10 · Términos y Privacidad con textos «a completar»
- **Descripción:** `/terminos` y `/privacidad` están publicados con datos sin completar: «[Razón social — a completar]», «[CUIT — a completar]», «[domicilio legal — a completar]» y «Última actualización: [fecha de publicación — a completar]».
- **Evidencia:** el texto de las páginas, leído en los 26 recorridos de D que las abrieron (`resultados/D-confianza/runs.jsonl`).
- **Pasos:** abrir `/terminos` o `/privacidad`.
- **Pantalla:** Términos de uso y Política de privacidad.
- **Impacto:** quien busca confianza antes de pagar encuentra una página a medio terminar. Además es un requisito legal para cobrar (Ley 24.240 y Ley 25.326).
- **Frecuencia:** siempre (26 de 26 visitas).
- **Recomendación:** que la dueña complete esos datos. No hay que cambiar la interfaz.
- **Criterio de aceptación:** ninguna página pública contiene «a completar» ni corchetes.

### R2-01 · Los pendientes aparecen después de elegir el plan
- **Descripción:** al tocar «Elegir …», la pantalla de revisión muestra recién ahí lo que falta (casi siempre el lugar, a veces los regalos o el cobro).
- **Evidencia:**
  - 192 de 195 recorridos tenían al menos un pendiente;
  - 25 de 195 abandonaron en ese momento (12,8 %, contra 11,0 % en la ronda 1);
  - es la principal causa de la caída del plan al checkout (34 de 195).
- **Pasos:** cuenta nueva → Publicar → Elegir Celebración.
- **Pantalla:** diálogo Publicar, paso de revisión.
- **Impacto:** la mayor pérdida del embudo que depende de la interfaz.
- **Frecuencia:** 98 % de las cuentas nuevas lo ven.
- **Recomendación:**
  - mostrar lo que falta antes de elegir el plan: en el Inicio ya está el paso «Tu sitio», o una línea en la lista de planes;
  - o dejar pagar y publicar sola la página cuando se complete. Esto último toca una regla de publicación y sería una decisión de la dueña.
- **Criterio de aceptación:** en una nueva corrida de A, la duda por pendientes después de elegir el plan baja a menos de la mitad (menos de 6 %).
- **Confianza media:** que haya pendientes está medido; cuánta gente se va es una regla del modelo.

### R2-09 · Información de confianza solo en Términos
- **Descripción:** en la landing no hay nada sobre seguridad del pago, tratamiento de datos, condiciones ni qué pasa después de pagar. Solo está en `/terminos`, al pie.
- **Evidencia:**
  - 26 de 45 la encontraron, siempre en Términos, con una mediana de 73 s conductuales;
  - quien no lee: 0 de 8;
  - 11 abandonaron leyendo la landing antes de llegar al pie.
- **Pasos:** landing → buscar «seguro», «Mercado Pago», «datos», «qué pasa cuando pago».
- **Pantalla:** landing.
- **Impacto:** perfiles desconfiados (F-08 de la ronda 1).
- **Frecuencia:** 19 de 45 no la encuentran.
- **Recomendación:** una línea en la landing, cerca del precio, con lo que ya dice el diálogo de publicar: «El pago se hace en Mercado Pago. Cuando se confirma, tu página se publica sola.». Más un link a Privacidad. Se reutiliza un texto que ya existe; no hace falta una sección nueva.
- **Criterio de aceptación:** en D, los temas de seguridad y de qué pasa al pagar se encuentran en la landing en el 80 % o más de los recorridos.

### R2-05 · «Pagar» habilitado mientras se guarda un cambio
- **Descripción:** la revisión no mostraba pendientes y «Pagar» estaba habilitado, pero el servidor respondió «No se pudo publicar: Para publicar, cargá el lugar de la ceremonia o la fiesta.». Lo más probable es que el lugar recién cargado todavía no estuviera guardado.
- **Evidencia:** A-00010, `evidencia/R2-05-pagar-con-lugar-guardandose.png`.
- **Pasos (supuestos):** cargar el lugar → volver enseguida a Publicar → «Pagar» antes de que termine el guardado.
- **Pantalla:** diálogo Publicar.
- **Impacto:** un error rojo justo en el momento de pagar.
- **Frecuencia:** 1 de 161 que llegaron a pagar.
- **Recomendación:** confirmar con una prueba con el guardado demorado. Si se confirma, «Pagar» debería esperar a que termine el guardado.
- **Criterio de aceptación:** con un `PUT /api/wedding` demorado 3 s, tocar «Pagar» no muestra error y abre el pago al terminar el guardado.

### R2-02 · La fecha es obligatoria para publicar
- **Descripción:** 6 perfiles sin fecha abandonaron porque no pueden publicar sin ella.
- **Evidencia:** 6 de 199, contra 7 de 158 en la ronda 1.
- **Pantalla:** pendientes de publicar.
- **Impacto:** parejas recién comprometidas.
- **Recomendación:** decidir si una lista de regalos puede publicarse sin fecha. Es una regla de producto, no un error.
- **Criterio de aceptación:** la regla queda decidida y escrita en el Blueprint.

### R2-03 · El último control de una lista queda pegado a la barra de abajo
- **Descripción:** en celu, el «Agregar» de la última fila visible de Regalos individuales y el «Ver qué incluye el pack» quedan debajo de la barra fija de abajo, o pegados a ella.
- **Evidencia:** en 320 px, 20,4 % de los toques de prueba cayeron en «Tu sitio» o «Invitados» (6 % en 375 px, 2 % en 430 px); inventario en `05-inventario-mobile.md`.
- **Pasos:** 320 px → Regalos › Catálogo › Regalos individuales → tocar «Agregar» en la fila que queda sobre la barra.
- **Pantalla:** Catálogo.
- **Impacto:** el toque lleva a otra sección.
- **Frecuencia:** tasa real menor a la medida (ver nota en 05).
- **Recomendación:** verificar que el contenido tenga espacio abajo igual a la altura de la barra, y que al tocar no quede nada tapado.
- **Criterio de aceptación:** ningún control interactivo queda total o parcialmente debajo de la barra en ninguna posición de scroll, en 320 px.

### R2-07 · La fecha escrita se pierde al recargar o al volver adelante
- **Descripción:** en el paso de la fecha del onboarding, si se recarga o se vuelve atrás y adelante, el campo aparece vacío.
- **Evidencia:** 13 de 13. Los nombres sí se conservan al volver (7 de 7).
- **Pasos:** `/crear/fecha` → escribir la fecha → recargar.
- **Impacto:** hay que volver a escribirla. Es menor, porque son pocos datos.
- **Recomendación:** guardar la fecha en el borrador al cambiar, como los nombres.
- **Criterio de aceptación:** al recargar `/crear/fecha`, se ve la fecha escrita.

### R2-06 · El borde rojo del WhatsApp marca el país
- **Descripción:** con un número incompleto, el mensaje es claro («Revisá el número: código de área y número, sin el 0 ni el 15.»), pero el borde rojo aparece en el selector «+54» y no en el número.
- **Evidencia:** 7 de 7, `evidencia/R2-06-whatsapp-borde-en-pais.png`.
- **Pasos:** onboarding → WhatsApp «11 55» → Continuar.
- **Pantalla:** `/crear`.
- **Recomendación:** marcar como inválido el campo del número.
- **Criterio de aceptación:** con un número incompleto, el número queda marcado en rojo y el país no.

### R2-04 · Un toque repetido después de cerrar una hoja cae en la barra
- **Descripción:** al agregar un invitado en celu, si se toca «Agregar» tres veces muy rápido, el tercer toque cae en «Tu sitio», porque la hoja ya se cerró.
- **Evidencia:** validación de F-05, celu 375, `evidencia/R2-04-tercer-toque-en-tu-sitio.png`.
- **Frecuencia:** 1 de 1 con tres toques en 450 ms; con dos toques no pasó (0 de 2).
- **Recomendación:** que la barra de abajo ignore toques durante unos 300 ms después de cerrar una hoja, o que la hoja tarde ese tiempo en dejar pasar los toques.
- **Criterio de aceptación:** tres toques en 450 ms sobre «Agregar» no cambian de pantalla.

### R2-08 · Los nombres se pierden si se cierra la pestaña antes de «Continuar»
- **Evidencia:** 6 de 6 vuelven a `/crear` vacío.
- **Recomendación:** misma solución que R2-07.
- **Criterio de aceptación:** al reabrir `/crear` en la misma sesión, se ven los nombres escritos.

### R2-11 · «Tu publicación» sin compartir por WhatsApp
- **Descripción:** el diálogo tiene «Ver mi sitio» y «Copiar link». El Inicio sí ofrece compartir.
- **Evidencia:** 25 de 25.
- **Recomendación:** opcional: sumar «Compartir por WhatsApp», como en el aviso de «¡Felicitaciones!». La dueña pidió explícitamente que este diálogo tenga solo datos, así que **no se recomienda agregar texto explicativo**.
- **Criterio de aceptación:** decisión de la dueña.

### R2-12 · Falso positivo del motor
Las etiquetas del formulario de aporte (18 px de alto) se contaron como controles chicos. Se deja constancia para no confundirlas con un problema en futuras rondas.

### R2-13 · Carga del servidor de pruebas
Con 4 procesos de simulación a la vez, algunas pantallas tardaron más de 30 s. Es una condición de la prueba (un servidor local, la base en Supabase), no del producto. Para medir rendimiento hay que hacerlo en Vercel.
