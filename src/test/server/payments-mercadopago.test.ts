// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any -- cuerpos JSON de la API de Mercado Pago simulada */
import { createHmac } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { draftFor, makeEnv, saveDraft, signUp, fillMissingPayout, type Client, type Env } from './helpers';
import { mpOutcome, mpSignatureValid } from '@/server/payments';
import { planById } from '@/lib/weda/plans';

/* PAY-06: cobro con Mercado Pago Checkout Pro y devoluciones hechas desde Mercado Pago. La API de Mercado Pago se simula con un `fetch` falso:
   nunca se llama a Mercado Pago de verdad. */
const SECRET = 'clave-del-webhook-de-mp';
type FakePayment = { id: string; status: string; external_reference: string; transaction_amount: number; currency_id: string };
const mpPayments = new Map<string, FakePayment>();
const calls: { method: string; path: string; body: any; headers: Record<string, string> }[] = [];

const fakeFetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = new URL(String(input));
  const method = init?.method ?? 'GET';
  const body = init?.body ? JSON.parse(String(init.body)) : undefined;
  calls.push({ method, path: url.pathname, body, headers: init?.headers as Record<string, string> });
  const ok = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { 'content-type': 'application/json' } });
  if (method === 'POST' && url.pathname === '/checkout/preferences') return ok({ id: 'pref-1', init_point: `https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=${body.external_reference}` });
  const pay = /^\/v1\/payments\/([^/]+)$/.exec(url.pathname);
  if (method === 'GET' && pay) { const p = mpPayments.get(pay[1]!); return p ? ok(p) : new Response('{}', { status: 404 }); }
  return new Response('{}', { status: 404 });
}) as typeof fetch;

let env: Env;
beforeAll(async () => { env = await makeEnv({ requirePaidOrder: true, payments: { provider: 'mercadopago', webhookSecret: SECRET, mpAccessToken: 'TEST-token', fetch: fakeFetch } }); });
afterAll(() => env.close());

/** Notificación como la manda Mercado Pago, firmada (o con la firma que se indique). */
function notify(c: Client, paymentId: string, sign = true) {
  const body = JSON.stringify({ action: 'payment.updated', type: 'payment', data: { id: paymentId } });
  const ts = String(Date.now()), rid = `req-${Math.random()}`;
  const v1 = sign ? createHmac('sha256', SECRET).update(`id:${paymentId};request-id:${rid};ts:${ts};`).digest('hex') : 'f'.repeat(64);
  return c.post('/api/webhooks/payments/mercadopago', new TextEncoder().encode(body), { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': rid, 'content-type': 'application/json' });
}
let nextId = 1000;
const pay = (orderId: string, status: string, over: Partial<FakePayment> = {}) => {
  const p: FakePayment = { id: String(nextId++), status, external_reference: orderId, transaction_amount: 0, currency_id: 'ARS', ...over };
  mpPayments.set(p.id, p); return p;
};

async function couple(email: string, first: string, second: string) {
  const c = env.client(); await signUp(c, email);
  await saveDraft(c, draftFor(first, second));
  await fillMissingPayout(c);
  return c;
}
async function paidCouple(email: string, first: string, second: string) {
  const c = await couple(email, first, second);
  const ord = (await c.post('/api/checkout', { planId: 'regalos' })).body;
  const p = pay(ord.id, 'approved', { transaction_amount: ord.amount });
  expect((await notify(env.client(), p.id)).body).toMatchObject({ status: 'paid' });
  return { c, ord, p };
}

describe('Mercado Pago: cobro', () => {
  it('CA-1: crea el cobro por el precio exacto del plan en pesos, ligado a la orden, y manda a pagar a Mercado Pago', async () => {
    const c = await couple('mp-cobro@correo.com', 'Ana', 'Beto');
    calls.length = 0;
    const r = await c.post('/api/checkout', { planId: 'regalos', amount: 1 });
    expect(r.status).toBe(201);
    expect(r.body.checkoutUrl).toMatch(/^https:\/\/www\.mercadopago\.com\.ar\//);
    const pref = calls.find(x => x.path === '/checkout/preferences')!;
    expect(pref.body.items).toEqual([expect.objectContaining({ unit_price: planById('regalos')!.price, currency_id: 'ARS', quantity: 1 })]);
    expect(pref.body.external_reference).toBe(r.body.id);
    expect(pref.body.notification_url).toBe('https://weda.test/api/webhooks/payments/mercadopago');
    expect(pref.body.back_urls.success).toBe(`https://weda.test/panel/pago?orden=${r.body.id}`);
    expect(pref.headers['authorization']).toBe('Bearer TEST-token');
    // CA-10: la respuesta al navegador no trae el token.
    expect(JSON.stringify(r.body)).not.toContain('TEST-token');
  });

  it('CA-2 y CA-3: firma inválida, otro monto u otra moneda no pagan; la válida paga y publica una sola vez', async () => {
    const c = await couple('mp-firma@correo.com', 'Caro', 'Dani');
    const ord = (await c.post('/api/checkout', { planId: 'regalos' })).body;
    const anon = env.client();
    const good = pay(ord.id, 'approved', { transaction_amount: ord.amount });
    expect((await notify(anon, good.id, false)).status).toBe(401);
    const cheap = pay(ord.id, 'approved', { transaction_amount: 1 });
    expect((await notify(anon, cheap.id)).body).toMatchObject({ ignored: true });
    const usd = pay(ord.id, 'approved', { transaction_amount: ord.amount, currency_id: 'USD' });
    expect((await notify(anon, usd.id)).body).toMatchObject({ ignored: true });
    expect((await c.get(`/api/orders/${ord.id}`)).body.status).toBe('pending');
    expect((await notify(anon, good.id)).body).toMatchObject({ duplicate: false, status: 'paid' });
    expect((await notify(anon, good.id)).body).toMatchObject({ duplicate: true });
    // CA-4: con el pago confirmado, el sitio queda publicado con el plan pagado.
    const w = (await c.get('/api/wedding')).body;
    expect(w.publication).toMatchObject({ status: 'live', planId: 'regalos' });
  });

  it('CA-5: un pago pendiente (efectivo) deja la orden pendiente y al aprobarse publica', async () => {
    const c = await couple('mp-efectivo@correo.com', 'Eli', 'Fede');
    const ord = (await c.post('/api/checkout', { planId: 'regalos' })).body;
    const p = pay(ord.id, 'pending', { transaction_amount: ord.amount });
    const anon = env.client();
    expect((await notify(anon, p.id)).body).toMatchObject({ ignored: true, status: 'pending' });
    expect((await c.get(`/api/orders/${ord.id}`)).body.status).toBe('pending');
    p.status = 'approved';
    expect((await notify(anon, p.id)).body).toMatchObject({ status: 'paid' });
    expect((await c.get('/api/wedding')).body.publication.status).toBe('live');
  });

  it('una notificación de un pago de otra orden que no existe no rompe nada', async () => {
    const p = pay('ord-que-no-existe', 'approved', { transaction_amount: 10 });
    expect((await notify(env.client(), p.id)).status).toBe(404);
  });
});

describe('Mercado Pago: devoluciones', () => {
  it('una devolución hecha a mano desde Mercado Pago baja la página, deja la orden devuelta y publicar de nuevo exige pagar', async () => {
    const { c, ord, p } = await paidCouple('mp-arrep@correo.com', 'Gabi', 'Hugo');
    p.status = 'refunded';
    expect((await notify(env.client(), p.id)).body).toMatchObject({ status: 'refunded' });
    expect((await c.get(`/api/orders/${ord.id}`)).body.status).toBe('refunded');
    expect((await c.get('/api/wedding')).body.publication.status).toBe('taken_down');
    expect((await c.get('/api/payments')).body).toEqual({ payments: true, paidPlan: null });
    expect((await c.post('/api/wedding/publish')).body.error).toBe('payment_required');
    const row = await env.svc.db.get<{ refund_reason: string }>('SELECT refund_reason FROM orders WHERE id = ?', ord.id);
    expect(row?.refund_reason).toBe('provider');
    // La misma notificación repetida se reconoce como repetida (igual que un pago repetido) y no cambia nada más.
    expect((await notify(env.client(), p.id)).body).toMatchObject({ duplicate: true });
    expect((await c.get(`/api/orders/${ord.id}`)).body.status).toBe('refunded');
    expect((await c.get('/api/wedding')).body.publication.status).toBe('taken_down');
  });

  it('CA-8: un contracargo desde Mercado Pago también baja la página', async () => {
    const { c, ord, p } = await paidCouple('mp-contra@correo.com', 'Oli', 'Pau');
    p.status = 'charged_back';
    expect((await notify(env.client(), p.id)).body).toMatchObject({ status: 'refunded' });
    expect((await c.get(`/api/orders/${ord.id}`)).body.status).toBe('refunded');
    expect((await c.get('/api/wedding')).body.publication.status).toBe('taken_down');
  });

  it('el panel ya no puede pedir devoluciones automáticas', async () => {
    const { c, ord } = await paidCouple('mp-sinboton@correo.com', 'Kari', 'Lu');
    expect((await c.post('/api/regret')).status).toBe(404);
    expect(calls.some(x => x.path.endsWith('/refunds'))).toBe(false);
    expect((await c.get(`/api/orders/${ord.id}`)).body.status).toBe('paid');
  });
});

describe('Mercado Pago: piezas', () => {
  it('traduce los estados de Mercado Pago', () => {
    expect(['approved', 'rejected', 'cancelled', 'expired', 'refunded', 'charged_back', 'in_process', 'pending', 'authorized'].map(mpOutcome))
      .toEqual(['paid', 'failed', 'cancelled', 'cancelled', 'refunded', 'refunded', 'pending', 'pending', 'pending']);
  });
  it('valida la firma como la documenta Mercado Pago', () => {
    const v1 = createHmac('sha256', 's').update('id:123;request-id:r;ts:9;').digest('hex');
    expect(mpSignatureValid('s', '123', 'r', `ts=9,v1=${v1}`)).toBe(true);
    expect(mpSignatureValid('s', '124', 'r', `ts=9,v1=${v1}`)).toBe(false);
    expect(mpSignatureValid('', '123', 'r', `ts=9,v1=${v1}`)).toBe(false);
    expect(mpSignatureValid('s', '123', 'r', 'v1=abc')).toBe(false);
  });
});
