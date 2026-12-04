import { expect, nav, onboard, test } from '../helpers';

/* Constructor «Tu sitio» en compu (1024, 1280 y 1440 px): una sola columna, sin vista previa dentro del editor.
   Desde el 2026-12-02 cada sección se despliega en su lugar, debajo de su fila (acordeón), igual que en el celular:
   no hay barra fija ni pantalla aparte; se cierra con «Listo» o tocando la fila otra vez. */

const inline = (page: import('@playwright/test').Page) => page.locator('.ed-inline');

for (const width of [1024, 1280, 1440]) {
  test.describe(`Constructor en compu a ${width} px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 860 });
      await onboard(page);
      await nav(page, 'Tu sitio').click();
      await expect(page.getByRole('heading', { name: 'Tus secciones', exact: true })).toBeVisible();
    });

    test('una columna legible: secciones con su estado, «Sumá más secciones» y sin scroll lateral', async ({ page }) => {
      await expect(page.locator('.ed-view')).toHaveCount(0);
      const side = (await page.locator('.ed-side').boundingBox())!;
      expect(side.width).toBeGreaterThanOrEqual(600);
      await expect(page.getByRole('button', { name: /^Editar Eventos/ })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Sumá más secciones' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Agregar Dress code a tu sitio' })).toContainText('Dress code');
      await expect(page.getByRole('button', { name: /^Ver la vista previa de tu sitio/ })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });

    test('al editar, la sección se abre debajo de su fila y «Listo» queda a la vista con el formulario largo', async ({ page }) => {
      const eventos = page.getByRole('button', { name: /^Editar Eventos/ });
      await eventos.click();
      await expect(eventos).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('.ed-list li').filter({ has: eventos }).locator('.ed-inline')).toHaveCount(1);
      if ((await page.locator('#sec-ceremonia').getAttribute('aria-expanded')) !== 'true') await page.locator('#sec-ceremonia').click();
      const done = inline(page).getByRole('button', { name: 'Listo', exact: true });
      await done.scrollIntoViewIfNeeded();
      const d = (await done.boundingBox())!;
      expect(d.y).toBeGreaterThanOrEqual(0);
      expect(d.y + d.height).toBeLessThanOrEqual(860);
      await done.click();
      await expect(inline(page)).toHaveCount(0);
      await expect(page.getByRole('heading', { name: 'Tus secciones', exact: true })).toBeVisible();
    });
  });
}

test('pasar de celular a compu con una sección abierta la mantiene abierta', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await onboard(page);
  await nav(page, 'Tu sitio').click();
  const rsvp = page.getByRole('button', { name: /^Editar Confirmación/ });
  await rsvp.click();
  await expect(rsvp).toHaveAttribute('aria-expanded', 'true');
  await page.setViewportSize({ width: 1280, height: 860 });
  await expect(rsvp).toHaveAttribute('aria-expanded', 'true');
  await expect(inline(page)).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(rsvp).toHaveAttribute('aria-expanded', 'true');
  await expect(inline(page)).toHaveCount(1);
});
