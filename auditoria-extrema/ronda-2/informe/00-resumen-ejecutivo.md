# Ronda 2 · Resumen ejecutivo

Auditoría focalizada sobre la rama `inicio-cajas` (commit `c8e5a7e`, con los arreglos F-01, F-02 y F-05), compilada para producción y servida en un servidor local aislado. 2026-12-18.
No se modificó el producto, no hubo commits ni pagos reales. Todo lo de esta ronda está en `auditoria-extrema/ronda-2/`.

## Qué se corrió

| Experimento | Recorridos | Válidos | Éxito | Abandono | Fracaso | Error del motor |
|---|---|---|---|---|---|---|
| A · Publicación y plan recordado | 200 | 199 | 158 (79,4 %) | 35 | 6 | 1 |
| B · Toques en celu (320/375/430) | 150 | 149 | 147 (98,7 %) | 0 | 2 | 1 |
| C · Registro y datos iniciales | 60 | 60 | 60 | 0 | 0 | 0 |
| C · Ingreso | 15 | 15 | 15 | 0 | 0 | 0 |
| D · Confianza (landing y pie) | 50 | 45 | 26 (57,8 %) | 11 | 8 | 5 |
| D · Después de publicar | 25 | 25 | 25 | 0 | 0 | 0 |
| **Total** | **500** | **493** | **431 (87,4 %)** | 46 | 16 | 7 |

Además, una validación aparte de F-01, F-02 y F-05 (39 comprobaciones, `04-validacion-arreglos.md`).
«Éxito» es éxito de la tarea simulada, no conversión comercial. Los tiempos «conductuales» son estimaciones del modelo, no tiempos de personas.

## Lo más importante

1. **Los tres arreglos funcionan.** F-01: 20 de 20 hojas centradas y enteras, en compu y en celu. F-02: el plan se recuerda en los 6 casos donde corresponde, y no se recuerda en los 3 donde está definido que no. F-05: un solo invitado en los 10 casos, incluidos el doble toque, el corte de red y el error 500; con el doble toque sale una sola solicitud.
2. **Publicar mejoró:** de 75,3 % a 79,4 %. Los fracasos bajaron de 8,2 % a 3,0 %; en la ronda 1, 10 de los 13 eran la hoja de Eventos fuera de pantalla (F-01). La repetición de la elección de plan bajó de 138 recorridos a 17, y esos 17 son todos de una pestaña nueva escrita a mano, que es el comportamiento definido.
3. **La caída grande sigue entre elegir el plan y pagar:** de 195 a 161 (82,6 %). Sigue la misma causa que en la ronda 1 (F-03): los pendientes aparecen recién después de elegir el plan. 192 de 195 tenían al menos uno, porque una cuenta nueva siempre llega sin el lugar de la ceremonia o la fiesta.
4. **La confianza no está donde se busca.** En la landing no aparece nada sobre seguridad, datos, condiciones, qué pasa al pagar ni cómo se publica. Todo está en Términos, al pie de la página: lo encontraron 26 de 45. Quien no lee (8 perfiles) no encontró nada.
5. **Términos y Privacidad tienen textos sin completar:** «[Razón social — a completar]», «[CUIT — a completar]» y «[fecha de publicación — a completar]». Hay que completarlos antes de cobrar.
6. **Bugs chicos nuevos:**
   - el borde rojo del WhatsApp incompleto marca el selector de país (+54) y no el número (7 de 7);
   - en celu, un tercer toque rápido en «Agregar» invitado cae en «Tu sitio» de la barra de abajo;
   - un caso (1 de 199) en el que se tocó «Pagar» mientras el lugar todavía se guardaba, y el servidor respondió «cargá el lugar».

## Qué es confiable y qué no

- **Confiable (medido sobre la app real):** la validación de los arreglos, los mensajes de error de los formularios, qué datos se pierden al recargar, qué encuentra cada recorrido en las páginas y el inventario de tamaños.
- **Tendencia, no número real:** cuántos abandonan y cuánto tardan. Sale de reglas del modelo de comportamiento; sirve para comparar entre rondas porque el modelo es el mismo.
- **Para validar con personas o con otra prueba:** los toques fallidos de B (simulados con un desvío aleatorio, sin tocar de verdad) y el caso de «Pagar» con el lugar guardándose (visto una sola vez).

Detalle: `01` resultados · `02` comparación · `03` embudo · `04` validación · `05` mobile · `06` evidencia · `07` errores · `08` hallazgos y backlog · `09` recomendaciones · `10` metodología.
