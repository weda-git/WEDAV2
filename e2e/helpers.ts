import { expect, test as base, type Page } from '@playwright/test';

/** Cada test falla si la consola del navegador registra errores. */
export const test = base.extend<{ consoleErrors: string[]; uniqueAccounts: void; autoCurrency: boolean; currencyHandler: void }>({
  // GIFT-10 v2: la primera vez que se agrega un regalo, el panel pregunta la moneda de la lista. Los recorridos que no prueban eso
  // eligen «Pesos» solos (como hacían antes, cuando todo era en pesos). La prueba de moneda lo apaga con `test.use({ autoCurrency: false })`.
  autoCurrency: [true, { option: true }],
  currencyHandler: [async ({ page, autoCurrency }, use) => {
    if (autoCurrency) await page.addLocatorHandler(page.getByRole('dialog', { name: '¿En qué moneda armás tu lista?' }), async d => { await d.getByRole('radio', { name: /^Pesos/ }).click(); });
    await use();
  }, { auto: true }],
  // Las cuentas ahora son reales (servidor + base de datos): un mismo correo no se puede registrar dos veces. Cada test recibe un sufijo propio en el
  // correo (lucia@example.com → lucia+<tag>@example.com) al registrarse o ingresar, así los recorridos no chocan entre sí ni con corridas anteriores.
  uniqueAccounts: [async ({ context }, use, testInfo) => {
    const tag = `w${testInfo.workerIndex}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    await context.route('**/api/auth/*', async route => {
      const req = route.request();
      if (req.method() !== 'POST') return route.continue();
      try {
        const body = JSON.parse(req.postData() ?? '{}');
        if (typeof body.email === 'string' && body.email.includes('@')) {
          const [local, domain] = body.email.split('@');
          return route.continue({ postData: JSON.stringify({ ...body, email: `${local}+${tag}@${domain}` }) });
        }
      } catch { /* cuerpo que no es JSON: se deja pasar */ }
      return route.continue();
    });
    await use();
  }, { auto: true }],
  consoleErrors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(e.message));
    await use(errors);
    expect(errors, 'errores de consola').toEqual([]);
  }, { auto: true }],
});
export { expect };

/** Registro (solo interfaz) + datos del casamiento de Lucía y Violeta, sin fecha, sin lugar y sin foto. Recorre las tres pantallas actuales del onboarding
 *  (nombres → fecha y lugar → foto) y termina en /panel. Los tests de onboarding recorren la foto de verdad. */
export async function onboard(page: Page, first = 'Lucía', second = 'Violeta') {
  await page.goto('/crear/cuenta', { waitUntil: 'networkidle' });
  await page.fill('#ac-email', 'lucia@example.com');
  await page.fill('#ac-pass', 'Clave1234');
  await page.getByRole('button', { name: 'Registrarme', exact: true }).click();
  await page.waitForURL(/\/crear$/);
  await fillNamesAndContinue(page, first, second);
  await skipDateAndPlace(page);
  await page.waitForURL(/\/crear\/foto/);
  await page.getByRole('button', { name: 'Omitir por ahora' }).click();
  await page.waitForURL(/\/panel/);
}
/** Paso 1 del onboarding: nombres y «Continuar». Deja la página en /crear/fecha. */
export async function fillNamesAndContinue(page: Page, first = 'Lucía', second = 'Violeta') {
  await page.fill('#on-first', first);
  await page.fill('#on-second', second);
  await page.fill('#on-phone', '11 5555 4444');                         // ONB-06: WhatsApp obligatorio
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForURL(/\/crear\/fecha/);
}
/** Paso 2 (fecha y lugar): la fecha es obligatoria salvo «Todavía no la sabemos» (ONB-06); se tilda y se continúa. Deja la página en /crear/foto. */
export async function skipDateAndPlace(page: Page) {
  await page.getByLabel('Todavía no la sabemos').check();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForURL(/\/crear\/foto/);
}

/** Publica con Celebración por la API (sin compuerta de pago en desarrollo alcanza con publicar) y recarga: operar invitados y mesas
 *  exige Celebración publicada y vigente (BR-62, PAY-01). Usar después de `onboard`. */
export async function publishCelebration(page: Page) {
  await expect.poll(async () => (await (await page.request.get('/api/wedding')).json()).draft.couple.first, { timeout: 15_000 }).not.toBe('');
  const w = await (await page.request.get('/api/wedding')).json();
  expect((await page.request.put('/api/wedding', { data: { baseRevision: w.revision, draft: { ...w.draft, planId: 'invitacion' } } })).status()).toBe(200);
  // Publicar una lista de regalos exige la cuenta de cada moneda que muestra (2026-11-29): si falta, se carga como la primera vez (sin clave).
  if (w.draft.gifts.items.length) {
    const mode = w.draft.gifts.currency ?? 'ARS';
    for (const currency of (mode === 'both' ? ['ARS', 'USD'] : [mode]) as ('ARS' | 'USD')[]) {
      const p = currency === 'USD' ? w.payoutUsd : w.payout;
      if (p?.alias) continue;
      expect((await page.request.post('/api/wedding/payout', { data: { currency, baseVersion: p?.version ?? 0, alias: currency === 'USD' ? 'pareja.dolares' : 'pareja.pesos', bank: '', cbu: '' } })).status()).toBe(200);
    }
  }
  const r = await page.request.post('/api/wedding/publish');
  expect(r.status()).toBe(200);
  await page.reload({ waitUntil: 'networkidle' });
  return (await r.json()).slug as string;                                  // el slug real (con cuentas únicas puede llevar sufijo)
}

export const nav = (page: Page, name: string) => page.getByRole('navigation', { name: 'Secciones del panel' }).getByRole('link', { name });
export const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('weda-app') ?? '{}'));
/** El iframe de la vista previa (el pop-up «Vista previa»). En «Tu página» hay además la ventana en vivo (`.lc-frame`), por eso no alcanza con `iframe`. */
export const previewFrame = (page: Page) => page.getByRole('dialog').frameLocator('iframe');
/** Texto de la página pública que muestra la vista previa (puede estar en mayúsculas por estilo). */
export const previewText = (page: Page) => previewFrame(page).locator('body').innerText();

/** PNG de 1×1 px: alcanza para probar la carga de una foto. */
export const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

/** La cabecera del panel abre la vista previa en un pop-up (formato web en compu, celular en el celular). */
export async function openPreview(page: Page) {
  await page.getByRole('button', { name: 'Vista previa', exact: true }).first().click();
  await expect(page.getByRole('dialog').locator('iframe')).toBeVisible();
}
export async function closePreview(page: Page) {
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
