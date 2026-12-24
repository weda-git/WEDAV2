import type { Page } from '@playwright/test';
import { closeSection, expect, nav, onboard, openSection, sheet, stored, test } from './helpers';

/* Constructor «Tu sitio» en el celular. Desde el 2026-12-18 cada sección se edita en su propia hoja, que se abre en el medio; se cierra con
   «Listo», la cruz o Escape. El orden de las secciones es fijo. Estas pruebas miden posiciones reales en pantalla. */

const done = (page: Page) => sheet(page).getByRole('button', { name: 'Listo', exact: true });
const structure = (page: Page) => page.getByRole('heading', { name: 'Tus secciones', exact: true });

/** ¿El elemento está dentro de la pantalla visible? */
async function onScreen(page: Page, loc: ReturnType<Page['locator']>) {
  const b = await loc.boundingBox();
  const vp = page.viewportSize()!;
  return !!b && b.x >= 0 && b.y >= 0 && b.x + b.width <= vp.width && b.y + b.height <= vp.height;
}

test.describe('Constructor en el celular: cada sección en su hoja', () => {
  test.beforeEach(async ({ page }) => {
    await onboard(page);
    await nav(page, 'Tu sitio').click();
    await expect(structure(page)).toBeVisible();
  });

  test('una sección se abre en su hoja, entera en pantalla, con «Listo» a la vista; se cierra con «Listo» o con Escape', async ({ page }) => {
    await openSection(page, 'Eventos');
    await expect(sheet(page)).toHaveAccessibleName('Eventos del día');
    await expect.poll(() => onScreen(page, sheet(page))).toBe(true);   // recién abierta se está animando
    expect(await onScreen(page, done(page))).toBe(true);
    await closeSection(page);
    await expect(structure(page)).toBeVisible();
    await openSection(page, 'Eventos');
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toHaveCount(0);
  });

  test('editar no prende ni apaga la sección; quitar es una acción aparte, reversible, y no borra lo cargado', async ({ page }) => {
    const rsvpOn = async () => (await stored(page)).site.rsvp.enabled as boolean;
    expect(await rsvpOn()).toBe(true);
    await openSection(page, 'Confirmación');
    await closeSection(page);
    expect(await rsvpOn()).toBe(true);                         // abrir y cerrar la edición no cambia si se muestra

    // Agregar Texto libre abre su edición; escribir, quitarla y volver a agregarla conserva el texto.
    await page.getByRole('button', { name: 'Agregar Texto libre a tu sitio' }).click();
    await sheet(page).getByLabel('Título').fill('Un aviso');
    // «Quitar de tu sitio» es un botón aparte de «Listo»: no se superponen.
    const remove = sheet(page).getByRole('button', { name: 'Quitar de tu sitio' });
    await remove.scrollIntoViewIfNeeded();
    const r = (await remove.boundingBox())!, d = (await done(page).boundingBox())!;
    expect(r.x + r.width <= d.x || d.x + d.width <= r.x || r.y + r.height <= d.y || d.y + d.height <= r.y).toBe(true);
    await remove.click();
    await expect(sheet(page)).toHaveCount(0);
    await expect.poll(async () => (await stored(page)).site.note.enabled).toBe(false);
    await page.getByRole('button', { name: 'Agregar Texto libre a tu sitio' }).click();
    await expect(sheet(page).getByLabel('Título')).toHaveValue('Un aviso');
  });

  test('un texto largo se guarda y se ve en la hoja abierta, sin scroll lateral', async ({ page }) => {
    await page.getByRole('button', { name: 'Agregar Texto libre a tu sitio' }).click();
    const long = 'Les pedimos llegar temprano porque el camino de tierra se pone difícil de noche. '.repeat(10).trim();
    await sheet(page).getByLabel('Mensaje').fill(long);
    await expect.poll(async () => (await stored(page)).site.note.text).toBe(long);
    expect(await onScreen(page, done(page))).toBe(true);
    expect(await sheet(page).evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test('con un campo enfocado (como al pasar de campo con el teclado), el campo queda a la vista', async ({ page }) => {
    await openSection(page, 'Eventos');
    for (const label of ['Nombre del evento', 'Nombre del lugar', 'Dirección']) {
      const field = sheet(page).getByLabel(label);
      await field.focus();
      await page.waitForTimeout(250);
      expect(await onScreen(page, field), `«${label}» dentro de la pantalla`).toBe(true);
    }
  });

  test('recargar en medio de la edición conserva lo escrito y vuelve a la estructura', async ({ page }) => {
    await page.getByRole('button', { name: 'Agregar Dress code a tu sitio' }).click();
    await page.getByLabel('Título').fill('Elegante sport');
    await expect.poll(async () => (await stored(page)).site.dressCode.title).toBe('Elegante sport');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(structure(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar Dress code. Elegante sport' })).toBeVisible();   // lista: el estado dice lo cargado
  });

  test('recargar con un guardado en camino no congela el panel: lo que se cambia después también se guarda (2026-11-27)', async ({ page }) => {
    await page.getByRole('button', { name: 'Agregar Dress code a tu sitio' }).click();
    // Se recarga justo cuando sale el guardado al servidor: el navegador corta la respuesta, pero el servidor lo guarda igual.
    const put = page.waitForRequest(r => r.url().endsWith('/api/wedding') && r.method() === 'PUT');
    await page.getByLabel('Título').fill('Elegante sport');
    await put;
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /^Editar Dress code/ }).click();
    await page.getByLabel('Título').fill('Formal');
    await expect.poll(async () => (await (await page.request.get('/api/wedding')).json()).draft.site.dressCode.title, { timeout: 15_000 }).toBe('Formal');
    await expect(page.getByText(/otro dispositivo|otra pestaña/i)).toHaveCount(0);
  });

  for (const width of [320, 360, 430]) {
    test(`a ${width} px: los nombres de las secciones no se cortan, «Listo» entra y no hay scroll lateral`, async ({ page }) => {
      // Sin recargar: el diseño responde al ancho (recargar justo después del alta cortaba a veces un guardado en curso y dejaba un error en consola).
      await page.setViewportSize({ width, height: 760 });
      await page.waitForTimeout(300);
      const cut = await page.locator('.ed-list .ed-item-text strong').evaluateAll(els => els.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent));
      expect(cut).toEqual([]);
      await openSection(page, 'Confirmación');
      await expect.poll(() => onScreen(page, sheet(page))).toBe(true);
      expect(await onScreen(page, done(page))).toBe(true);
      expect((await done(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }
});
