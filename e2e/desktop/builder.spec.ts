import { closeSection, expect, nav, onboard, openSection, sheet, test } from '../helpers';

/* Constructor «Tu sitio» en compu (1024, 1280 y 1440 px): una sola columna, sin vista previa dentro del editor.
   Desde el 2026-12-18 cada sección se edita en su propia hoja, centrada en la pantalla. */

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

    test('al editar, la sección se abre en una hoja centrada y entera, con «Listo» a la vista (F-01)', async ({ page }) => {
      await openSection(page, 'Eventos');
      await expect.poll(async () => {
        const b = (await sheet(page).boundingBox())!;
        return Math.abs(b.x + b.width / 2 - width / 2) <= 2 && Math.abs(b.y + b.height / 2 - 430) <= 2 && b.y >= 0 && b.y + b.height <= 860;
      }).toBe(true);
      const d = (await sheet(page).getByRole('button', { name: 'Listo', exact: true }).boundingBox())!;
      expect(d.y).toBeGreaterThanOrEqual(0);
      expect(d.y + d.height).toBeLessThanOrEqual(860);
      await closeSection(page);
      await expect(page.getByRole('heading', { name: 'Tus secciones', exact: true })).toBeVisible();
    });
  });
}

test('pasar de celular a compu con una sección abierta la mantiene abierta', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await onboard(page);
  await nav(page, 'Tu sitio').click();
  await openSection(page, 'Confirmación');
  for (const [width, height] of [[1280, 860], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await expect(sheet(page)).toHaveAccessibleName('Confirmación de asistencia');
  }
});
