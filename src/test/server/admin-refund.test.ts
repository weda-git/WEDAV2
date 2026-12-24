// @vitest-environment node
// PAY-10 · Devoluciones desde la administración (specs/PAY-10-devoluciones-desde-admin/spec.md). La API de Mercado Pago se simula con un `fetch`
// falso: nunca se llama a Mercado Pago de verdad.
import { createHmac } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { draftFor, fillMissingPayout, makeEnv, saveDraft, signUp, type Client, type Env } from './helpers';

const ADMIN = 'duena-devoluciones@correo.com';
const SECRET = 'clave-del-webhook-de-mp';
type FakePayment = { id: string; status: string; external_reference: string; transaction_amount: number; currency_id: string };
const mpPayments = new Map<string, FakePayment>();
const refundCalls: { paymentId: string; key: string }[] = [];
/** Qué responde Mercado Pago a la próxima devolución. */
let refundReply: 'approved' | 'pending' | 'error' = 'approved';

const fakeFetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = new URL(String(input));
  const method = init?.method ?? 'GET';
  const body = init?.body ? JSON.parse(String(init.body)) : undefined;
  const ok = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { 'content-type': 'application/json' } });
  if (method === 'POST' && url.pathname === '/checkout/preferences') return ok({ id: 'pref-1', init_point: `https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=${body.external_reference}` });
  const refund = /^\/v1\/payments\/([^/]+)\/refunds$/.exec(url.pathname);
  if (method === 'POST' && refund) {
    refundCalls.push({ paymentId: refund[1]!, key: (init?.headers as Record<string, string>)['x-idempotency-key'] ?? '' });
    if (refundReply === 'error') return new Response(JSON.stringify({ message: 'internal_error' }), { status: 500 });
    if (refundReply === 'approved') { const p = mpPayments.get(refund[1]!); if (p) p.status = 'refunded'; }
    return ok({ id: 1, status: refundReply });
  }
  const pay = /^\/v1\/payments\/([^/]+)$/.exec(url.pathname);
  if (method === 'GET' && pay) { const p = mpPayments.get(pay[1]!); return p ? ok(p) : new Response('{}', { status: 404 }); }
  return new Response('{}', { status: 404 });
}) as typeof fetch;

let env: Env;
let boss: Client;
beforeAll(async () => {
  env = await makeEnv({ adminEmail: ADMIN, requirePaidOrder: true, payments: { provider: 'mercadopago', webhookSecret: SECRET, mpAccessToken: 'TEST-token', fetch: fakeFetch } });
  boss = env.client(); await signUp(boss, ADMIN);
});
afterAll(() => env.close());

function notify(paymentId: string) {
  const body = JSON.stringify({ action: 'payment.updated', type: 'payment', data: { id: paymentId } });
  const ts = String(Date.now()), rid = `req-${Math.random()}`;
  const v1 = createHmac('sha256', SECRET).update(`id:${paymentId};request-id:${rid};ts:${ts};`).digest('hex');
  return env.client().post('/api/webhooks/payments/mercadopago', new TextEncoder().encode(body), { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': rid, 'content-type': 'application/json' });
}
let nextId = 5000;
const idOf = async (email: string) => (await env.svc.accounts.idByEmail(email))!;
const pubStatus = async (userId: string) => (await env.svc.getWedding(userId))?.publication?.status;
const orderRow = async (id: string) => (await env.svc.db.get('SELECT status, refund_reason, refund_note FROM orders WHERE id = ?', id)) as Record<string, unknown>;

/** Una pareja con el plan Regalos pagado (y publicado) por Mercado Pago. */
async function paidCouple(email: string, first: string, second: string) {
  const c = env.client(); await signUp(c, email);
  await saveDraft(c, draftFor(first, second));
  await fillMissingPayout(c);
  const ord = (await c.post('/api/checkout', { planId: 'regalos' })).body;
  const p: FakePayment = { id: String(nextId++), status: 'approved', external_reference: ord.id, transaction_amount: ord.amount, currency_id: 'ARS' };
  mpPayments.set(p.id, p);
  expect((await notify(p.id)).body).toMatchObject({ status: 'paid' });
  const id = await idOf(email);
  expect(await pubStatus(id)).toBe('live');
  return { c, ord, p, id };
}
const refund = (userId: string, orderId: string, body: Record<string, unknown>, who: Client = boss) => who.post(`/api/admin/accounts/${userId}/orders/${orderId}/refund`, body);

describe('PAY-10 · devoluciones desde la administración', () => {
  it('CA-1: la ficha muestra los pagos de la cuenta, con días desde el pago y número de operación', async () => {
    const { id, ord, p } = await paidCouple('pagos-ficha@correo.com', 'Ema', 'Leo');
    const d = (await boss.get(`/api/admin/accounts/${id}`)).body;
    expect(d.orders).toEqual([expect.objectContaining({ id: ord.id, planId: 'regalos', amount: ord.amount, status: 'paid', providerRef: p.id, daysSincePaid: 0, withinRegret: true, refundable: true, refundPending: false })]);
  });

  it('CA-3: dentro de los 10 días devuelve el total con clave de idempotencia, baja el sitio, lo registra y avisa a la pareja', async () => {
    refundReply = 'approved';
    const { id, ord, p } = await paidCouple('pagos-ok@correo.com', 'Ana', 'Tomi');
    expect((await refund(id, ord.id, {})).body).toMatchObject({ error: 'refund_ticket_required' });
    const r = await refund(id, ord.id, { ticket: 'T-001' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ status: 'refunded', order: { status: 'refunded', refundReason: 'regret' } });
    expect(refundCalls.at(-1)).toEqual({ paymentId: p.id, key: `refund-${ord.id}` });
    expect(await orderRow(ord.id)).toMatchObject({ status: 'refunded', refund_reason: 'regret' });
    expect(await pubStatus(id)).toBe('taken_down');
    const actions = (await boss.get(`/api/admin/accounts/${id}`)).body.actions as { action: string; detail: Record<string, unknown> }[];
    expect(actions.find(a => a.action === 'refund')?.detail).toMatchObject({ order: ord.id, ticket: 'T-001', result: 'refunded', outside_regret: false });
    const mail = env.cfg.mail.testOutbox!.filter(m => m.to === 'pagos-ok@correo.com').at(-1);
    expect(mail?.subject).toBe('Te devolvimos el pago de tu plan de Weda');
    expect(mail?.text).toContain('T-001');
  });

  it('CA-4: si Mercado Pago falla no cambia nada, y el reintento usa la misma clave', async () => {
    const { id, ord } = await paidCouple('pagos-falla@correo.com', 'Sol', 'Juan');
    refundReply = 'error';
    const r = await refund(id, ord.id, { ticket: 'T-002' });
    expect(r.status).toBe(502);
    expect(r.body.error).toBe('payment_provider_unavailable');
    expect(await orderRow(ord.id)).toMatchObject({ status: 'paid', refund_reason: null });
    expect(await pubStatus(id)).toBe('live');
    refundReply = 'approved';
    expect((await refund(id, ord.id, { ticket: 'T-002' })).body).toMatchObject({ status: 'refunded' });
    const keys = refundCalls.filter(c => c.key === `refund-${ord.id}`);
    expect(keys).toHaveLength(2);
  });

  it('CA-4 y CA-5: devolución pendiente; la confirma el aviso de Mercado Pago, y un aviso repetido no duplica nada', async () => {
    const { id, ord, p } = await paidCouple('pagos-pendiente@correo.com', 'Flor', 'Nico');
    refundReply = 'pending';
    expect((await refund(id, ord.id, { ticket: 'T-003' })).body).toMatchObject({ status: 'refund_pending', order: { status: 'paid', refundPending: true } });
    expect(await pubStatus(id)).toBe('live');
    p.status = 'refunded';
    expect((await notify(p.id)).body).toMatchObject({ status: 'refunded' });
    expect(await orderRow(ord.id)).toMatchObject({ status: 'refunded', refund_reason: 'regret' });
    expect(await pubStatus(id)).toBe('taken_down');
    expect((await notify(p.id)).body).toMatchObject({ duplicate: true });
    refundReply = 'approved';
  });

  it('CA-5: si la devolución se aprueba en el momento, el aviso posterior de Mercado Pago no cambia nada', async () => {
    refundReply = 'approved';
    const { id, ord, p } = await paidCouple('pagos-aviso@correo.com', 'Lu', 'Fede');
    await refund(id, ord.id, { ticket: 'T-004' });
    const r = (await notify(p.id)).body;
    expect(r.status).toBe('refunded');
    expect(r.duplicate === true || r.ignored === true).toBe(true);
    expect(await orderRow(ord.id)).toMatchObject({ status: 'refunded', refund_reason: 'regret' });
  });

  it('CA-6: fuera de los 10 días exige el motivo y lo guarda', async () => {
    refundReply = 'approved';
    const { id, ord } = await paidCouple('pagos-tarde@correo.com', 'Meli', 'Gus');
    await env.svc.db.run('UPDATE orders SET paid_at = ? WHERE id = ?', new Date(Date.now() - 15 * 86_400_000).toISOString(), ord.id);
    const d = (await boss.get(`/api/admin/accounts/${id}`)).body;
    expect(d.orders[0]).toMatchObject({ daysSincePaid: 15, withinRegret: false, refundable: true });
    expect((await refund(id, ord.id, { ticket: 'T-005' })).body).toMatchObject({ error: 'refund_note_required' });
    expect(await orderRow(ord.id)).toMatchObject({ status: 'paid' });
    expect((await refund(id, ord.id, { ticket: 'T-005', note: 'El sitio no funcionó el día del casamiento' })).body).toMatchObject({ status: 'refunded', order: { refundReason: 'admin', refundNote: 'El sitio no funcionó el día del casamiento' } });
  });

  it('CA-7: una orden pendiente o ya devuelta no se puede devolver', async () => {
    refundReply = 'approved';
    const { id, ord } = await paidCouple('pagos-doble@correo.com', 'Vale', 'Mati');
    await refund(id, ord.id, { ticket: 'T-006' });
    const calls = refundCalls.length;
    expect((await refund(id, ord.id, { ticket: 'T-006' })).body).toMatchObject({ error: 'order_not_refundable' });
    expect(refundCalls.length).toBe(calls);
    const c = env.client(); await signUp(c, 'pagos-pend@correo.com');
    await saveDraft(c, draftFor('Pía', 'Dani')); await fillMissingPayout(c);
    const pending = (await c.post('/api/checkout', { planId: 'regalos' })).body;
    const pid = await idOf('pagos-pend@correo.com');
    expect((await boss.get(`/api/admin/accounts/${pid}`)).body.orders[0]).toMatchObject({ status: 'pending', refundable: false });
    expect((await refund(pid, pending.id, { ticket: 'T-007' })).body).toMatchObject({ error: 'order_not_refundable' });
    expect((await refund(pid, 'ord-que-no-existe', { ticket: 'T-007' })).status).toBe(404);
  });

  it('CA-8: solo la administradora, y nunca «entrando como» la pareja', async () => {
    const { c, id, ord } = await paidCouple('pagos-permiso@correo.com', 'Rocío', 'Iván');
    expect((await refund(id, ord.id, { ticket: 'T-008' }, c)).status).toBe(404);
    expect((await refund(id, ord.id, { ticket: 'T-008' }, env.client())).status).toBe(404);
    expect((await boss.post(`/api/admin/accounts/${id}/impersonate`)).status).toBe(200);
    try {
      expect((await refund(id, ord.id, { ticket: 'T-008' })).status).toBe(403);
      expect(await orderRow(ord.id)).toMatchObject({ status: 'paid' });
    } finally { await boss.post('/api/admin/impersonation/end'); }
  });
});

describe('PAY-10 · CA-9 con el proveedor de prueba', () => {
  let tenv: Env;
  beforeAll(async () => { tenv = await makeEnv({ adminEmail: ADMIN, requirePaidOrder: true, payments: { provider: 'test', webhookSecret: 'secreto-webhook-de-prueba' } }); });
  afterAll(() => tenv.close());

  it('la devolución se simula sin red y baja el sitio', async () => {
    const tboss = tenv.client(); await signUp(tboss, ADMIN);
    const c = tenv.client(); await signUp(c, 'prueba-dev@correo.com');
    await saveDraft(c, draftFor('Caro', 'Pablo')); await fillMissingPayout(c);
    const ord = (await c.post('/api/checkout', { planId: 'regalos' })).body;
    expect((await c.post(`/api/test-payments/${ord.id}`, { outcome: 'paid' })).body).toMatchObject({ status: 'paid' });
    const id = (await tenv.svc.accounts.idByEmail('prueba-dev@correo.com'))!;
    const before = refundCalls.length;
    expect((await tboss.post(`/api/admin/accounts/${id}/orders/${ord.id}/refund`, { ticket: 'T-009' })).body).toMatchObject({ status: 'refunded' });
    expect(refundCalls.length).toBe(before);
    expect((await tenv.svc.getWedding(id))?.publication?.status).toBe('taken_down');
  });
});
