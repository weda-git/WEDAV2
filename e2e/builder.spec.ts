import type { Page } from '@playwright/test';
import { expect, nav, onboard, stored, test } from './helpers';

/* Constructor «Tu sitio» en el celular. Desde el 2026-12-02 cada sección se despliega en su lugar, debajo de su fila (acordeón): no hay barra
   fija ni pantalla aparte; se cierra con «Listo» o tocando la fila otra vez. Estas pruebas miden posiciones reales en pantalla. */

const row = (page: Page, name: RegExp) => page.getByRole('button', { name });
const inline = (page: Page) => page.locator('.ed-inline');
const done = (page: Page) => inline(page).getByRole('button', { name: 'Listo', exact: true });

/** ¿El elemento está dentro de la pantalla visible? */
async function onScreen(page: Page, loc: ReturnType<Page['locator']>) {
  const b = await loc.boundingBox();
  const vh = page.viewportSize()!.height;
  return !!b && b.y >= 0 && b.y + b.height <= vh;
}

test.describe('Constructor en el celular: secciones que se despliegan en su lugar', () => {
  test.beforeEach(async ({ page }) => {
    await onboard(page);
    await nav(page, 'Tu sitio').click();
    await expect(page.getByRole('heading', { name: 'Tus secciones', exact: true })).toBeVisible();
  });

  test('una sección se abre debajo de su fila, «Listo» está al pie y la cierra sin salir de la lista', async ({ page }) => {
    await row(page, /^Editar Eventos/).click();
    await expect(row(page, /^Editar Eventos/)).toHaveAttribute('aria-expanded', 'true');
    await expect(inline(page)).toHaveCount(1);
    // El formulario queda debajo de su fila.
    await expect(page.locator('.ed-list li').filter({ has: row(page, /^Editar Eventos/) }).locator('.ed-inline')).toHaveCount(1);
    await done(page).scrollIntoViewIfNeeded();
    expect(await onScreen(page, done(page))).toBe(true);
    await done(page).click();
    await expect(inline(page)).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Tus secciones', exact: true })).toBeVisible();
    // Tocar la fila otra vez también la cierra.
    await row(page, /^Editar Eventos/).click();
    await expect(inline(page)).toHaveCount(1);
    await row(page, /^Editar Eventos/).click();
    await expect(inline(page)).toHaveCount(0);
  });

  test('editar no prende ni apaga la sección; quitar es una acción aparte, reversible, y no borra lo cargado', async ({ page }) => {
    const rsvpOn = async () => (await stored(page)).site.rsvp.enabled as boolean;
    expect(await rsvpOn()).toBe(true);
    await row(page, /^Editar Confirmación/).click();
    await expect(row(page, /^Editar Confirmación/)).toHaveAttribute('aria-expanded', 'true');
    await done(page).click();
    expect(await rsvpOn()).toBe(true);                         // abrir y cerrar la edición no cambia si se muestra

    // Agregar Texto libre abre su edición; escribir, quitarla y volver a agregarla conserva el texto.
    await page.getByRole('button', { name: 'Agregar Texto libre a tu sitio' }).click();
    await inline(page).getByLabel('Título').fill('Un aviso');
    // «Quitar de tu sitio» es un botón aparte de «Listo»: no se superponen.
    const remove = page.getByRole('button', { name: 'Quitar de tu sitio' });
    const r = (await remove.boundingBox())!, d = (await done(page).boundingBox())!;
    expect(r.x + r.width <= d.x || d.x + d.width <= r.x || r.y + r.height <= d.y || d.y + d.height <= r.y).toBe(true);
    await remove.click();
    await expect(page.getByRole('heading', { name: 'Tus secciones', exact: true })).toBeVisible();
    await expect.poll(async () => (await stored(page)).site.note.enabled).toBe(false);
    await page.getByRole('button', { name: 'Agregar Texto libre a tu sitio' }).click();
    await expect(inline(page).getByLabel('Título')).toHaveValue('Un aviso');
  });

  test('un texto largo se guarda y se ve en la sección abierta, sin scroll lateral', async ({ page }) => {
    await page.getByRole('button', { name: 'Agregar Texto libre a tu sitio' }).click();
    const long = 'Les pedimos llegar temprano porque el camino de tierra se pone difícil de noche. '.repeat(10).trim();
    await inline(page).getByLabel('Mensaje').fill(long);
    await expect.poll(async () => (await stored(page)).site.note.text).toBe(long);
    await expect(row(page, /^Editar Texto libre/)).toHaveAttribute('aria-expanded', 'true');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test('con un campo enfocado (como al pasar de campo con el teclado), el campo queda a la vista', async ({ page }) => {
    await row(page, /^Editar Eventos/).click();
    if ((await page.locator('#sec-ceremonia').getAttribute('aria-expanded')) !== 'true') await page.locator('#sec-ceremonia').click();
    for (const label of ['Nombre del evento', 'Nombre del lugar', 'Dirección']) {
      const field = page.getByLabel(label);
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
    await expect(page.getByRole('heading', { name: 'Tus secciones', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Editar Dress code/ })).toContainText('Completa');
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
      await page.getByRole('button', { name: /^Editar Confirmación/ }).click();
      await done(page).scrollIntoViewIfNeeded();
      const r = (await done(page).boundingBox())!; expect(r.x + r.width).toBeLessThanOrEqual(width); expect(r.height).toBeGreaterThanOrEqual(44);
      await expect(row(page, /^Editar Confirmación/)).toHaveAttribute('aria-expanded', 'true');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }
});
