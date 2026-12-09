# PAY-06 · Cobro real con Mercado Pago — plan

- **Estado:** aprobado (2026-12-09, dueña).
- **Spec:** [spec.md](spec.md)

## Solución técnica
1. **Configuración** (`src/server/config.ts`)
   - `WEDA_PAYMENTS_PROVIDER` acepta `mercadopago`.
   - Variables nuevas, solo del servidor: `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET`. Si falta alguna en producción con `mercadopago`, el servidor no arranca.
   - `requirePaidOrder` queda activo con `mercadopago`.
2. **Adaptador `mercadopago`** (`src/server/payments.ts`)
   - `PaymentProvider` pasa a ser asincrónico (`checkoutUrl` y `verify` devuelven promesas), porque los dos llaman a la API de Mercado Pago. El adaptador de prueba se adapta sin cambiar su lógica.
   - `checkoutUrl`: `POST /checkout/preferences` con un ítem, el título del plan, `unit_price` = monto de la orden, `currency_id: 'ARS'`, `external_reference` = id de la orden, `back_urls` a `/panel/pago?orden=…`, `notification_url` a `/api/webhooks/payments/mercadopago` y `auto_return: 'approved'`. Devuelve `init_point`.
   - `verify`:
     1. valida `x-signature` (HMAC-SHA256 de `id:…;request-id:…;ts:…;` con `MP_WEBHOOK_SECRET`), comparando en tiempo constante;
     2. solo acepta notificaciones de tipo `payment`;
     3. consulta `GET /v1/payments/:id`;
     4. exige que `external_reference` sea una orden existente y que `transaction_amount` y `currency_id` coincidan con la orden.
   - Traducción de estados:
     - `approved` → `paid`
     - `rejected` → `failed`
     - `cancelled` / `expired` → `cancelled`
     - `pending` / `in_process` / `authorized` → se ignora (la orden sigue pendiente)
     - `refunded` / `charged_back` → `refunded`
   - `eventId`: `payment:<id>:<status>`, para que el cambio de `pending` a `approved` del mismo pago no se descarte como repetido.
   - Sin SDK: `fetch` con timeout. No suma dependencias.
3. **Esquema** (migración nueva en `src/server/pg.ts`; **necesita aprobación**)
   - `orders.status` suma `refunded`.
   - Columnas nuevas en `orders`: `refunded_at`, `refund_reason` (`regret` | `provider`).
4. **Servicio** (`src/server/service.ts`)
   - `settlePaymentEvent` acepta pasar de `paid` a `refunded`, y nada más sobre una orden cerrada.
   - Al pasar a `refunded`: despublica y vuelve a pausa con los datos intactos.
   - Nuevo `requestRegret(userId)`: verifica que haya una orden `paid` con `paid_at` de hace 10 días corridos o menos, pide `POST /v1/payments/:id/refunds` y espera la notificación para marcar `refunded`. Si Mercado Pago responde con un reembolso ya aprobado, lo marca en el momento.
   - Evento de embudo `payment_refunded`.
5. **API** (`src/server/api.ts`)
   - `POST /api/orders/regret`, con sesión y con el mismo control de origen que el resto.
   - El webhook existente pasa a `await` el `verify` asincrónico.
6. **Interfaz**
   - **Panel:** en el estado del plan, si está dentro de los 10 días, un enlace «Arrepentirme de la compra» que abre un diálogo de confirmación con el monto y la fecha límite.
   - **Pie del sitio:** enlace «Botón de arrepentimiento» a `/arrepentimiento`, una página con el texto legal (pendiente, PA-4) y el contacto (PA-5).
7. **Pruebas**
   - `payments-mercadopago.test.ts`: la API de Mercado Pago se simula con un `fetch` falso. Cubre CA-1 a CA-8 y CA-10.
   - E2E: el recorrido de `/panel/pago` sigue con el adaptador de prueba.
   - Recorrido manual con las **credenciales de prueba de Mercado Pago** en una Preview de Vercel antes de activarlo en producción.

## Activación (lo hace la dueña)
1. Crear o usar su cuenta de Mercado Pago como vendedora y elegir el plazo de liberación del dinero (PA-2).
2. En Mercado Pago Developers: crear la aplicación (Checkout Pro), copiar el Access Token **de prueba** y configurar el webhook (evento `payment`) con la URL de la Preview. Copiar la clave secreta.
3. Cargar en Vercel, solo en Preview y como **Secret**: `WEDA_PAYMENTS_PROVIDER=mercadopago`, `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET`.
4. Hacer el recorrido completo con una tarjeta de prueba.
5. Con todo bien: repetir los pasos 2 y 3 con las credenciales **de producción** en Production.

## Riesgos
- **Notificación sin firma válida o caída del webhook:** la orden queda pendiente. Mercado Pago reintenta las notificaciones; si la firma es válida pero no se pudo consultar el pago, Weda responde 502 para que reintente. *Pendiente:* que «Revisar de nuevo» en `/panel/pago` consulte el pago a Mercado Pago por `external_reference`.
- **Parejas ya publicadas gratis:** según PA-3. La migración no toca sus publicaciones.
- **Reembolso parcial hecho a mano en Mercado Pago:** se trata como `refunded` solo si es total. Si es parcial, se registra y no se despublica.
