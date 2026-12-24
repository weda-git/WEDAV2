# PAY-06 · Cobro real con Mercado Pago y botón de arrepentimiento — spec

- **Estado:** aprobada (2026-12-09, dueña), junto con el cambio de esquema · en construcción
- **Tamaño:** crítica (dinero y esquema de la base)
- **Plan:** [plan.md](plan.md)
- **Incluye:** PAY-06 (cobro real) y PAY-09 (cancelación y reembolso) del inventario.

## Problema
Hoy Weda no cobra: en producción no hay proveedor configurado y cualquier pareja publica gratis. Se busca que la pareja pague su plan con Mercado Pago, que el sitio se publique solo cuando el pago está confirmado, y que pueda arrepentirse dentro de los 10 días y recibir la devolución total.

## Reglas y decisiones que aplica
| ID | Dónde está | Estado | Qué toma de ahí esta funcionalidad |
|---|---|---|---|
| D-01 / BR-13 / D-09 | `00-product-blueprint.md`, `02-business-rules-catalog.md` | DECIDIDO | Dos planes de pago único: Regalos ARS 120.000 y Celebración ARS 140.000 (`plans.ts`) |
| BR-01 / PAY-07 | `02-business-rules-catalog.md`, `specs/PAY-07-…` | DECIDIDO | Al confirmarse el pago, el servidor publica en el mismo momento; si falla, queda `paid_unpublished` |
| BR-63 / BR-64 / BR-65 | `02-business-rules-catalog.md` | DECIDIDO | 14 días de prueba, pausa al vencer sin contratar y permanencia sin vencimiento |
| PAY-04 / PAY-05 | `01-feature-inventory.md` | IMPLEMENTADO (con el adaptador de prueba) | Orden con monto del servidor, notificaciones firmadas e idempotentes |
| D-05 / DP-23 | `03-open-decisions-and-risks.md` | PENDIENTE | No hay cambio de Regalos a Celebración ni cobros adicionales: no se toca |
| DP-15 | `03-open-decisions-and-risks.md` | PARCIAL (2026-12-09) | Proveedor: Mercado Pago Checkout Pro. La factura y los impuestos siguen pendientes |
| DP-03 | `03-open-decisions-and-risks.md` | DECIDIDA (2026-12-09) | Arrepentimiento de 10 días con devolución total; después, sin reembolso; al devolver, se despublica |

## Decisiones de la funcionalidad
- **2026-12-09, dueña:** el cobro es con **Mercado Pago Checkout Pro**. La pareja paga en la página de Mercado Pago y Weda nunca ve datos de tarjetas.
- **2026-12-09, dueña:** hay **botón de arrepentimiento** con devolución total dentro de los **10 días corridos** desde que se confirmó el pago.
- **2026-12-09, dueña (cambio):** el arrepentimiento ya no es automático desde el panel. Se pide por correo desde `/arrepentimiento` (link visible en el pie, como pide la Res. 424/2020); la dueña revisa, responde con un número de trámite en 24 h y devuelve a mano desde Mercado Pago. Weda se entera por la notificación del pago devuelto. Motivo: más control y fricción; además, la devolución por API respondía 401 con las credenciales de prueba.

## Criterios de aceptación
| # | Criterio | Regla | Cómo se verifica |
|---|---|---|---|
| CA-1 | Con `WEDA_PAYMENTS_PROVIDER=mercadopago`, «Ir a pagar» crea un cobro en Mercado Pago por el precio exacto del plan en ARS, ligado a la orden, y lleva a la pareja a pagar ahí | PAY-04, D-01 | Prueba de servidor con la API de Mercado Pago simulada; recorrido con credenciales de prueba |
| CA-2 | Una orden solo pasa a pagada cuando llega una notificación con **firma válida** y, al consultar el pago a la API de Mercado Pago, este está **aprobado**, corresponde a **esa orden** y tiene **el mismo monto y moneda** | PAY-05 | Pruebas: firma inválida, pago de otra orden, monto distinto y moneda distinta no cambian nada |
| CA-3 | Cada notificación se procesa una sola vez, aunque Mercado Pago la repita | PAY-05 | Prueba: dos notificaciones iguales, un solo cambio |
| CA-4 | Con el pago confirmado, el sitio se publica con el plan pagado; la vuelta del navegador desde Mercado Pago no cuenta como pago | BR-01 | Prueba de servidor y E2E de `/panel/pago` |
| CA-5 | Un pago pendiente (por ejemplo, efectivo en Rapipago) deja la orden pendiente; si después se aprueba, se publica en ese momento | PAY-07 | Prueba con `pending` seguido de `approved` |
| CA-6 | *(Cambiada 2026-12-09, dueña)* Dentro de los 10 días del pago, la pareja pide el arrepentimiento escribiendo a hola@weda.app desde la página `/arrepentimiento` (enlazada en el pie). La dueña responde con un número de trámite dentro de las 24 horas y hace la devolución total desde Mercado Pago. Cuando llega la notificación del pago devuelto, la orden pasa a `refunded`, el sitio se despublica y la celebración vuelve a la prueba o a la pausa según su fecha (BR-63, BR-64), con sus datos guardados. El panel no tiene botón de devolución automática | DP-03, BR-64 | Prueba de servidor (devolución desde MP); recorrido con credenciales de prueba |
| CA-7 | Pasados los 10 días no hay devolución; lo decide la dueña al revisar el pedido (ya no hay control automático en el servidor) | DP-03 | Revisión manual |
| CA-8 | Una devolución o un contracargo hechos desde Mercado Pago, aunque no sea desde Weda, también marcan la orden como `refunded` y despublican | DP-03 | Prueba de notificación `refunded` / `charged_back` |
| CA-9 | En el pie del sitio hay un enlace visible **«Botón de arrepentimiento»** que explica cómo pedirlo, también sin iniciar sesión | DP-03 | Recorrido en el navegador |
| CA-10 | Ninguna credencial de Mercado Pago llega al navegador ni a los registros; el adaptador de prueba sigue sin poder activarse en producción | MV-03 | Revisión de código y prueba de configuración |
| CA-11 | Las parejas que ya publicaron gratis antes de activar el cobro siguen publicadas: la migración no toca publicaciones | PAY-02 | Revisión de la migración 9 |

## Fuera de alcance
- Factura electrónica: por ahora se hace a mano desde ARCA (DP-15, factura pendiente).
- Pago con tarjeta para los regalos de los invitados (DP-20: no se promete).
- Cambio de Regalos a Celebración (DP-23) y planes en USD (PAY-11).
- Cuotas sin interés a cargo de Weda: se configura en la cuenta de Mercado Pago, no en el código (ver PA-2).

## Preguntas abiertas
- **PA-1 · Factura** (DP-15, no bloquea el código): con qué figura factura Weda. Por ahora, a mano.
- **PA-2 · Comisión y plazo de Mercado Pago** (no bloquea): con qué plazo de liberación del dinero y si se ofrecen cuotas sin interés. Se elige en la cuenta de Mercado Pago de la dueña.
- **PA-3 · Parejas ya publicadas sin pagar** (resuelta 2026-12-09 al aprobar la spec): siguen publicadas. Se aplica la regla vigente de PAY-02: con el cobro activo, una página publicada sin orden pagada sigue en línea pero no opera, y para publicar cambios hay que contratar.
- **PA-4 · Redacción legal** (no bloquea la construcción, sí la activación): el texto del botón de arrepentimiento y de las condiciones lo revisa un abogado.
- **PA-5 · Arrepentimiento sin cuenta** (no bloquea): la norma pide que se pueda pedir sin registrarse. Propuesta: desde el pie, un formulario o correo a hola@weda.app que resuelve la dueña desde el admin. Se confirma con el abogado.

## Revisión de consistencia (antes de construir)
- [ ] Todos los IDs citados existen y su estado es el indicado.
- [ ] Ningún criterio contradice una regla decidida.
- [x] PA-3 está respondida.
- [x] La dueña aprobó el cambio de esquema del plan (estado `refunded` y columnas de devolución), 2026-12-09.

## Verificación al cerrar
| Criterio | Evidencia |
|---|---|
| CA-1 | `payments-mercadopago.test.ts` «CA-1» (API simulada). Falta el recorrido con credenciales de prueba |
| CA-2, CA-3, CA-4 | `payments-mercadopago.test.ts` «CA-2 y CA-3» |
| CA-5 | `payments-mercadopago.test.ts` «CA-5» |
| CA-6 | `payments-mercadopago.test.ts` «una devolución hecha a mano desde Mercado Pago…» y «el panel ya no puede pedir devoluciones automáticas» |
| CA-7 | Sin prueba automática: lo decide la dueña |
| CA-8 | `payments-mercadopago.test.ts` «CA-8» |
| CA-9 | `/arrepentimiento` y enlace en el pie (`site-footer.tsx`). Falta revisarlo en el navegador |
| CA-10 | `payments-mercadopago.test.ts` «CA-1» (sin token en la respuesta) y `config.ts` (obligatorias con `mercadopago`) |
| CA-11 | Migración 9: solo agrega el estado y dos columnas |
