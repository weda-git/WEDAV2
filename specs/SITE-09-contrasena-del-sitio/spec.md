# SITE-09 · Contraseña del sitio — spec

- **Estado:** aprobada (2026-12-07, la dueña respondió todas las preguntas) · plan escrito
- **Plan:** [plan.md](plan.md)
- **Tamaño:** crítica (privacidad y seguridad: decide quién ve la invitación, la lista de regalos y los datos de cobro)

## Problema
Hoy cualquiera que tenga (o adivine) el enlace `/sitio/<slug>` ve la invitación completa: fechas, lugares, lista de regalos y datos para transferir. Las parejas quieren poder cerrarla con una contraseña que solo tengan sus invitados. Los competidores (Joy, Zola, The Knot, Minted) lo ofrecen. Decisión de la dueña (2026-12-07): «tiene que entrar sí o sí».

## Reglas y decisiones que aplica
| ID | Dónde está | Estado | Qué toma de ahí |
|---|---|---|---|
| SITE-01 | `docs/product-blueprint/01-feature-inventory.md` | Implementada | La invitación pública y su ruta `/sitio/<slug>` |
| GIFT-* | ídem | Implementadas | La lista de regalos pública y los aportes |
| WEDA-SEC-004 | `docs/security-audit/08-findings.md` | Abierta | Los límites de uso en memoria no sirven en serverless: el límite de intentos de contraseña depende de resolverlo |
| WEDA-SEC-006 | ídem | Abierta | La confirmación de asistencia pública; la contraseña reduce, no reemplaza, ese arreglo |

## Decisiones de la funcionalidad (propuestas, a confirmar)
- **Entra en los dos planes** (decidido 2026-12-07, dueña).
- **Cierra todo el sitio** (decidido 2026-12-07, dueña): invitación, lista de regalos, confirmación y aportes.
- **Una sola contraseña por sitio**, compartida por todos los invitados. No hay cuentas ni códigos por invitado.
- **Opcional y apagada por defecto.** La pareja la activa desde el panel del sitio y la puede cambiar o quitar.
- **El servidor es el que cierra.** Sin la contraseña, `GET /api/public/<slug>`, la carga de la página (SSR), la lista de regalos, la confirmación de asistencia y los aportes responden «necesita contraseña», sin datos de la celebración. Nunca se esconde solo con CSS o en el navegador.
- **Lo que se ve sin contraseña** (decidido 2026-12-07, dueña): solo los nombres de la pareja, un campo de contraseña y un botón «Entrar». Sin foto, fecha ni lugar.
- **Guardado:** solo el hash (scrypt de Node, con sal), nunca la contraseña en texto. Va **fuera del borrador**, para que no pueda terminar en el sitio publicado ni en el JSON que baja el panel.
- **Recordar al invitado:** al acertar, una cookie firmada por sitio (`HttpOnly`, `Secure`, `SameSite=Lax`) dura 30 días. Si la pareja cambia la contraseña, las cookies anteriores dejan de valer.
- **Intentos:** el límite de uso actual (en memoria, por IP) y un mensaje de error genérico. El límite compartido llega con WEDA-SEC-004 (decidido 2026-12-07, dueña).
- **Vista previa y panel:** la pareja ve su sitio sin contraseña desde el panel y la vista previa.

## Criterios de aceptación
| # | Criterio | Cómo se verifica |
|---|---|---|
| CA-1 | Con la contraseña activa, sin cookie, la API pública, la página, la lista de regalos, la confirmación y los aportes no devuelven datos de la celebración | Pruebas del servidor (una por ruta) |
| CA-2 | Con la contraseña correcta se entra y se queda adentro al recargar; con una incorrecta, error genérico | Prueba del servidor · recorrido en celular y compu |
| CA-3 | La contraseña nunca se guarda ni viaja en texto fuera del pedido de entrada; el hash no aparece en el borrador, en la respuesta pública ni en el HTML | Prueba del servidor · búsqueda en la respuesta |
| CA-4 | Cambiar la contraseña invalida las entradas anteriores | Prueba del servidor |
| CA-5 | Después de N intentos fallidos desde la misma IP, el límite actual responde 429 | Prueba del servidor |
| CA-6 | Sin contraseña activa, el sitio se comporta exactamente como hoy | Pruebas existentes de `wedding-flow` |
| CA-7 | La pareja la activa, la cambia y la quita desde el panel, y ve su sitio sin pedirla | Recorrido en el panel |

## Fuera de alcance
- Códigos o contraseñas distintas por invitado, y secciones privadas para algunos invitados.
- Enviar la contraseña a los invitados (la pareja la comparte como quiera).
- Ocultar el sitio de los buscadores: ya es `noindex`.

## Preguntas abiertas
1. ~~¿En qué plan entra?~~ → decidido (2026-12-07, dueña): **en los dos planes** (Regalos y Celebración).
2. ~~¿Cierra también la lista de regalos?~~ → decidido (2026-12-07, dueña): **todo el sitio**: invitación, lista de regalos, confirmación de asistencia y aportes.
3. ~~¿Qué muestra la portada?~~ → decidido (2026-12-07, dueña): solo los nombres.
4. ~~Esquema~~ → aprobado (2026-12-07, dueña): columnas nuevas en `weddings` para el hash de la contraseña y su versión, fuera del borrador. La migración va en el plan.
5. ~~Límite de intentos~~ → decidido (2026-12-07, dueña): se larga con el límite actual en memoria y se mejora después, junto con WEDA-SEC-004. Riesgo aceptado: en Vercel el límite se puede esquivar.
6. ~~Registrar DP-32~~ → no hace falta: la dueña decidió todo en la conversación del 2026-12-07.

## Revisión de consistencia
- No contradice el Blueprint: hoy no hay ninguna regla sobre sitios privados.
- Toca la seguridad del flujo público: el revisor de seguridad tiene que pasar antes del merge.

## Verificación al cerrar
`npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, pruebas del servidor contra weda-dev y recorrido en celular y compu (con y sin contraseña, y la pareja desde el panel).
