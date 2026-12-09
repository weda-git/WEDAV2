// @vitest-environment node
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { draftFor, makeEnv, PASSWORD, saveDraft, signUp, type Client, type Env } from './helpers';
import { emptyState } from '@/lib/weda/logic';
import type { AppState } from '@/lib/weda/types';

/* PAY-07 (BR-01): sin período de prueba ni pausa (decisión de la dueña, 2026-12-09). Armar es libre y sin plazo; contratar = publicar.
   Reloj controlado con `vi.setSystemTime`: nada depende de esperas reales. Las sesiones duran 30 días: después de saltos largos se vuelve a ingresar. */
const T0 = Date.parse('2026-11-04T12:00:00.000Z');
const DAY = 86_400_000;
afterEach(() => { vi.useRealTimers(); });
const at = (ms: number) => vi.setSystemTime(ms);
const clock = () => { vi.useFakeTimers({ toFake: ['Date'] }); at(T0); };
const put = async (c: Client, draft: AppState) => {
  const w = (await c.get('/api/wedding')).body;
  return c.put('/api/wedding', { baseRevision: w.revision, draft });
};
const access = async (c: Client) => (await c.get('/api/wedding')).body.access;
const login = async (c: Client, email: string) => expect((await c.post('/api/auth/login', { email, password: PASSWORD })).status).toBe(200);

describe('sin período de prueba (sin compuerta de pago)', () => {
  let env: Env;
  beforeAll(async () => { env = await makeEnv(); });
  afterAll(() => env.close());

  it('registrarse y crear la celebración deja el proyecto en borrador, sin fecha de vencimiento', async () => {
    clock();
    const c = env.client();
    const reg = await c.post('/api/auth/register', { email: 'borrador1@correo.com', password: PASSWORD });  // solo correo y clave
    expect(reg.status).toBe(201);
    expect(await access(c)).toEqual({ state: 'draft', plan: null });
    expect((await put(c, draftFor('Ana', 'Luis'))).status).toBe(200);
    expect(await access(c)).toEqual({ state: 'draft', plan: null });
  });

  it('se edita todo (lista, sitio, datos) sin operar invitados ni mesas', async () => {
    clock();
    const c = env.client(); await signUp(c, 'borrador2@correo.com');
    const d = draftFor('Cami', 'Lucas');
    expect((await put(c, { ...d, site: { ...d.site, coverText: 'Nos casamos', dressCode: { ...d.site.dressCode, enabled: true, title: 'Elegante' } } })).status).toBe(200);
    const w = (await c.get('/api/wedding')).body;
    const g = await c.put('/api/wedding', { baseRevision: w.revision, draft: w.draft, guests: { upsert: [{ id: 'inv-t3', first: 'Rosa', last: 'Gómez', status: 'pending', menu: '', groupId: null, source: 'manual' }] } });
    expect([g.status, g.body.error]).toEqual([403, 'feature_requires_plan']);
  });

  it('meses después se sigue guardando, cambiando el cobro y publicando: nada se pausa ni se borra', async () => {
    clock();
    const email = 'sinplazo@correo.com';
    const c = env.client(); await signUp(c, email);
    await saveDraft(c, draftFor('Lara', 'Mateo', { site: { ...draftFor('Lara', 'Mateo').site, coverText: 'Lo que armamos' } }));
    at(T0 + 460 * DAY);                                                // 15 meses después
    const later = env.client(); await login(later, email);
    expect(await access(later)).toEqual({ state: 'draft', plan: null });
    const r = await later.get('/api/wedding');
    expect(r.body.draft.site.coverText).toBe('Lo que armamos');
    expect(r.body.draft.gifts.items).toHaveLength(2);
    expect((await put(later, draftFor('Lara', 'Mateo'))).status).toBe(200);
    const w = (await later.get('/api/wedding')).body;
    const payout = await later.post('/api/wedding/payout', { currentPassword: PASSWORD, baseVersion: w.payout.version, alias: 'nuevo.alias.mp' });
    expect(payout.status).toBe(200);
    const pub = await later.post('/api/wedding/publish');
    expect(pub.status).toBe(200);
  });
});

describe('contratar y publicar en un solo momento (con compuerta y pago de prueba)', () => {
  let env: Env;
  beforeAll(async () => { env = await makeEnv({ requirePaidOrder: true, payments: { provider: 'test', webhookSecret: 'secreto-webhook-de-prueba' } }); });
  afterAll(() => env.close());
  const counts = async () => (await env.svc.db.get('SELECT (SELECT count(*) FROM orders) AS orders, (SELECT count(*) FROM payment_events) AS events'));

  it('CA-10/CA-12/CA-13 · semanas después se contrata Celebración: el pago publica en el momento y la URL queda fija', async () => {
    clock();
    const c = env.client(); await signUp(c, 'contrata@correo.com');
    await saveDraft(c, draftFor('Ema', 'Leo'));
    at(T0 + 20 * DAY);
    const relog = env.client(); await login(relog, 'contrata@correo.com');
    expect((await access(relog)).state).toBe('draft');
    expect((await relog.post('/api/wedding/publish')).body.error).toBe('payment_required');   // con la compuerta, sin pago no se publica
    const ord = await relog.post('/api/checkout', { planId: 'invitacion' });
    expect([ord.status, ord.body.amount]).toEqual([201, 140000]);
    await relog.post(`/api/test-payments/${ord.body.id}`, { outcome: 'paid' });
    const w = (await relog.get('/api/wedding')).body;
    expect(w.access).toMatchObject({ state: 'active', plan: 'invitacion' });
    expect(w.publication).toMatchObject({ status: 'live', planId: 'invitacion', version: 1 });
    expect((await env.client().get(`/api/public/${w.slug}`)).status).toBe(200);
    const again = await relog.post('/api/wedding/publish');            // publicar cambios: misma URL
    expect([again.status, again.body.slug]).toEqual([200, w.slug]);
  });

  it('CA-10 · Regalos cobra 120.000 y al pagar publica solo la lista', async () => {
    clock();
    const c = env.client(); await signUp(c, 'regalos@correo.com');
    await saveDraft(c, draftFor('Ivo', 'Sol', { planId: 'regalos' }));
    const ord = (await c.post('/api/checkout', { planId: 'regalos' })).body;
    expect(ord.amount).toBe(120000);
    await c.post(`/api/test-payments/${ord.id}`, { outcome: 'paid' });
    const w = (await c.get('/api/wedding')).body;
    expect(w.access).toMatchObject({ state: 'active', plan: 'regalos' });
    const pub = (await env.client().get(`/api/public/${w.slug}`)).body;
    expect(pub.site.blocks.rsvp).toBe(false);
    expect(pub.site.blocks.invitation).toBe(false);
  });

  it('F-P1 · con el borrador en Celebración, pagar Regalos deja Regalos como plan del borrador y de lo publicado: la invitación no queda incluida', async () => {
    clock();
    const c = env.client(); await signUp(c, 'regalos-unico@correo.com');
    await saveDraft(c, draftFor('Noa', 'Fede', { planId: 'invitacion' }));
    const ord = (await c.post('/api/checkout', { planId: 'regalos' })).body;
    await c.post(`/api/test-payments/${ord.id}`, { outcome: 'paid' });
    const w = (await c.get('/api/wedding')).body;
    expect(w.access).toMatchObject({ state: 'active', plan: 'regalos' });
    expect([w.publication.planId, w.draft.planId]).toEqual(['regalos', 'regalos']);
    const pub = (await env.client().get(`/api/public/${w.slug}`)).body;
    expect([pub.site.blocks.invitation, pub.site.blocks.rsvp]).toEqual([false, false]);
  });

  it('CA-14 · si la publicación automática falla, la orden queda pagada; no opera; el reintento publica sin cobrar de nuevo', async () => {
    clock();
    const c = env.client(); await signUp(c, 'reintento7@correo.com');
    const d = draftFor('Uma', 'Teo');
    await saveDraft(c, d);
    // Se borran los nombres justo antes de pagar: la publicación automática falla por `incomplete`.
    await saveDraft(c, { ...d, couple: { first: '', second: '' } });
    const ord = (await c.post('/api/checkout', { planId: 'invitacion' })).body;
    const before = (await counts());
    await c.post(`/api/test-payments/${ord.id}`, { outcome: 'paid' });
    expect((await c.get(`/api/orders/${ord.id}`)).body.status).toBe('paid');
    const w = (await c.get('/api/wedding')).body;
    expect(w.access.state).toBe('paid_unpublished');
    expect(w.publication).toBeNull();
    // F-P2: la falla queda registrada solo con su código.
    expect((await env.svc.db.get("SELECT props FROM funnel_events WHERE name = 'publication_failed' ORDER BY id DESC LIMIT 1"))).toEqual({ props: JSON.stringify({ reason: 'incomplete' }) });
    const after = (await counts()) as { orders: number; events: number };
    expect(after.orders).toBe((before as { orders: number }).orders);
    await saveDraft(c, d);
    const r = await c.post('/api/wedding/publish');
    expect([r.status, r.body.planId]).toEqual([200, 'invitacion']);
    expect((await counts())).toEqual(after);                                    // ni orden nueva ni otro evento de pago
    expect((await c.post('/api/checkout', { planId: 'invitacion' })).body.error).toBe('already_paid');
  });

  it('un evento de pago repetido no vuelve a publicar ni cobra', async () => {
    clock();
    const c = env.client(); await signUp(c, 'repetido@correo.com');
    await saveDraft(c, draftFor('Ada', 'Max'));
    const ord = (await c.post('/api/checkout', { planId: 'regalos' })).body;
    await c.post(`/api/test-payments/${ord.id}`, { outcome: 'paid' });
    const v1 = (await c.get('/api/wedding')).body.publication.version;
    expect((await c.post(`/api/test-payments/${ord.id}`, { outcome: 'paid' })).body).toMatchObject({ ignored: true });
    expect((await c.get('/api/wedding')).body.publication.version).toBe(v1);
  });
});
