# 01 · Resultados por experimento

Fuente: `resultados/analisis2.json` (generado por `motor/analizar2.py`). Las tasas son sobre recorridos válidos, sin errores del motor ni de infraestructura.
Tiempo técnico: lo que tardó la automatización. Tiempo conductual: la estimación del modelo para una persona.

## A · Publicación y plan recordado (200)

| Métrica | Valor |
|---|---|
| Válidos | 199 (1 error del motor: la landing no cargó en 30 s) |
| Éxito / abandono / fracaso | 158 (79,4 %) / 35 (17,6 %) / 6 (3,0 %) |
| Técnico: mediana, p75, p90 | 80 s · 91 s · 100 s |
| Conductual: mediana, p75, p90 | 177 s · 222 s · 416 s |
| Decisión de plan (conductual) | mediana 11,5 s, p90 81 s |
| Del «Pagar» a Mercado Pago (técnico) | mediana 2,2 s, p90 3,8 s |
| De «Aprobar» a «¡Felicitaciones!» (técnico) | mediana 13,2 s, p90 16,5 s |
| Plan elegido | Celebración 163, Regalos 32 |

**Por forma de navegar** (sorteada por recorrido):

| Navegación | n | Éxito | Abandono | Fracaso | Llegan al checkout | Conductual (mediana) |
|---|---|---|---|---|---|---|
| normal | 57 | 47 | 8 | 2 | 47 | 176 s |
| sale y vuelve varias veces | 34 | 25 | 8 | 1 | 25 | 194 s |
| resuelve en otro orden | 34 | 23 | 11 | 0 | 24 | 171 s |
| vuelve a «Planes» y cambia | 31 | 28 | 1 | 2 | 29 | 178 s |
| recarga | 24 | 20 | 3 | 1 | 20 | 173 s |
| pestaña nueva | 19 | 15 | 4 | 0 | 16 | 178 s |

**Qué encontraron al volver a Publicar:**
- después de resolver un pendiente: el plan correcto 383 de 383 veces;
- al cerrar y abrir el diálogo: el plan correcto 99 de 99;
- después de recargar: el plan correcto 22 de 22;
- en una pestaña nueva: la lista de planes 17 de 17 (definido).

Al cambiar de plan desde «Planes», los 31 casos mostraron el plan nuevo. Nunca apareció un plan equivocado (0).

**Por qué no llegan al checkout los que eligieron plan (34):**
- 25 abandonan al ver 1 o 2 pendientes antes de pagar (regla del modelo, igual que en la ronda 1);
- 6 abandonan porque no tienen fecha y la fecha es obligatoria;
- 3 fracasan: 2 pendientes que no respondieron con carga alta y 1 «Pagar» rechazado por el servidor (R2-05).

**Pendientes al elegir el plan:** 1 pendiente en 91 recorridos, 2 en 101 y 3 en 3. El lugar falta siempre en una cuenta nueva.

**Por ancho:** 390 px, n = 117, 75 % de éxito; 320 px, n = 18, 89 %; compu y otros anchos, n chico. Las diferencias no son significativas con estos tamaños.

**Texto borrado con red lenta (F-04):** 0 casos en 199. Ojo: en esta ronda el motor esperó la carga antes de escribir en el registro, así que **no es comparable** con la ronda 1.

## B · Toques en celu (150, 50 por ancho)

| Métrica | Valor |
|---|---|
| Válidos | 149 · éxito 147 · 2 fracasos: el panel no cargó en 30 s, con 4 procesos en paralelo (infraestructura) |
| Toques de prueba | unos 1.900, con un desvío aleatorio de 5 px (7 px con una mano) desde el centro del control. Se miró qué elemento había debajo, **sin tocar de verdad** |
| Perfiles con una mano | 79 de 150 |

**Toques que cayeron fuera de su control:**

| Control | Ancho | Tamaño | Toques | Fuera | Dónde cayeron |
|---|---|---|---|---|---|
| Agregar (regalo individual del catálogo) | 320 | 103 × 36 | 49 | **20,4 %** | 8 en «Tu sitio», 2 en «Invitados» |
| Agregar (regalo individual) | 375 | 103 × 36 | 50 | 6,0 % | 2 en «Invitados», 1 en el vacío |
| Regalar (sitio público) | 430 | 380 × 38 | 48 | 4,2 % | otro «Regalar» de al lado |
| Buscador del catálogo | 375 | 154 × 32 | 100 | 3,0 % | el botón «Buscar» |
| Quitar regalo | todos | 36 × 36 | 147 | 0 % | — |
| Continuar, Mi lista, Regalo solo, Todos, Regalos individuales | todos | — | ~900 | 0 % | — |

El «Agregar» de 320 px queda medido justo debajo de la barra de abajo (ver `06-evidencia.md`, R2-03): por eso cae en «Tu sitio». Detalle en `05-inventario-mobile.md`.

## C · Formularios (60 + 15)

| Caso (7 u 6 recorridos cada uno) | Mensaje | ¿Dice qué campo? | ¿Dice cómo corregirlo? | ¿Conserva lo escrito? |
|---|---|---|---|---|
| Correo inválido | «Ingresá un correo válido, por ejemplo nombre@correo.com.» | sí, marca el correo | sí, con ejemplo | sí, 7 de 7 |
| Clave débil | «Usá 8 o más caracteres, con mayúsculas, minúsculas y un número.» | sí, marca la clave | sí | sí, 7 de 7 |
| Los dos mal | los dos mensajes | marca los dos | sí | sí, 7 de 7 |
| WhatsApp incompleto | «Revisá el número: código de área y número, sin el 0 ni el 15.» | **marca el país (+54), no el número** (R2-06) | sí | nombres, 7 de 7 |
| Recargar en el registro | — | — | — | no: el formulario sigue abierto, vacío (6 de 6). Es esperable con una clave |
| Cerrar la pestaña en los nombres | — | — | — | **no**: vuelve a `/crear` sin los nombres (6 de 6) |
| Volver desde la fecha | — | — | — | los nombres sí (7 de 7); **la fecha escrita, no** al volver a avanzar (7 de 7) |
| Recargar en la fecha | — | — | — | **la fecha escrita, no** (6 de 6) |
| Datos al terminar | — | — | — | en el servidor: nombres 20 de 20, fecha 19 de 20 |

**Ingreso con clave equivocada (15 de 15):**
- aparece «Credenciales incorrectas.» en 0,9 s;
- conserva el correo y la clave;
- el correo con mayúsculas y espacios entra igual (11 de 11).

## D · Confianza y después de publicar (50 + 25)

**Dónde encontraron cada tema** (45 válidos; 11 abandonaron leyendo la landing, por paciencia):

| Tema | Encontrado | Dónde | Segundos hasta encontrarlo (mediana, conductual) |
|---|---|---|---|
| Qué pueden hacer después de publicar | 45 de 45 | landing («Todo para compartir su casamiento») | 0 |
| Seguridad del pago («Los pagos se procesan con Mercado Pago») | 26 de 45 | solo en /terminos | 73 |
| Tratamiento de datos | 26 de 45 | /terminos (remite a /privacidad) | 73 |
| Condiciones de contratación | 26 de 45 | /terminos | 73 |
| Qué pasa después de pagar («Al confirmarse el pago, tu página se publica…») | 26 de 45 | /terminos | 73 |
| Cómo se publica | 26 de 45 | /terminos | 73 |

**Por forma de leer:**

| Forma de leer | Perfiles | Encontraron los 5 temas de Términos |
|---|---|---|
| lee una parte | 22 | 22 (todos abren el pie) |
| lee todo | 15 | 4 (11 abandonaron antes de llegar al pie) |
| no lee | 8 | 0 |

En el diálogo de publicar sí dice «El pago se hace en Mercado Pago. Cuando se confirma, tu página se publica sola.». Pero eso se ve recién después de crear la cuenta y elegir el plan.

**Después de publicar (25 de 25):**
- el Inicio dice que está publicado y ofrece compartir;
- «Tu publicación» tiene «Ver mi sitio» y «Copiar link», pero no compartir por WhatsApp. Ver R2-11.
