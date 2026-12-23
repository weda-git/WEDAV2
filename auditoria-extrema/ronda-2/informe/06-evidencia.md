# 06 · Evidencia visual

Las capturas elegidas están en `informe/evidencia/`. Las de cada recorrido están en `resultados/<lote>/capturas/<id>-<n>-<tipo>.png`, y cada fila de `runs.jsonl` dice cuál le corresponde.

| Archivo | Qué muestra | Hallazgo |
|---|---|---|
| `R2-F01-hoja-compu.png` | Hoja de sección centrada en 1280 × 800 (compilación de producción) | F-01 resuelto |
| `R2-F01-hoja-celu.png` | La misma hoja en 375 px | F-01 resuelto |
| `R2-F02-vuelve-a-revision.png` | Al volver de un pendiente, el diálogo abre en «Publicar Celebración» | F-02 resuelto |
| `R2-F02-pestana-nueva-lista.png` | En una pestaña nueva escrita a mano, aparece la lista de planes | Límite definido de F-02 |
| `R2-F05-doble-toque.png` | Después de dos toques, un solo invitado y «Cambios guardados» | F-05 resuelto |
| `R2-04-tercer-toque-en-tu-sitio.png` | El tercer toque rápido en «Agregar» terminó en «Tu sitio» | R2-04 |
| `R2-05-pagar-con-lugar-guardandose.png` | «Publicar Celebración» sin pendientes y el error «No se pudo publicar: Para publicar, cargá el lugar…» | R2-05 |
| `R2-06-whatsapp-borde-en-pais.png` | El número incompleto, con el borde rojo en el selector «+54» | R2-06 |
| `R2-C-correo-invalido.png` | Mensaje y campo marcado con un correo inválido | Funciona bien |
| `R2-03-agregar-individual-320.png` | Recorte del «Agregar» de la última fila en 320 px: se ve la barra de abajo encima | R2-03 |
| `R2-14-quitar-36px-320.png` | «Quitar» de la última fila de Mi lista, junto a la barra | Referencia (sin fallos) |
| `R2-11-tu-publicacion.png` | Diálogo «Tu publicación» después de publicar | R2-11 |

Los textos «a completar» de Términos y Privacidad (R2-10) están en `resultados/D-confianza/runs.jsonl`, campo `datos.temas.*.texto`. Se reproducen abriendo `/terminos` y `/privacidad`.
