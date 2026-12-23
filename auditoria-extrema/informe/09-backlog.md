# 09 · Backlog priorizado

Orden: impacto en conversión × frecuencia × severidad × confianza en la evidencia, dividido por esfuerzo.
Esfuerzo estimado: S (horas), M (1–2 días), L (más).
Ninguno está implementado: la auditoría no tocó el producto.

## 1. Bugs

| # | Fricción | Sev. | Afectados (medido) | Esfuerzo | Confianza |
|---|---|---|---|---|---|
| 1 | F-01 · La hoja de sección queda fuera de pantalla en compu | P0 | 14 de 44 recorridos en compu con eventos | S | Alta (comprobado) |
| 2 | F-05 · El doble toque en «Agregar» duplica invitados | P1 | 3 de 3 en la sonda | S | Alta |
| 3 | F-06 · Pagar con un guardado en curso dice «cargá el lugar» | P1 | ≈2 % de los que cargan el lugar y pagan | M | Media (intermitente) |
| 4 | F-04 · Se pierde lo escrito antes de hidratar (3G y latencia) | P1 | 7 de 66 con red lenta; 0 de 377 con red rápida | M | Alta |
| 5 | F-16 · Toque en «Publicar» sin respuesta al llegar al panel | P3 | 2 de 158 | S (investigar) | Baja |

## 2. Problemas de UX

| # | Fricción | Sev. | Afectados | Esfuerzo | Confianza |
|---|---|---|---|---|---|
| 6 | F-02 · «Publicar» olvida el plan al volver de un pendiente | P1 | 138 de 138 que pasan por un pendiente | S | Alta |
| 7 | F-03 · Los pendientes aparecen recién al pagar | P1 | 88 % de los que eligen plan; 12 % abandona ahí (modelo) | M | Alta el hecho, media el efecto |
| 8 | F-07 · Sin fecha no se publica, y no se avisa antes | P1 | 9 de 9 recorridos sin fecha | S (aviso) | Alta |
| 9 | F-10 · Con un correo mal escrito, el aviso dice «falta» | P2 | Todos los que se equivocan de correo al regalar | S | Alta |
| 10 | F-11 · Dos dispositivos: se descartan los cambios | P2 | Parejas que editan juntas | L | Alta (código) |
| 11 | F-13 · Invitados se ve, pero está deshabilitado sin Celebración | P2 | Todo el plan Regalos | S | Media |

## 3. Problemas visuales y de accesibilidad

| # | Fricción | Sev. | Esfuerzo |
|---|---|---|---|
| 12 | F-14 · Toques menores a 44 px (solapas de Regalos, packs, cabecera del sitio público, «Editar» del Inicio, cerrar el modal) | P3 | S–M |
| 13 | F-15 · Textos de 9–11 px (demos de la landing, cabecera del sitio público) | P3 | S |
| 14 | F-17 · El botón «Agregar» sin «invitado» en el nombre accesible | P3 | S |

## 4. Rendimiento

| # | Fricción | Sev. | Esfuerzo | Nota |
|---|---|---|---|---|
| 15 | F-12 · El panel tarda 2,4–4 s en mostrar contenido; guardados de más de 3 s; confirmación del pago con mediana de 14 s | P2 | M | Primero medirlo en producción (Vercel): el entorno de la auditoría suma latencia |
| 16 | F-04 · ≈177 KB de JavaScript antes de que la landing responda (5,5 s en 3G) | P2 | M | Mejora también el bug 4 |

## 5. Oportunidades de conversión

| # | Oportunidad | Base | Esfuerzo |
|---|---|---|---|
| 17 | F-08 · Decir en la landing cómo se paga y adónde van los regalos | 0 de 64 lo encontraron; 29,7 % abandona buscando | S |
| 18 | Mostrar «qué falta para publicar» en el botón Publicar antes de elegir plan (F-03) | 12 % de abandono en ese punto (modelo) | M |
| 19 | F-09 · Explicar para qué se pide el WhatsApp (o volverlo opcional: decisión de negocio) | 1,3 % de abandono en el alta | S |

## 6. Mejoras opcionales

- **«Regalar» en la lista pública:** que aparezca un regalo en la primera pantalla del celu. Hoy está a 914 px de alto en todos los anchos.
- **Cuenta regresiva del sitio público:** letra más grande para las unidades.
- **Pendientes en el mismo diálogo:** resolver «Configurar cobro» dentro del diálogo de publicar, sin salir.
