# 04 · Validación de F-01, F-02 y F-05

Script: `motor/validar-arreglos.mjs`. Resultado crudo: `resultados/validacion/validacion.json`. Capturas: `resultados/validacion/capturas/`.
Corrido sobre la **compilación de producción** (`.output/server/index.mjs`, commit `c8e5a7e`), en el servidor aislado `127.0.0.1:8095`, con cuentas `@weda-audit.test` de la ronda.

## F-01 · Hoja de sección — **resuelto (20 de 20)**

- **Cuenta:** Celebración publicada.
- **Recorrido:** se abrió la hoja de cada una de las 5 secciones del sitio, en compu (1280 × 800) y en celu (375 × 740), con la página scrolleada arriba y abajo.
- **Comprobaciones:**
  - la hoja queda dentro de la pantalla;
  - queda centrada en horizontal y en vertical (±1 px);
  - se ven la cabecera y el pie («Listo»);
  - no se mueve al scrollear su contenido.

| Ancho | Hojas | OK |
|---|---|---|
| Compu 1280 × 800 | 10 | 10 |
| Celu 375 | 10 | 10 |

Evidencia: `evidencia/R2-F01-hoja-compu.png`, `evidencia/R2-F01-hoja-celu.png`.

## F-02 · Plan recordado — **resuelto, con el límite definido**

Cuenta nueva sin publicar, creada por la interfaz. Se eligió «Celebración».

| Caso | Esperado | Observado | Tipo |
|---|---|---|---|
| Cerrar el diálogo y volver a abrirlo | «Publicar Celebración» | igual | debe recordarse |
| Salir por el link de un pendiente y volver a Publicar | «Publicar Celebración» | igual | debe recordarse |
| Ir a otra sección del panel | «Publicar Celebración» | igual | debe recordarse |
| Recargar la página | «Publicar Celebración» | igual | debe recordarse (`sessionStorage` sobrevive) |
| Pestaña abierta desde la app (`window.open`) | «Publicar Celebración» | igual | Chrome copia la sesión de la pestaña |
| Elegir Celebración, volver a «Planes» y elegir Regalos | «Publicar Regalos» | igual | cambio de plan |
| «‹ Planes» y cerrar | lista de planes | igual | el plan se olvida a propósito |
| Pestaña nueva escribiendo la dirección | lista de planes | igual | **límite definido** (se recuerda por pestaña) |
| Sesión nueva (otro inicio de sesión) | lista de planes | igual | **límite definido** |

9 de 9 coinciden con lo esperado. Los dos últimos no son errores: el arreglo guarda el plan solo en esa pestaña. En A, las 17 «repite elección» son todas de este caso.

Evidencia: `evidencia/R2-F02-vuelve-a-revision.png`, `evidencia/R2-F02-pestana-nueva-lista.png`.

## F-05 · Doble envío — **resuelto (10 de 10), sin duplicados en el servidor**

- **Cuenta:** Celebración publicada de la ronda.
- **Prueba:** se agregó un invitado con un apellido único y se contaron los registros con ese apellido en el servidor (`GET /api/wedding`).
- **Interceptación:** las solicitudes `PUT /api/wedding` se interceptaron para contarlas y, según el caso, demorarlas, cortarlas o devolver un error.

| Caso | Compu: registros / solicitudes | Celu 375: registros / solicitudes |
|---|---|---|
| Dos toques reales en el mismo punto, sin pausa | 1 / 1 | 1 / 1 |
| Tres toques en 450 ms con el guardado demorado 2,5 s | 1 / 1 | 1 / 1 (ver nota) |
| Respuesta demorada 4 s | 1 / 1 | 1 / 1 |
| La primera solicitud se corta (conexión reiniciada) | 1 / 2 | 1 / 2 |
| La primera solicitud devuelve 500 | 1 / 2 | 1 / 2 |

- **El freno no es solo visual:** con el doble toque y con los toques durante la carga sale **una sola** solicitud con ese invitado.
- **Después de un corte o de un error 500,** el panel reintenta solo (2 solicitudes) y el servidor guarda una vez: el invitado viaja con su identificador, y el servidor lo actualiza en lugar de duplicarlo.
- **En todos los casos** el aviso final fue «Cambios guardados en tu cuenta».
- **Nota (celu, tres toques):** el tercer toque llegó cuando la hoja ya se había cerrado. Cayó sobre «Tu sitio» de la barra de abajo y la app cambió de pantalla. No duplica nada, pero lleva a otra sección sin querer. Ver hallazgo R2-04 y `evidencia/R2-04-tercer-toque-en-tu-sitio.png`.

**Error del motor en la primera corrida:** se usó un apellido con números. El formulario lo rechazó, con razón: «Usá solo letras, espacios, apóstrofes o guiones.». Por eso no se agregó nada. Se repitió con apellidos solo de letras; ese es el resultado de arriba.
