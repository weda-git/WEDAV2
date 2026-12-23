# PAY-10 · Devoluciones desde la administración — plan

1. **Migración** (con aprobación): `orders.refund_reason` acepta también `admin`; nueva columna `refund_note TEXT`. `AdminAction` suma `refund`.
2. **Proveedor de pagos** (`src/server/payments.ts`): `refund(order, cfg)`.
   - Mercado Pago: `POST /v1/payments/{provider_ref}/refunds` sin importe (devolución total), con `X-Idempotency-Key: refund-<orderId>`.
   - Proveedor de prueba: responde ok sin red.
3. **Servicio** (`src/server/admin.ts`): `refund(admin, userId, orderId, { ticket, note })`.
   - Valida que la orden sea de esa cuenta y esté `paid`; fuera de 10 días exige `note`.
   - Llama al proveedor fuera de la transacción; si responde ok, en una transacción llama a `markRefunded(orderId, 'admin')` (despublica), guarda la nota y registra la acción.
   - Manda el correo a la pareja.
   - Bloqueado mientras se «entra como».
4. **API** (`src/server/api.ts`): `POST /api/admin/accounts/:userId/orders/:orderId/refund`. `GET` de la ficha suma `orders`.
5. **Pantalla** (`src/routes/admin.$userId.tsx`): sección «Pagos» con la lista y el diálogo «Devolver el pago».
6. **Pruebas**: `src/test/server/admin-refund.test.ts` con Mercado Pago simulado (CA-3 a CA-9).
7. **Documentos**: Blueprint PAY-09/PAY-10 y Términos si cambia algo.
