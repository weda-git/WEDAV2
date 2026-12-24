// @vitest-environment node
// Lo publicado se actualiza solo (decisión de la dueña, 2026-12-18; antes, DASH-04 avisaba «cambios sin publicar»): al guardar algo que ve un
// invitado, el servidor vuelve a publicar en el momento. Si falta un dato obligatorio, la página queda como estaba y se informa qué falta.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { draftFor, makeEnv, saveDraft, setPayout, signUp, type Env } from './helpers';

let env: Env;
beforeEach(async () => { env = await makeEnv(); });
afterEach(() => env.close());

const pendingOf = async (c: ReturnType<Env['client']>) => (await c.get('/api/wedding')).body.publication?.pendingChanges;

describe('cambios sin publicar', () => {
  it('sin publicación no hay nada que comparar', async () => {
    const c = env.client(); await signUp(c, 'sinpub@correo.com');
    expect((await saveDraft(c, draftFor('Ana', 'Leo'))).pendingChanges).toBeNull();
    expect((await c.get('/api/wedding')).body.publication).toBeNull();
  });

  it('guardar algo que se ve en la página lo publica solo, sin aviso', async () => {
    const c = env.client(); await signUp(c, 'pareja@correo.com');
    const base = draftFor('Ana', 'Leo');
    await saveDraft(c, base);
    await c.post('/api/wedding/publish');
    expect(await pendingOf(c)).toBe(false);
    const v1 = (await c.get('/api/wedding')).body.publication.version;

    const same = await saveDraft(c, base); // guardar lo mismo no publica de nuevo
    expect(same.pendingChanges).toBe(false);
    expect(same.publishedVersion).toBeUndefined();

    const edited = { ...base, site: { ...base.site, coverText: 'Nos casamos en la playa' } };
    const r = await saveDraft(c, edited);
    expect(r.pendingChanges).toBe(false);
    expect(r.publishedVersion).toBe(v1 + 1);
    expect(r.publishBlocked).toBeUndefined();
    expect(await pendingOf(c)).toBe(false);
    expect((await env.client().get('/api/public/ana-y-leo')).body.site.coverText).toBe('Nos casamos en la playa');
  });

  it('si falta un dato obligatorio, la página queda como estaba y se dice qué falta', async () => {
    const c = env.client(); await signUp(c, 'sinlugar@correo.com');
    const base = draftFor('Ana', 'Leo');
    await saveDraft(c, base);
    await c.post('/api/wedding/publish');
    const before = (await env.client().get('/api/public/ana-y-leo')).body.site;
    const noPlace = { ...base, site: { ...base.site, coverText: 'Texto nuevo', events: base.site.events.map(e => ({ ...e, name: '', address: '' })) } };
    const r = await saveDraft(c, noPlace);
    expect(r.publishBlocked).toBe('place_required');
    expect(r.pendingChanges).toBe(true);
    expect((await env.client().get('/api/public/ana-y-leo')).body.site.coverText).toBe(before.coverText);
    // Al completar el dato, se publica solo.
    const fixed = await saveDraft(c, { ...noPlace, site: { ...noPlace.site, events: base.site.events } });
    expect(fixed.publishBlocked).toBeUndefined();
    expect((await env.client().get('/api/public/ana-y-leo')).body.site.coverText).toBe('Texto nuevo');
  });

  it('la lista de invitados no publica; cambiar de plan no se publica solo (DP-23)', async () => {
    const c = env.client(); await signUp(c, 'otra@correo.com');
    const base = draftFor('Eva', 'Juan');
    await saveDraft(c, base);
    await c.post('/api/wedding/publish');
    const r = await saveDraft(c, base, { upsert: [{ id: 'inv-1', first: 'Rosa', last: 'Gómez', status: 'confirmed', menu: '', groupId: null, source: 'manual' }] });
    expect(r.pendingChanges).toBe(false);
    expect(r.publishedVersion).toBeUndefined();
    const plan = await saveDraft(c, { ...base, planId: 'regalos' });
    expect(plan.pendingChanges).toBe(true);
    expect(plan.publishBlocked).toBeTruthy();
  });

  it('una página dada de baja no se vuelve a publicar sola', async () => {
    const c = env.client(); await signUp(c, 'baja@correo.com');
    const base = draftFor('Ana', 'Leo');
    await saveDraft(c, base);
    await c.post('/api/wedding/publish');
    await c.post('/api/wedding/unpublish');
    const r = await saveDraft(c, { ...base, site: { ...base.site, coverText: 'Otro texto' } });
    expect(r.publishedVersion).toBeUndefined();
    expect((await c.get('/api/wedding')).body.publication.status).not.toBe('live');
  });

  it('cambiar el alias (con clave) llega solo a la página; un alias que viaje en el borrador no', async () => {
    const c = env.client(); await signUp(c, 'alias@correo.com');
    await saveDraft(c, draftFor('Ana', 'Leo'));
    await setPayout(c, { alias: 'ana.leo.mp' });
    await c.post('/api/wedding/publish');
    expect(await pendingOf(c)).toBe(false);
    const w = (await c.get('/api/wedding')).body;
    const sneaky = await c.put('/api/wedding', { baseRevision: w.revision, draft: { ...w.draft, gifts: { ...w.draft.gifts, alias: 'otro.alias.mp' } } });
    expect(sneaky.body.pendingChanges).toBe(false); // se descarta: no cambia la página
    expect(sneaky.body.publishedVersion).toBeUndefined();
    const r = await setPayout(c, { alias: 'nuevo.alias.mp' });
    expect(r.body.pendingChanges).toBe(false);
    expect(await pendingOf(c)).toBe(false);
    expect(JSON.stringify((await env.client().get('/api/public/ana-y-leo')).body)).toContain('nuevo.alias.mp');
  });

  it('cada pareja actualiza solo su propia página', async () => {
    const a = env.client(), b = env.client();
    await signUp(a, 'a@correo.com'); await signUp(b, 'b@correo.com');
    await saveDraft(a, draftFor('Ana', 'Leo')); await a.post('/api/wedding/publish');
    await saveDraft(b, draftFor('Eva', 'Juan')); await b.post('/api/wedding/publish');
    const vb = (await b.get('/api/wedding')).body.publication.version;
    const base = draftFor('Ana', 'Leo');
    await saveDraft(a, { ...base, site: { ...base.site, coverText: 'Cambio de A' } });
    expect((await env.client().get('/api/public/ana-y-leo')).body.site.coverText).toBe('Cambio de A');
    expect((await b.get('/api/wedding')).body.publication.version).toBe(vb);
  });
});
