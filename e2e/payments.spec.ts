import { closePreview, expect, fillRequired, onboard, openPreview, stored, test } from './helpers';

/* Pagos con el proveedor de PRUEBA (nunca cobra). Requiere un servidor con WEDA_PAYMENTS_PROVIDER=test en WEDA_PAY_URL
   (con pagos, publicar exige pago: por eso no usa el mismo servidor que el resto de la suite). Ver payment-integration.md. */
const PAY = process.env['WEDA_PAY_URL'];
test.skip(!PAY, 'Falta WEDA_PAY_URL: un servidor con WEDA_PAYMENTS_PROVIDER=test (ver docs/auditoria-ux-conversion/test-results.md).');
test.use({ baseURL: PAY ?? 'http://127.0.0.1:1' });

type Page = import('@playwright/test').Page;
const top = (page: Page) => page.locator('.pn-top');
/** Abre «Publicar» y llega a la revisión del plan. Si ya se había elegido en esta pestaña, el diálogo abre directo ahí (F-02). */
async function openReview(page: Page, plan: 'Regalos' | 'Celebración') {
  await top(page).getByRole('button', { name: 'Publicar', exact: true }).click();
  const dlg = page.getByRole('dialog');
  const review = dlg.getByRole('heading', { name: `Publicar ${plan}`, exact: true });
  await expect(review.or(dlg.getByRole('heading', { name: '¿Cómo querés publicar?' }))).toBeVisible();
  if (!(await review.isVisible())) await dlg.getByRole('button', { name: `Elegir ${plan}`, exact: true }).click();
  await expect(review).toBeVisible();
  return dlg;
}
/** Arranca la compra de un plan desde el diálogo «Publicar» y deja la página en el checkout de prueba. Devuelve el id de la orden. */
async function checkout(page: Page, plan: 'Regalos' | 'Celebración', price: string) {
  const dlg = await openReview(page, plan);
  await dlg.getByRole('button', { name: `Pagar $${price}`, exact: true }).click();
  await page.waitForURL(/\/pago-de-prueba\?orden=/);
  return new URL(page.url()).searchParams.get('orden')!;
}
/** «Pago confirmado · ¡Felicitaciones!»: el aviso de que quedó publicado. */
async function expectPublished(page: Page) {
  const dlg = page.getByRole('dialog', { name: 'Tu página está publicada' });
  await expect(dlg.getByRole('heading', { name: '¡Felicitaciones!' })).toBeVisible({ timeout: 15_000 });
  await expect(dlg.locator('.pz-done-mark')).toHaveText('Pago confirmado');
  return dlg;
}

test('sin los datos obligatorios no se puede pagar: se dice qué falta y el botón queda apagado', async ({ page }) => {
  await onboard(page, 'Lara', 'Teo');
  const dlg = await openReview(page, 'Celebración');
  const missing = dlg.getByRole('group', { name: 'Antes de publicar' });
  await expect(missing).toContainText('Elegí al menos un regalo para tu lista.');
  await expect(missing).toContainText('Definí la fecha del casamiento.');
  await expect(missing).toContainText('Cargá el lugar de la ceremonia o la fiesta.');
  await expect(dlg.getByRole('button', { name: 'Pagar $140.000', exact: true })).toBeDisabled();
});

test('rechazado no publica ni muestra éxito; aprobado (confirmado por el servidor) publica en el mismo momento (BR-01, PAY-07)', async ({ page }) => {
  test.setTimeout(120_000);
  await onboard(page, 'Paula', 'Quino');
  await fillRequired(page);
  const dlg = await openReview(page, 'Celebración');
  await expect(dlg.getByRole('button', { name: /^Publicar/ })).toHaveCount(0);   // sin pago no hay «Publicar»
  await page.keyboard.press('Escape');
  const orden = await checkout(page, 'Celebración', '140.000');
  await expect(page.getByRole('note')).toContainText('PAGO DE PRUEBA');
  // Rechazado.
  await page.getByRole('button', { name: 'Rechazar (prueba)' }).click();
  await page.waitForURL(/\/panel\/pago\?orden=/);
  await expect(page.getByRole('heading', { name: 'El pago no se aprobó' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '¡Felicitaciones!' })).toHaveCount(0);
  expect((await wedding(page)).publication).toBeNull();
  // Volver al panel no publica nada; reintentar crea otra orden.
  await page.goto('/panel', { waitUntil: 'networkidle' });
  const second = await checkout(page, 'Celebración', '140.000');
  expect(second).not.toBe(orden);
  // Llegar a la vuelta del checkout sin pagar NO es pago: sigue pendiente.
  await page.goto(`/panel/pago?orden=${second}`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'Esperando la confirmación de Mercado Pago' })).toBeVisible();
  // Aprobado: el servidor lo confirma y en ese mismo momento publica; no hay un segundo paso.
  await page.goto(`/pago-de-prueba?orden=${second}`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Aprobar (prueba)' }).click();
  const done = await expectPublished(page);
  await expect(page.getByRole('button', { name: 'Publicar mi página' })).toHaveCount(0);
  await expect(done.getByRole('link', { name: /^Compartir por WhatsApp/ })).toBeVisible();
  await expect(done.getByRole('link', { name: /^Ver mi página/ })).toBeVisible();
  // Cerrar el aviso deja en el Inicio, ya publicado.
  await done.getByRole('button', { name: 'Cerrar' }).click();
  await expect(page).toHaveURL(/\/panel$/);
  await expect(top(page).getByRole('button', { name: 'Publicado', exact: true })).toBeVisible();
});

const wedding = async (page: Page) => (await page.request.get('/api/wedding')).json();
/** Suma un invitado por la API. El panel abierto también guarda: ante un conflicto de revisión se vuelve a leer y se reintenta. */
async function addGuest(page: Page, id: string) {
  for (let i = 0; ; i++) {
    const w = await wedding(page);
    const r = await page.request.put('/api/wedding', { data: { baseRevision: w.revision, draft: w.draft, guests: { upsert: [{ id, first: 'Rosa', last: 'Gómez', status: 'pending', menu: '', groupId: null, source: 'manual' }] } } });
    if (r.status() !== 409 || i === 4) return r;
    await page.waitForTimeout(500);
  }
}

test('Celebración pagada: publica sola, la URL queda disponible y se operan invitados (BR-01, BR-62)', async ({ page }) => {
  test.setTimeout(120_000);
  await onboard(page, 'Rita', 'Gael');
  await fillRequired(page);
  await checkout(page, 'Celebración', '140.000');
  await page.getByRole('button', { name: 'Aprobar (prueba)' }).click();
  await expectPublished(page);
  const w = await wedding(page);
  expect(w.access).toMatchObject({ state: 'active', plan: 'invitacion' });
  // La URL pública responde con la invitación y la confirmación de asistencia.
  const pub = await (await page.request.get(`/api/public/${w.slug}`)).json();
  expect([pub.site.blocks.invitation, pub.site.blocks.rsvp]).toEqual([true, true]);
  const visit = await page.context().newPage();
  await visit.goto(`/sitio/${w.slug}`, { waitUntil: 'networkidle' });
  await expect(visit.getByText('Rita', { exact: false }).first()).toBeVisible();
  await visit.close();
  // Operar: el servidor acepta un invitado.
  const g = await addGuest(page, `inv-e2e-1-${w.slug}`);
  expect(g.status()).toBe(200);
});

test('Regalos pagado: publica solo la lista; el panel no muestra la invitación como incluida (F-P1)', async ({ page }) => {
  test.setTimeout(120_000);
  await onboard(page, 'Inés', 'Bruno');
  await fillRequired(page);
  await checkout(page, 'Regalos', '120.000');
  await page.getByRole('button', { name: 'Aprobar (prueba)' }).click();
  await expectPublished(page);
  const w = await wedding(page);
  expect(w.access).toMatchObject({ state: 'active', plan: 'regalos' });
  const pub = await (await page.request.get(`/api/public/${w.slug}`)).json();
  expect([pub.site.blocks.invitation, pub.site.blocks.rsvp]).toEqual([false, false]);
  // En el panel, el plan es el confirmado por el servidor: la vista previa abre la lista (sin invitación) y el diálogo marca Regalos.
  await page.goto('/panel', { waitUntil: 'networkidle' });
  await expect.poll(async () => (await stored(page)).planId).toBe('regalos');
  await openPreview(page);
  await expect(page.getByRole('dialog').locator('iframe')).toHaveAttribute('src', /\/regalos(\?|$)/);
  await closePreview(page);
  await page.locator('.pn-top').getByRole('button', { name: 'Publicado', exact: true }).click();
  const mine = page.getByRole('dialog', { name: 'Tu publicación' });
  await expect(mine.locator('.pz-manage-data')).toContainText('EstadoPublicado');
  await expect(mine.locator('.pz-manage-data')).toContainText('PlanRegalos');
  await expect(mine.getByRole('button', { name: 'Copiar link' })).toBeVisible();
  // Operar invitados sigue fuera de Regalos.
  const g = await addGuest(page, `inv-e2e-2-${w.slug}`);
  expect([g.status(), (await g.json()).error]).toEqual([403, 'feature_requires_plan']);
});

test('pago cancelado no publica; un evento de pago repetido no vuelve a publicar ni cobra', async ({ page }) => {
  test.setTimeout(120_000);
  await onboard(page, 'Olga', 'Saúl');
  await fillRequired(page);
  const first = await checkout(page, 'Regalos', '120.000');
  expect((await page.request.post(`/api/test-payments/${first}`, { data: { outcome: 'cancelled' } })).status()).toBe(200);
  await page.goto(`/panel/pago?orden=${first}`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'El pago no se completó' })).toBeVisible();
  expect((await wedding(page)).publication).toBeNull();
  // Segunda orden, aprobada dos veces: la repetición se ignora.
  await page.goto('/panel', { waitUntil: 'networkidle' });
  const second = await checkout(page, 'Regalos', '120.000');
  await page.getByRole('button', { name: 'Aprobar (prueba)' }).click();
  await expectPublished(page);
  const v1 = (await wedding(page)).publication.version;
  const again = await page.request.post(`/api/test-payments/${second}`, { data: { outcome: 'paid' } });
  expect(await again.json()).toMatchObject({ ignored: true });
  expect((await wedding(page)).publication.version).toBe(v1);
  const orders = (await (await page.request.get('/api/orders')).json()).orders as { status: string }[];
  expect(orders.map(o => o.status).sort()).toEqual(['cancelled', 'paid']);
});

test('si la publicación automática falla, «Publicar mi página» la recupera sin un segundo cobro (DP-25)', async ({ page }) => {
  test.setTimeout(120_000);
  await onboard(page, 'Vera', 'Iván');
  await fillRequired(page);
  const orden = await checkout(page, 'Celebración', '140.000');
  // Sin nombres, publicar falla: se borran por la API justo antes de aprobar.
  const w = await wedding(page);
  expect((await page.request.put('/api/wedding', { data: { baseRevision: w.revision, draft: { ...w.draft, couple: { first: '', second: '' } } } })).status()).toBe(200);
  await page.reload({ waitUntil: 'networkidle' });                        // el navegador toma la revisión nueva (sin conflicto de guardado)
  await page.getByRole('button', { name: 'Aprobar (prueba)' }).click();
  await expect(page.getByRole('heading', { name: 'Tu pago está confirmado' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Publicar mi página' })).toBeVisible();
  const paused = await wedding(page);
  expect([paused.access.state, paused.publication]).toEqual(['paid_unpublished', null]);
  // Se recuperan los nombres y se reintenta con el mismo pago.
  expect((await page.request.put('/api/wedding', { data: { baseRevision: paused.revision, draft: { ...paused.draft, couple: { first: 'Vera', second: 'Iván' } } } })).status()).toBe(200);
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Publicar mi página' }).click();
  await expectPublished(page);
  const orders = (await (await page.request.get('/api/orders')).json()).orders as { id: string; status: string }[];
  expect(orders.map(o => [o.id, o.status])).toEqual([[orden, 'paid']]);
  expect((await (await page.request.post('/api/checkout', { data: { planId: 'invitacion' } })).json()).error).toBe('already_paid');
});
