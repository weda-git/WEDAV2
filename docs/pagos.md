# Integración de pagos

Estado al 2026-12-09 (revisado el 2026-12-15). **Hay adaptador de Mercado Pago Checkout Pro (PAY-06), sin activar en producción.** Se activa con `WEDA_PAYMENTS_PROVIDER=mercadopago`, `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET` (Secret en Vercel). Detalle y pasos de activación en [specs/PAY-06-mercado-pago](../specs/PAY-06-mercado-pago/plan.md). Lo que sigue describe la arquitectura común y el adaptador de prueba.

## Qué está implementado y probado

| Pieza | Dónde | Pruebas |
|---|---|---|
| Orden asociada al casamiento (y por él, al usuario), con plan, monto y moneda (ARS) | tabla `orders`; `startCheckout` en `service.ts` | `payments-flow.test.ts` |
| Monto calculado en el servidor (precio del plan, o la diferencia si mejora); el precio que mande el navegador se ignora | `startCheckout` | «el monto lo pone el servidor» |
| Doble clic / recarga / volver atrás: reusa la orden pendiente del mismo plan y monto | `startCheckout` | «un doble clic reusa la orden» |
| Estados inequívocos: `pending`, `paid`, `failed`, `cancelled` y `refunded` (migración 9, PAY-06) | `orders.status` (CHECK) | varios |
| Notificaciones del proveedor verificadas (firma HMAC en el adaptador de prueba) | `POST /api/webhooks/payments/:provider` → `handlePaymentNotification` | «firma inválida no cambia nada» |
| Idempotencia de notificaciones: cada evento se procesa una vez | tabla `payment_events` (PK provider + event_id) | «repetida no se procesa dos veces» |
| Una orden cerrada no cambia por un evento posterior contradictorio | `handlePaymentNotification` | «no despaga» |
| Publicar exige pago confirmado (con proveedor configurado) | `entitledPlan` + `requirePaidOrder` | «sin pago confirmado no se publica» |
| La vuelta del navegador no es prueba de pago | `/panel/pago` consulta `GET /api/orders/:id` | E2E `payments.spec.ts`, «llegar sin pagar sigue pendiente» |
| Recuperar una operación interrumpida | `/panel/pago?orden=` vuelve a consultar; «Revisar de nuevo» | E2E |
| Pago separado de publicación | `/panel/pago`: «Pago confirmado» → «Publicar mi página» (acción aparte) | E2E |
| Trazabilidad casamiento → orden → publicación | `orders.wedding_id`, `payment_events.order_id`, `funnel_events` (`payment_confirmed`, `publication_completed`) | `funnel.test.ts` |
| Sin claves privadas en el frontend; sin datos de tarjeta | El navegador solo recibe la URL del checkout | revisión de código |
| Otra pareja no ve ni completa órdenes ajenas | `orderStatus`, `completeTestPayment` | «otra pareja…» |

## Adaptador de PRUEBA (`WEDA_PAYMENTS_PROVIDER=test`)
- `/pago-de-prueba?orden=…` muestra un aviso grande «PAGO DE PRUEBA · No es un pago real», el monto y tres botones: Aprobar, Rechazar o Cancelar (prueba).
- Los botones llaman a `POST /api/test-payments/:id`. El servidor arma una notificación **firmada** y la procesa por la misma vía que una real.
- Sin `WEDA_PAYMENTS_PROVIDER=test`, esas rutas responden 404.
- **Nunca debe estar activo en producción.**

## Flujo en la interfaz
1. «Publicar» → elegir producto → revisión.
2. Sin el plan pagado: **«Ir a pagar ARS …»**. El servidor crea o reusa la orden, y el navegador va al checkout.
3. El proveedor vuelve a `/panel/pago?orden=…`, que consulta al servidor:
   - **pendiente:** «Esperando la confirmación del pago». Reintenta solo unas veces y tiene «Revisar de nuevo».
   - **pagado:** «Pago confirmado» y el botón «Publicar mi página».
   - **rechazado o cancelado:** un mensaje y «Volver a intentar».
4. **Sin proveedor configurado:** el botón dice «Publicar» y publicar no cobra. Es el comportamiento actual en producción hasta activar Mercado Pago.

## Mercado Pago Checkout Pro (PAY-06, construido y sin activar)
- **Hecho (2026-12-09):** el adaptador `mercadopago` en `src/server/payments.ts`.
  - Crea la preferencia con el monto del servidor y avisa al webhook `/api/webhooks/payments/mercadopago`.
  - Valida la firma `x-signature` y después consulta el pago a la API de Mercado Pago. Controla que coincidan el monto y la moneda.
  - Traduce los estados: `approved` a `paid`; `rejected` a `failed`; `cancelled` o `expired` a `cancelled`; `refunded` o `charged_back` a `refunded`; el resto queda en `pending`.
  - Hace las devoluciones del arrepentimiento (DP-03).
- **Para activarlo:**
  - Cuenta de vendedor y credenciales: `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET`, como Secret en Vercel.
  - `WEDA_PAYMENTS_PROVIDER=mercadopago`.
  - Un recorrido manual con las credenciales de prueba en una preview de Vercel antes de producción.
  - Pasos completos en el [plan de PAY-06](../specs/PAY-06-mercado-pago/plan.md).
- **Pendiente:** la factura y los impuestos (DP-15, con el contador).

## Pruebas
- **Servidor:** `src/test/server/payments-flow.test.ts` (6 pruebas) y `src/test/server/payments-mercadopago.test.ts` (12). Necesitan el Supabase de desarrollo.
- **Navegador:** `e2e/payments.spec.ts`. Necesita un servidor con `WEDA_PAYMENTS_PROVIDER=test` en `WEDA_PAY_URL`; sin esa variable se saltea y lo dice.
