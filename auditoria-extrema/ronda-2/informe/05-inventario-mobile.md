# 05 · Inventario de fricciones mobile (experimento B)

Tabla completa, un control por fila: `05-inventario-mobile.csv` (554 filas: pantalla, ancho, control, clase CSS, tamaño medido, apariciones, si tiene un vecino a menos de 44 px, cuál y la separación).

## Cómo se midió

- 150 recorridos, 50 por ancho (320, 375 y 430 px), con perfiles de la ronda 1; 79 de ellos simulan uso con una mano.
- **Pantallas recorridas:**
  - Catálogo (packs);
  - Regalos individuales;
  - Moneda;
  - Mi lista (Quitar/Deshacer);
  - Aportes;
  - en el sitio público, `/sitio/<slug>/regalos` hasta el paso de datos de «Regalar». No se envió nada.
- En cada pantalla se registró cada control visible: tamaño, posición y separación con el control más cercano. «Con vecino» significa que una caja de 44 × 44 centrada en el control pisa otro control.
- **Toques de prueba:** un punto con un desvío aleatorio (σ 5 px; 7 px con una mano) desde el centro del control. Se miró qué elemento queda debajo (`elementFromPoint`). **No se tocó de verdad**, para no cambiar datos.
- **Un control de menos de 44 px no cuenta automáticamente como problema.** Se lo señala si tiene un vecino cerca o si los toques de prueba fallan.

## Lo que sí es un problema

| Id | Pantalla | Control (identificación) | Tamaño | Ancho | Evidencia |
|---|---|---|---|---|---|
| R2-03 | Regalos › Catálogo › Regalos individuales | botón «Agregar … a tu lista» (`button.cr-btn`) de la última fila visible | 103 × 36 | 320 | 20,4 % de los toques de prueba cayeron en «Tu sitio» o «Invitados» de la barra de abajo. En 375 px, 6 %; en 430 px, 2 %. La captura muestra la barra tapando el botón: `evidencia/R2-03-agregar-individual-320.png` |
| R2-03 | Regalos › Catálogo (packs) | «Ver qué incluye el pack …» (`.ab-more`) | 130 × 36 | 320 | 49 de 49 visitas con un vecino a menos de 44 px: la barra de abajo («Regalos» o «Invitados»), a 0 px |
| R2-04 | Invitados › Agregar invitado (hoja) | botón «Agregar» del pie de la hoja | ancho completo × 44 | 375 | un toque repetido justo después de cerrarse la hoja cae en «Tu sitio», que queda debajo, en la misma posición |

**Lectura:** los dos casos de R2-03 son el mismo patrón. El último control visible de una lista queda pegado a, o debajo de, la barra fija de abajo. A 320 px pasa más seguido porque entra menos contenido. Parte de la cifra viene de cómo se ubicó el control en la prueba: Playwright no lo scrollea si ya figura como visible, aunque la barra lo tape. Por eso la tasa real con personas va a ser menor. El riesgo existe igual: el botón queda medio tapado y el toque cae en la barra.

## Lo que se midió chico pero no es un problema

| Control | Tamaño | Por qué no |
|---|---|---|
| «Quitar regalo» en Mi lista | 36 × 36 | 0 fallos en 147 toques de prueba en los tres anchos; tiene aire alrededor salvo en la última fila, donde aparece la barra |
| Etiquetas «Nombre», «Apellido», «Correo electrónico», «WhatsApp» del aporte | ancho × 18 | Son las etiquetas (`<label>`), no los campos. El campo de al lado es grande y es el que se toca. **Falso positivo del motor** |
| Filtros «Todos», «Mi lista», «Regalos individuales» | 64–187 × 38–40 | 0 fallos |
| Buscador del catálogo | 127–181 × 32 | 2–3 % de toques en el botón «Buscar» de al lado, que hace lo mismo: sin consecuencia |
| «Regalar» en el sitio público | 278–380 × 38 | 0–4 %. El fallo cae en el «Regalar» de la tarjeta de al lado: abre otro regalo |

## Diferencias por ancho

- **320 px:** los fallos se concentran en la última fila, junto a la barra (R2-03). No hay scroll lateral en ninguna pantalla probada; el carrusel de packs es horizontal a propósito.
- **375 px:** igual que 320 px, pero con menos frecuencia.
- **430 px:** casi sin fallos.
- **Una mano:** en 320 px, 4 de los 10 toques fuera de «Agregar» fueron de perfiles con una mano (24 recorridos de 49). No hay diferencia clara con dos manos.
