// Pagos: lo que el resto del servidor necesita de un proveedor, sin atarse a uno. Dos adaptadores:
// - «test»: NO cobra. Existe para las pruebas automáticas y para probar el recorrido completo en local.
// - «mercadopago» (PAY-06, 2026-12-09): Mercado Pago Checkout Pro. La pareja paga en la página de Mercado Pago; Weda nunca ve datos de tarjetas.
//
// Reglas que no dependen del proveedor (en service.ts): el monto lo calcula el servidor; solo una notificación verificada marca una orden
// como pagada; cada notificación se procesa una sola vez (payment_events); la vuelta del navegador al panel NO es prueba de pago.
import { createHmac, timingSafeEqual } from 'node:crypto';
import type { ServerConfig } from './config';

/** Cómo terminó un pago según el proveedor. `pending`: todavía no terminó (por ejemplo, efectivo sin acreditar); no cambia la orden. */
export type Outcome = 'paid' | 'failed' | 'cancelled' | 'pending' | 'refunded';
/** Notificación ya verificada: qué evento es (para no procesarlo dos veces), qué orden y cómo terminó. `amount` y `currency`, si el proveedor
 *  los informa, se comparan con la orden: un pago por otro monto o en otra moneda no la paga (CA-2). */
export type VerifiedNotification = { eventId: string; orderId: string; outcome: Outcome; providerRef: string; amount?: number | undefined; currency?: string | undefined };
/** null: la notificación es auténtica pero no es de un pago (por ejemplo, otro tipo de aviso de Mercado Pago). Se responde 200 y no se hace nada. */
export type Verified = VerifiedNotification | null;

export type PaymentProvider = {
  name: string;
  /** Dónde mandar al navegador para pagar esta orden. */
  checkoutUrl(order: { id: string; amount: number; title: string }, cfg: ServerConfig): Promise<string>;
  /** Verifica la autenticidad de la notificación (firma) y la traduce. Lanza `bad_signature` si no es válida. */
  verify(rawBody: string, headers: Headers, cfg: ServerConfig): Promise<Verified>;
  /** Pide la devolución total de un pago (PAY-10). `approved`: ya está devuelto; `pending`: lo confirma una notificación posterior. */
  refund(providerRef: string, idempotencyKey: string, cfg: ServerConfig): Promise<'approved' | 'pending'>;
};

const sign = (secret: string, body: string) => createHmac('sha256', secret).update(body).digest('hex');

/** Adaptador de PRUEBA. Nunca cobra. La página /pago-de-prueba lo dice en grande y solo existe con WEDA_PAYMENTS_PROVIDER=test. */
export const testProvider: PaymentProvider = {
  name: 'test',
  checkoutUrl: async order => `/pago-de-prueba?orden=${encodeURIComponent(order.id)}`,
  async verify(rawBody, headers, cfg) {
    const got = headers.get('x-weda-signature') ?? '';
    const want = sign(cfg.payments.webhookSecret, rawBody);
    if (got.length !== want.length || !timingSafeEqual(Buffer.from(got), Buffer.from(want))) throw new Error('bad_signature');
    const b = JSON.parse(rawBody) as Record<string, unknown>;
    const outcome = b['outcome'];
    if (typeof b['eventId'] !== 'string' || typeof b['orderId'] !== 'string' || (outcome !== 'paid' && outcome !== 'failed' && outcome !== 'cancelled' && outcome !== 'refunded')) throw new Error('bad_payload');
    return { eventId: b['eventId'], orderId: b['orderId'], outcome, providerRef: `test-${b['orderId']}` };
  },
  // La devolución de prueba se aprueba en el momento: no devuelve nada real.
  refund: async () => 'approved',
};

/** Arma una notificación firmada del adaptador de prueba (la usan la página de prueba, vía el servidor, y las pruebas automáticas). */
export function signedTestNotification(cfg: ServerConfig, n: { eventId: string; orderId: string; outcome: Exclude<Outcome, 'pending'> }) {
  const body = JSON.stringify(n);
  return { body, signature: sign(cfg.payments.webhookSecret, body) };
}

/* ------------------------------------------------------------------ Mercado Pago (Checkout Pro) */

const MP_API = 'https://api.mercadopago.com';
const MP_TIMEOUT_MS = 10_000;

/** Llamada a la API de Mercado Pago con el Access Token del servidor. El token nunca sale del servidor ni va a los registros. */
async function mp<T>(cfg: ServerConfig, method: 'GET' | 'POST', path: string, body?: unknown, extra: Record<string, string> = {}): Promise<T> {
  const doFetch = cfg.payments.fetch ?? fetch;
  const res = await doFetch(`${MP_API}${path}`, {
    method,
    headers: { authorization: `Bearer ${cfg.payments.mpAccessToken ?? ''}`, 'content-type': 'application/json', ...extra },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(MP_TIMEOUT_MS),
  });
  if (!res.ok) {
    // El motivo que da Mercado Pago (sin datos del pago ni del token) para poder diagnosticar desde los registros.
    const why = await res.json().then((b: { message?: unknown; error?: unknown }) => [b.error, b.message].filter(x => typeof x === 'string').join(': ').slice(0, 200), () => '');
    throw new Error(`mercadopago_${res.status}${why ? ` (${why})` : ''}`);
  }
  return (await res.json()) as T;
}

/** Estados de un pago de Mercado Pago → estado de la orden. Lo que no está acá (in_process, authorized, in_mediation…) no cambia nada. */
export function mpOutcome(status: string): Outcome {
  switch (status) {
    case 'approved': return 'paid';
    case 'rejected': return 'failed';
    case 'cancelled': case 'expired': return 'cancelled';
    case 'refunded': case 'charged_back': return 'refunded';
    default: return 'pending';
  }
}

/** Firma de Mercado Pago: `x-signature: ts=…,v1=…` con HMAC-SHA256 de `id:<data.id>;request-id:<x-request-id>;ts:<ts>;` y la clave secreta del webhook. */
export function mpSignatureValid(secret: string, dataId: string, requestId: string, header: string): boolean {
  const parts = Object.fromEntries(header.split(',').map(p => p.trim().split('=', 2) as [string, string]));
  const ts = parts['ts'], v1 = parts['v1'];
  if (!ts || !v1 || !secret) return false;
  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  const want = createHmac('sha256', secret).update(`id:${id};request-id:${requestId};ts:${ts};`).digest('hex');
  return v1.length === want.length && timingSafeEqual(Buffer.from(v1), Buffer.from(want));
}

type MpPayment = { id: number | string; status: string; external_reference?: string | null; transaction_amount?: number; currency_id?: string };

export const mercadoPagoProvider: PaymentProvider = {
  name: 'mercadopago',
  async checkoutUrl(order, cfg) {
    const back = `${cfg.publicUrl}/panel/pago?orden=${encodeURIComponent(order.id)}`;
    const pref = await mp<{ init_point: string }>(cfg, 'POST', '/checkout/preferences', {
      items: [{ id: order.id, title: order.title, quantity: 1, unit_price: order.amount, currency_id: 'ARS' }],
      external_reference: order.id,
      back_urls: { success: back, pending: back, failure: back },
      // Mercado Pago solo acepta la vuelta automática con direcciones https (en local no hay).
      ...(cfg.publicUrl.startsWith('https://') ? { auto_return: 'approved' } : {}),
      notification_url: cfg.payments.mpNotificationUrl ?? `${cfg.publicUrl}/api/webhooks/payments/mercadopago`,
      statement_descriptor: 'WEDA',
    }, { 'x-idempotency-key': `pref-${order.id}-${order.amount}` });
    if (!pref.init_point?.startsWith('https://')) throw new Error('mercadopago_bad_preference');
    return pref.init_point;
  },
  async verify(rawBody, headers, cfg) {
    let b: Record<string, unknown>;
    try { b = JSON.parse(rawBody) as Record<string, unknown>; } catch { throw new Error('bad_signature'); }
    const data = (b['data'] ?? {}) as Record<string, unknown>;
    const dataId = data['id'] === undefined || data['id'] === null ? '' : String(data['id']);
    if (!dataId || !mpSignatureValid(cfg.payments.webhookSecret, dataId, headers.get('x-request-id') ?? '', headers.get('x-signature') ?? '')) throw new Error('bad_signature');
    if (b['type'] !== 'payment') return null;
    // No se confía en el cuerpo: el estado, la orden, el monto y la moneda se leen del pago en la API de Mercado Pago.
    const p = await mp<MpPayment>(cfg, 'GET', `/v1/payments/${encodeURIComponent(dataId)}`);
    if (!p.external_reference) return null;
    return { eventId: `payment:${p.id}:${p.status}`, orderId: p.external_reference, outcome: mpOutcome(p.status), providerRef: String(p.id), amount: p.transaction_amount, currency: p.currency_id };
  },
  // Sin importe = devolución total. La clave de idempotencia hace que un reintento no devuelva dos veces.
  async refund(providerRef, idempotencyKey, cfg) {
    const r = await mp<{ status?: string }>(cfg, 'POST', `/v1/payments/${encodeURIComponent(providerRef)}/refunds`, {}, { 'x-idempotency-key': idempotencyKey });
    return r.status === 'approved' ? 'approved' : 'pending';
  },
};

export const providerFor = (cfg: ServerConfig): PaymentProvider | null =>
  cfg.payments.provider === 'test' ? testProvider : cfg.payments.provider === 'mercadopago' ? mercadoPagoProvider : null;
