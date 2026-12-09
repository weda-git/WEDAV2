# SITE-08 · Mapa de los eventos en la invitación — spec

- **Estado:** aprobada (2026-12-07, la dueña eligió «Mapa interactivo») · en construcción
- **Tamaño:** mediana (integración paga de Google y un dato nuevo por evento)
- **Plan:** [plan.md](plan.md)

## Problema
Cuando la ceremonia y la fiesta son en lugares distintos, el invitado ve cada «Cómo llegar» por separado y no entiende de un vistazo dónde queda cada cosa. Se busca un mapa debajo de los eventos con un pin por momento.

## Reglas y decisiones que aplica
| ID | Dónde está | Estado | Qué toma de ahí |
|---|---|---|---|
| SITE-03 | `docs/product-blueprint/01-feature-inventory.md` | Implementada | La clave de Google (`VITE_GOOGLE_MAPS_KEY`) y el buscador de lugares del panel |
| SITE-01 | ídem | Implementada | La sección de eventos de la invitación (hasta tres momentos) |

## Decisiones de la funcionalidad
- 2026-12-07, dueña: mapa **interactivo** de Google (mover y hacer zoom), no imagen fija ni el mapa gratuito de un solo lugar.
- Un pin por evento con su ícono (alianzas, brindis, salón), en un mapa gris claro que combine con la invitación.
- Sin opción para apagarlo: aparece solo cuando hay clave de Google y al menos un evento con ubicación.

## Criterios de aceptación
| # | Criterio | Cómo se verifica |
|---|---|---|
| CA-1 | Al elegir un lugar con el buscador del panel se guardan sus coordenadas junto al nombre, la dirección y el enlace | Prueba de `store` (lee y conserva `lat`/`lng`) · recorrido en el panel |
| CA-2 | Si la pareja escribe la dirección a mano, las coordenadas viejas se borran | Recorrido en el panel |
| CA-3 | La invitación muestra el mapa debajo de los eventos con un pin por evento que tenga ubicación, y encuadra todos los pines | Recorrido en el navegador (celular y compu) |
| CA-4 | Los eventos guardados antes (sin coordenadas) se ubican a partir de la dirección; si Google no los encuentra, no tienen pin y no se rompe nada | Recorrido |
| CA-5 | Sin clave de Google, o si Google no carga, no aparece el mapa ni un hueco vacío | Recorrido sin clave · pruebas e2e (corren sin clave) |
| CA-6 | Cada pin abre el «Cómo llegar» de ese evento | Recorrido |

## Fuera de alcance
- Elegir el estilo del mapa, mover pines a mano, recorridos entre lugares.
- Mostrar el mapa en la página de regalos.

## Preguntas abiertas
- Costo: cada vista del mapa cuenta como una carga de la Maps JavaScript API (y las ubicaciones calculadas desde la dirección, como pedidos de Geocoding). El precio vigente y la cuota gratuita se confirman en la cuenta de Google Cloud de Weda. No bloquea.
- Privacidad: al ver el mapa, el navegador del invitado se conecta con Google. Sumarlo al texto de privacidad cuando se revise. No bloquea.

## Revisión de consistencia (antes de construir)
- [x] SITE-01 y SITE-03 existen y están implementadas.
- [x] Ningún criterio contradice una regla decidida.
- [x] Lo pendiente (costo, texto de privacidad) no bloquea.
