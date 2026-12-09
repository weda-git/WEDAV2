// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { draftFor, makeEnv, PNG, publishWith, signUp, type Env } from './helpers';

/* SITE-09: con contraseña, sin entrada vigente, el servidor no entrega nada de la celebración (solo los nombres) y no acepta escrituras. */

const rsvp = { people: [{ first: 'Ana', last: 'Paz', attending: true, menu: '' }] };
const contribution = (key: string) => ({ idempotencyKey: `key-${key}-0001`, manageToken: `token-del-invitado-${key}`, giverName: 'Tía Nora', giverEmail: 'nora@correo.com', giverPhone: '5491155554444', message: '', how: 'alias', giftIds: ['g1'], receipt: { data: Buffer.from(PNG).toString('base64') } });

describe('SITE-09 · contraseña del sitio', () => {
  let env: Env;
  beforeAll(async () => { env = await makeEnv(); });
  afterAll(() => env.close());

  async function lockedSite(email: string, password = 'Mesa ocho', names: [string, string] = ['Clara', 'Joaquín']) {
    const o = env.client(); await signUp(o, email);
    const slug = (await publishWith(o, draftFor(...names))).slug as string;
    expect((await o.put('/api/wedding/site-password', { password })).body).toEqual({ sitePassword: true });
    return { o, slug };
  }

  it('CA-6 · sin contraseña, el sitio se ve como siempre', async () => {
    const o = env.client(); await signUp(o, 'abierto@correo.com');
    const slug = (await publishWith(o, draftFor('Sol', 'Juan'))).slug;
    expect((await o.get('/api/wedding/site-password')).body).toEqual({ sitePassword: false });
    const r = await env.client().get(`/api/public/${slug}`);
    expect(r.status).toBe(200);
    expect(r.body.site.names).toBeTruthy();
  });

  it('CA-1 · cerrado: la API pública solo da los nombres; confirmar y regalar → 401', async () => {
    const { slug } = await lockedSite('cerrado@correo.com');
    const anon = env.client();
    const r = await anon.get(`/api/public/${slug}`);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ locked: true, names: expect.stringContaining('Clara') });
    expect(r.body.site).toBeUndefined();
    const v = await anon.post(`/api/public/${slug}/rsvp`, rsvp);
    expect([v.status, v.body.error]).toEqual([401, 'site_locked']);
    const c = await anon.post(`/api/public/${slug}/contributions`, contribution('cerr'));
    expect([c.status, c.body.error]).toEqual([401, 'site_locked']);
  });

  it('CA-2 · la contraseña correcta deja entrar (cookie) y la incorrecta da un error genérico', async () => {
    const { slug } = await lockedSite('entrar@correo.com');
    const g = env.client();
    const bad = await g.post(`/api/public/${slug}/unlock`, { password: 'mesa ocho' });
    expect([bad.status, bad.body.error]).toEqual([401, 'wrong_site_password']);
    expect(bad.headers.getSetCookie()).toEqual([]);
    const ok = await g.post(`/api/public/${slug}/unlock`, { password: 'Mesa ocho' });
    expect(ok.status).toBe(200);
    const set = ok.headers.getSetCookie()[0]!;
    expect(set).toMatch(/^weda_sitio_/);
    expect(set).toContain('HttpOnly');
    expect(set).toContain('SameSite=Lax');
    expect((await g.get(`/api/public/${slug}`)).body.site.names).toContain('Clara');
    expect((await g.post(`/api/public/${slug}/rsvp`, rsvp)).status).toBe(200);
    expect((await g.post(`/api/public/${slug}/contributions`, contribution('ok'))).status).toBe(201);
  });

  it('CA-3 · la contraseña y su hash no aparecen en ninguna respuesta', async () => {
    const { o, slug } = await lockedSite('hash@correo.com', 'Secreto Compartido');
    const g = env.client();
    await g.post(`/api/public/${slug}/unlock`, { password: 'Secreto Compartido' });
    for (const r of [await o.get('/api/wedding'), await o.get('/api/wedding/site-password'), await g.get(`/api/public/${slug}`), await env.client().get(`/api/public/${slug}`)]) {
      const text = JSON.stringify(r.body);
      expect(text).not.toContain('Secreto');
      expect(text).not.toContain('scrypt$');
    }
  });

  it('CA-4 · cambiar o quitar la contraseña invalida las entradas anteriores', async () => {
    const { o, slug } = await lockedSite('cambio@correo.com');
    const g = env.client();
    await g.post(`/api/public/${slug}/unlock`, { password: 'Mesa ocho' });
    expect((await g.get(`/api/public/${slug}`)).body.site).toBeDefined();
    await o.put('/api/wedding/site-password', { password: 'Mesa nueve' });
    expect((await g.get(`/api/public/${slug}`)).body.locked).toBe(true);
    expect((await g.post(`/api/public/${slug}/unlock`, { password: 'Mesa ocho' })).status).toBe(401);
    expect((await g.post(`/api/public/${slug}/unlock`, { password: 'Mesa nueve' })).status).toBe(200);
    await o.put('/api/wedding/site-password', { password: null });
    expect((await env.client().get(`/api/public/${slug}`)).body.site).toBeDefined();
  });

  it('una entrada sirve solo para su sitio', async () => {
    const a = await lockedSite('sitio-a@correo.com');
    const b = await lockedSite('sitio-b@correo.com');
    const g = env.client();
    await g.post(`/api/public/${a.slug}/unlock`, { password: 'Mesa ocho' });
    const token = g.cookie.split('=').slice(1).join('=');
    g.cookie = `weda_sitio_${b.slug}=${token}`;
    expect((await g.get(`/api/public/${b.slug}`)).body.locked).toBe(true);
  });

  it('CA-5 · muchos intentos desde la misma IP → 429', async () => {
    const { slug } = await lockedSite('intentos@correo.com');
    const g = env.client();
    const ip = { 'x-forwarded-for': '203.0.113.9' };
    let last = 0;
    for (let i = 0; i < 31; i++) last = (await g.call('POST', `/api/public/${slug}/unlock`, { password: `mal-${i}` }, ip)).status;
    expect(last).toBe(429);
  });

  it('la búsqueda por nombre no muestra la fecha de un sitio cerrado', async () => {
    await lockedSite('busqueda@correo.com', 'Mesa ocho', ['Renata', 'Bautista']);
    const r = await env.client().get('/api/search?q=Renata%20Bautista');
    expect(r.status).toBe(200);
    expect(r.body.results.length).toBeGreaterThan(0);
    for (const x of r.body.results) expect(x.dateLabel).toBeNull();
  });

  it('la contraseña se valida y solo la cambia la pareja con sesión', async () => {
    const o = env.client(); await signUp(o, 'valida@correo.com');
    expect((await o.put('/api/wedding/site-password', { password: 'abc' })).status).toBe(400);
    expect((await o.put('/api/wedding/site-password', { password: 'x'.repeat(65) })).status).toBe(400);
    expect((await env.client().put('/api/wedding/site-password', { password: 'Mesa ocho' })).status).toBe(401);
  });

  it('un pedido sin el campo no quita la contraseña: solo `null` explícito la quita', async () => {
    const { o, slug } = await lockedSite('sincampo@correo.com', 'Mesa ocho', ['Irene', 'Mateo']);
    const r = await o.put('/api/wedding/site-password', {});
    expect(r.status).toBe(400);
    expect(r.body.error).toBe('invalid_site_password');
    expect((await env.client().get(`/api/public/${slug}`)).body.locked).toBe(true);
    expect((await o.put('/api/wedding/site-password', { password: null })).body).toEqual({ sitePassword: false });
  });

  it('un espacio de más al escribirla no la vuelve incorrecta', async () => {
    const { slug } = await lockedSite('espacio@correo.com', 'Mesa ocho', ['Pilar', 'Ramiro']);
    expect((await env.client().post(`/api/public/${slug}/unlock`, { password: ' Mesa ocho ' })).status).toBe(200);
  });

  it('la contraseña de una pareja no toca el sitio de otra', async () => {
    const a = await lockedSite('pareja-a@correo.com', 'Mesa ocho', ['Elena', 'Gonzalo']);
    const b = env.client(); await signUp(b, 'pareja-b@correo.com');
    const slugB = (await publishWith(b, draftFor('Celeste', 'Hugo'))).slug as string;
    expect((await b.put('/api/wedding/site-password', { password: null })).status).toBe(200);
    expect((await env.client().get(`/api/public/${a.slug}`)).body.locked).toBe(true);
    expect((await a.o.put('/api/wedding/site-password', { password: null })).status).toBe(200);
    expect((await b.get('/api/wedding/site-password')).body).toEqual({ sitePassword: false });
    expect((await env.client().get(`/api/public/${slugB}`)).body.site).toBeTruthy();
  });
});
