# 00 · Resumen: auditoría extrema de Weda (2026-12-18)

**Qué se hizo:**
- **1.098 recorridos** con perfiles sintéticos sobre la app real (rama `inicio-cajas`, compilación de producción), en un entorno aislado y con pagos de prueba. De ellos, 1.044 son válidos para las tasas.
- Un **barrido mobile** de 17 pantallas en 7 anchos.
- Un **experimento de una sola variable** (`11-experimento.md`).
- **60 arquetipos**, 13 variantes y 10 escenarios.

Los tiempos «conductuales» y los abandonos salen de un modelo, **no de personas**: sirven para comparar, no para predecir tasas reales.
Detalle en: `01` reconocimiento · `02` arquetipos · `03` simulaciones · `04` embudos · `05` tiempos · `06` fricciones registradas · `07` fricciones curadas · `08` mobile · `09` backlog · `10` metodología y límites · `11` experimento · `../dashboard.html`.

## Lo más importante

1. **P0 · En compu, la hoja de edición de secciones queda fuera de pantalla** (F-01). En 14 de 44 recorridos en compu no se pudo cargar el evento ni, por lo tanto, publicar. Es del rediseño actual y se arregla en horas.
2. **El principal punto de pérdida del embudo es el pago**:
   - del plan elegido (98 %) a llegar al checkout (76 %) se pierde un 22 %;
   - el 88 % llega a «Pagar» con pendientes (regalos, cobro, lugar, fecha);
   - cada pendiente saca a la persona del diálogo, y al volver tiene que **elegir el plan otra vez** (F-02 y F-03);
   - el 12 % de los recorridos de publicar abandonó justo ahí (según el modelo).
3. **Bugs de datos:**
   - un doble toque en «Agregar» duplica invitados (F-05, 3 de 3);
   - pagar con un guardado en curso puede rechazar el pago diciendo «cargá el lugar» (F-06, intermitente);
   - en 3G se borra lo escrito antes de que cargue la página (F-04, 7 de 66 con red lenta; 0 con red rápida).
4. **La landing no dice cómo se paga ni adónde va la plata** (F-08). Ningún perfil encontró esa información, ni siquiera recorriendo la página entera.

## Respuestas a las preguntas del pedido

| Pregunta | Respuesta (con su base) |
|---|---|
| ¿Qué tipo de pareja entiende más rápido Weda? | Con experiencia digital media o alta: en «descubrir», la mediana conductual es de 99–109 s, contra 241 s con experiencia baja. El precio aparece en ≤ 2 pantallas para todos los modos de lectura. Es una comparación del modelo. |
| ¿Qué tipo abandona más? | **Sin fecha de casamiento** (D38, D39): 9 de 9 no publican, por una regla. Después, **intención baja**: 40 % de abandono en publicar, contra 3,8 % con intención alta. En descubrimiento, experiencia digital baja: 54 % de abandono. |
| ¿Qué canal genera mayor intención? | **No se puede responder con simulación.** El canal es un dato de entrada del perfil, no un resultado. Hace falta medirlo con `funnel_events` y UTM reales. |
| ¿Qué pantalla confunde más? | El **diálogo Publicar con pendientes** (F-02, F-03): ahí se concentran los abandonos y las decisiones repetidas. En compu, la **hoja de Tu sitio** (F-01). |
| ¿Cuánto tarda cada perfil? | En `05-tiempos.md`, por escenario y paso. Publicar, de la landing a publicado: mediana conductual de 190 s (p90: 422 s) y técnica de 81 s. El alta: 77 s conductuales. |
| ¿Qué % llega al checkout? | **75,9 %** de los recorridos de publicar (120 de 158). |
| ¿Qué % completa el pago? | **75,3 %** (119 de 158). De los que llegan al checkout, el 99 % paga, incluidos 19 que reintentaron después de un rechazo o una cancelación. |
| ¿Qué problemas son solo de mobile? | Los toques menores a 44 px (F-14), los textos de 9–11 px (F-15), el «Regalar» fuera de la primera pantalla y el botón «Agregar» sin nombre completo (F-17). El 3G con texto borrado (F-04) afecta a la red, no al ancho. **No hay scroll lateral en ningún ancho.** El peor bug (F-01) es **solo de compu**. |
| ¿Qué funcionalidades son difíciles de descubrir? | La información de pago y seguridad en la landing (0 %) y «qué pasa después de pagar» (56 %). Invitados está a la vista, pero deshabilitado sin Celebración (F-13). |
| ¿Dónde se pierde más tiempo? | En los pendientes antes de pagar (83 s de mediana, p90 de 223 s), en armar la lista desde el catálogo (40 s) y en elegir plan (31 s de promedio, repetido por F-02). Técnicamente, en confirmar el pago: 14 s de mediana entre «Aprobar» y «¡Felicitaciones!». |
| ¿Qué errores se repiten? | La elección de plan repetida (138 de 138), la hoja de compu (14), el 3G (7) y los guardados de más de 3 s (360 en el entorno de prueba, a confirmar en producción). |
| ¿Qué cambios tendrían más impacto? | 1) Arreglar F-01 (horas). 2) Que Publicar recuerde el plan (F-02, horas). 3) Mostrar los pendientes antes de elegir plan (F-03). 4) Bloquear el doble envío (F-05). 5) La línea de confianza en la landing (F-08). Detalle en `09-backlog.md`. |
| ¿Qué funciona muy bien y no hay que tocar? | Registro y alta (98,7 %), lista de regalos (183 de 183), regalar como invitado (54 de 54), encontrar una lista (70 de 70), RSVP, reintentos del pago y el diseño sin scroll lateral. Ver el final de `07-fricciones.md`. |

## Qué no se probó

- Mercado Pago real, el ingreso con Google, los correos y Google Maps.
- Teléfonos reales, Safari de iOS, la rotación de pantalla y la pérdida total de conexión.
- Escala: no se llegó a 5.000 ni a 10.000 recorridos (≈10 por minuto; el límite de altas de Supabase es compartido con producción).

Ver `10-metodologia-y-limites.md`.
