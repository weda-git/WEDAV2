import { closePreview, expect, onboard, publishCelebration, openPreview, previewFrame, stored, test } from './helpers';

const WIDTHS = [320, 360, 390, 430];

for (const w of WIDTHS) {
  test.describe(`Panel · mejora visual (${w} px)`, () => {
    test.use({ viewport: { width: w, height: 844 } });
    test.beforeEach(async ({ page }) => { await onboard(page); });

    test('Regalos: el catálogo no tiene scroll lateral, el botón «En tu lista» y los botones de cada pack entran en su tarjeta', async ({ page }) => {
      await page.goto('/panel/regalos', { waitUntil: 'networkidle' });
      // La vista previa carga los estilos de la página pública: el panel no debe romperse después de abrirla (antes, «En tu lista» se descolocaba).
      await openPreview(page);
      await closePreview(page);
      await page.getByRole('tab', { name: 'Catálogo' }).click();
      const pack = page.getByRole('list', { name: 'Packs de regalos' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Luna de miel' }) });
      await pack.getByRole('button', { name: /^Agregar el pack/ }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Agregaste 8 regalos.' })).toBeVisible();
      const chip = pack.getByText('En tu lista');
      await expect(chip).toBeVisible();
      const m = await pack.evaluate(card => {
        const r = (e: Element) => e.getBoundingClientRect();
        const c = r(card), chipEl = [...card.querySelectorAll('.ab-chip')][0]!, cover = card.querySelector('.ab-photo')!;
        return { chipH: r(chipEl).height, chipTop: r(chipEl).top - r(cover).top, chipLeft: r(chipEl).left - r(cover).left,
          buttonsInside: [...card.querySelectorAll('.ab-add, .ab-more')].every(b => r(b).right <= c.right + 0.5 && r(b).left >= c.left - 0.5), sw: document.documentElement.scrollWidth - innerWidth };
      });
      expect(m.chipH).toBeLessThan(40);                    // una sola línea (no ícono arriba y texto abajo)
      expect(m.chipTop).toBeLessThan(20);                  // arriba a la izquierda de la portada del pack, no sobre el título
      expect(m.chipLeft).toBeLessThan(20);
      expect(m.buttonsInside).toBe(true);                  // «Ver qué incluye» y «Quitar pack» nunca se recortan
      expect(m.sw).toBeLessThanOrEqual(0);
    });

    test('Regalos: «Ver qué incluye» abre una hoja a pantalla casi completa, con nombres en un renglón y scroll propio', async ({ page }) => {
      await page.goto('/panel/regalos', { waitUntil: 'networkidle' });
      await page.getByRole('tab', { name: 'Catálogo' }).click();
      await page.getByRole('button', { name: 'Ver qué incluye el pack Luna de miel' }).click();
      const dlg = page.getByRole('dialog');
      await expect(dlg.getByRole('heading', { name: 'Luna de miel' })).toBeVisible();
      const m = await dlg.evaluate(d => {
        const r = d.getBoundingClientRect(), list = d.querySelector('.ab-minis')!;
        return { x: r.x, bottom: r.bottom, h: r.height, vh: innerHeight, oneLine: [...d.querySelectorAll('.ab-mini-name')].every(n => n.scrollHeight <= n.clientHeight + 1), scrolls: list.scrollHeight >= list.clientHeight };
      });
      expect(m.x).toBe(0);
      expect(Math.round(m.bottom)).toBe(m.vh);
      expect(m.h).toBeGreaterThan(m.vh * 0.8);
      expect(m.oneLine).toBe(true);
      expect(m.scrolls).toBe(true);
      await expect(dlg.getByRole('button', { name: 'Agregar pack' })).toBeInViewport();
    });

    test('Regalos: un pack agregado se marca «En tu lista» y «Mi lista» deja quitarlo pero no editarlo (es del catálogo)', async ({ page }) => {
      await page.goto('/panel/regalos', { waitUntil: 'networkidle' });
      await page.getByRole('tab', { name: 'Catálogo' }).click();
      const pack = page.getByRole('list', { name: 'Packs de regalos' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Luna de miel' }) });
      await pack.getByRole('button', { name: /^Agregar el pack/ }).click();
      await expect(pack.getByText('En tu lista')).toBeVisible();
      await expect(pack.getByRole('button', { name: /^Quitar el pack/ })).toBeVisible();
      await page.getByRole('tab', { name: /Mi lista/ }).click();
      // Los regalos del catálogo no se editan, solo se quitan (pedido de la dueña, 2026-12-03).
      await expect(page.getByRole('button', { name: 'Editar Pasaje luna de miel' })).toHaveCount(0);
      await page.getByRole('button', { name: 'Quitar Pasaje luna de miel' }).click();
      await expect.poll(async () => (await stored(page)).gifts.items.length).toBe(7);
    });
  });
}

test.describe('Panel · invitados, mesas y editor (390 px)', () => {
  test.beforeEach(async ({ page }) => { await onboard(page); });

  test('Invitados: filas compactas, edición en hoja inferior y la hoja entra en pantalla', async ({ page }) => {
    await publishCelebration(page); // operar invitados y mesas exige Celebración publicada (BR-62)
    await page.goto('/panel/invitados', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Agregar invitado' }).first().click();
    await page.getByLabel('Nombre', { exact: true }).fill('Marta');
    await page.getByLabel('Apellido').fill('Sosa');
    await page.getByRole('button', { name: 'Agregar' }).last().click();
    const row = page.getByRole('list', { name: 'Lista de invitados' }).getByRole('listitem').first();
    const h = (await row.boundingBox())!.height;
    expect(h).toBeGreaterThanOrEqual(44);                    // objetivo táctil
    expect(h).toBeLessThanOrEqual(140);                      // tarjeta del invitado: nombre, respuesta, grupo, menú y origen sin ocupar media pantalla
    await expect(page.getByRole('button', { name: 'Editar a Marta Sosa' })).toContainText('Pendiente');
    await page.getByRole('button', { name: 'Editar a Marta Sosa' }).click();
    const sheet = page.locator('.pn-dialog.is-sheet');
    const box = (await sheet.boundingBox())!;
    expect(box.x).toBe(0);
    expect(box.y + box.height).toBeLessThanOrEqual(844 + 1);
    await page.getByRole('dialog').getByLabel('Asistencia').selectOption({ label: 'Confirmado' });
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('button', { name: 'Editar a Marta Sosa' })).toContainText('Confirmado');
    await expect.poll(async () => (await stored(page)).guests[0].status).toBe('confirmed');
  });

  test('Mesas: resumen de lugares, quién queda sin mesa y asignación desde el selector de cada mesa', async ({ page }) => {
    await publishCelebration(page); // operar invitados y mesas exige Celebración publicada (BR-62)
    await page.goto('/panel/invitados', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Agregar invitado' }).first().click();
    await page.getByLabel('Nombre', { exact: true }).fill('Ana');
    await page.getByLabel('Apellido').fill('Paz');
    await page.getByRole('button', { name: 'Agregar' }).last().click();
    await page.getByRole('button', { name: /^Mesas y grupos/ }).click();
    // «Mesa 1» ya viene de ejemplo: usar mesas no obliga a crear nada.
    const summary = page.getByRole('list', { name: 'Resumen de mesas' });
    const sinMesa = summary.getByRole('listitem').filter({ hasText: 'Sin mesa' });
    const sentados = summary.getByRole('listitem').filter({ hasText: 'Sentados' });
    await expect(sinMesa).toContainText('1');
    await expect(sentados).toContainText('0');
    // Cada mesa es una tarjeta con sus asientos: se sienta y se saca a alguien desde la tarjeta, sin abrir nada.
    const mesa = page.getByRole('article', { name: 'Mesa 1' });
    await expect(mesa).toContainText('0 personas');
    await mesa.getByLabel('Sentar a alguien en Mesa 1').selectOption({ label: 'Ana Paz' });
    await expect(mesa).toContainText('Ana Paz');
    await expect(mesa).toContainText('1 persona');
    await expect(sinMesa).toContainText('0');
    await expect(sentados).toContainText('1');
    await expect.poll(async () => (await stored(page)).guests[0].groupId).not.toBeNull();
    // Sacarla de la mesa vuelve a dejarla sin mesa.
    await mesa.getByRole('button', { name: 'Sacar a Ana Paz de Mesa 1' }).click();
    await expect(sinMesa).toContainText('1');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  test('Editor: la estructura primero, una sección a la vez con su estado, campos sin tapar por la barra inferior y vista previa que se abre y se cierra', async ({ page }) => {
    await page.goto('/panel/sitio', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Tus secciones', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Editar Portada/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Editar Eventos/ })).toBeVisible();
    // Las secciones que no están se ofrecen para agregar, con su propósito.
    await expect(page.getByRole('button', { name: 'Agregar Dress code a tu sitio' })).toBeVisible();
    await page.getByRole('button', { name: /Editar Portada/ }).click();
    await expect(page.getByLabel('Tu nombre')).toBeVisible();
    await page.getByRole('button', { name: 'Listo', exact: true }).click();
    await page.getByRole('button', { name: 'Agregar Dress code a tu sitio' }).click();
    // Solo los campos de la sección elegida.
    await expect(page.getByLabel('Tu nombre')).toHaveCount(0);
    await page.getByLabel('Título').fill('Elegante sport');
    // El campo en edición queda por encima del pie de la hoja («Ver cómo queda» y «Listo»).
    const field = (await page.getByLabel('Título').boundingBox())!;
    const foot = (await page.locator('.ed-sheet-foot').boundingBox())!;
    expect(field.y + field.height).toBeLessThanOrEqual(foot.y);
    await expect.poll(async () => (await stored(page)).site.dressCode.title).toBe('Elegante sport'); // el guardado local es diferido (se vuelca al ocultar o cerrar la pestaña)
    await page.getByRole('button', { name: 'Listo', exact: true }).click();
    // La vista previa es la página real en un pop-up y se cierra con Escape (en el editor ya no hay ventana propia: rediseño 2026-11-25).
    await openPreview(page);
    await expect.poll(() => previewFrame(page).locator('#dresscode').count()).toBe(1);
    // El dress code es un cuadro con foto en la invitación (2026-12-08): el título que eligió la pareja se ve al abrirlo.
    await previewFrame(page).locator('#dresscode').getByRole('button').click();
    await expect(previewFrame(page).getByRole('dialog')).toContainText('Elegante sport');
    await previewFrame(page).getByRole('dialog').press('Escape');
    await expect(previewFrame(page).getByRole('dialog')).toHaveCount(0);
    // El foco quedó dentro de la página embebida, que no le pasa Escape al panel: se cierra con la cruz.
    await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Editar Dress code. Elegante sport' }).click();   // lista: el estado dice lo cargado
    await expect(page.getByLabel('Título')).toHaveValue('Elegante sport');
  });

  test('Diálogos: «Datos del casamiento» deja sus botones a la vista aunque el contenido sea largo', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 640 });
    await page.goto('/panel', { waitUntil: 'networkidle' });
    await page.goto('/panel?editar=datos', { waitUntil: 'networkidle' });
    const save = page.getByRole('dialog').getByRole('button', { name: 'Guardar' });
    const b = (await save.boundingBox())!;
    expect(b.y + b.height).toBeLessThanOrEqual(640);
  });

  test('Regalos: un regalo individual del catálogo se agrega y se quita desde su tarjeta (las categorías ya no son un filtro)', async ({ page }) => {
    await page.goto('/panel/regalos', { waitUntil: 'networkidle' });
    await page.getByRole('tab', { name: 'Catálogo' }).click();
    await page.getByRole('button', { name: 'Regalos individuales' }).click();
    await page.getByRole('button', { name: 'Agregar Excursión en barco a tu lista' }).click();
    await expect(page.getByRole('button', { name: 'Quitar Excursión en barco de tu lista' })).toBeVisible();   // antes: la pregunta de la moneda (la contesta el ayudante)
    await expect.poll(async () => (await stored(page)).gifts.items.map((g: { name: string }) => g.name)).toEqual(['Excursión en barco']);
    await page.getByRole('tab', { name: /Mi lista/ }).click();
    await expect(page.getByRole('heading', { name: 'Excursión en barco' })).toBeVisible();
    await page.getByRole('button', { name: 'Quitar Excursión en barco' }).click();
    await expect.poll(async () => (await stored(page)).gifts.items).toHaveLength(0);
  });

  test('Invitados: se elimina desde la hoja de edición y se puede deshacer', async ({ page }) => {
    await publishCelebration(page); // operar invitados y mesas exige Celebración publicada (BR-62)
    await page.goto('/panel/invitados', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Agregar invitado' }).first().click();
    await page.getByLabel('Nombre', { exact: true }).fill('Lola');
    await page.getByLabel('Apellido').fill('Mora');
    await page.getByRole('button', { name: 'Agregar' }).last().click();
    await page.getByRole('button', { name: 'Editar a Lola Mora' }).click();
    await page.getByRole('button', { name: 'Eliminar invitado' }).click();
    await expect.poll(async () => (await stored(page)).guests).toHaveLength(0);
    await page.getByRole('button', { name: 'Deshacer' }).click();
    await expect.poll(async () => (await stored(page)).guests).toHaveLength(1);
  });

  test('Publicar: dos productos (Regalos y Celebración) con precio y «Ver link», y todos los diálogos son hojas con botones a la vista', async ({ page }) => {
    await page.goto('/panel/vista-previa', { waitUntil: 'networkidle' });
    await page.locator('.pn-top').getByRole('button', { name: 'Publicar', exact: true }).click();
    const dlg = page.getByRole('dialog');
    await expect(dlg.getByRole('heading', { name: '¿Cómo querés publicar?' })).toBeVisible();
    // Los dos planes a la vista (2026-12-09), cada uno con su precio, su botón y «Ver cómo queda».
    for (const [plan, price] of [['Regalos', '120.000'], ['Celebración', '140.000']] as const) {
      const card = dlg.getByRole('article', { name: plan });
      await expect(card).toContainText(price);
      await expect(card.getByRole('button', { name: `Elegir ${plan}`, exact: true })).toBeAttached();
      await expect(card.getByRole('link', { name: /Ver cómo queda con/ })).toBeAttached();
    }
    const box = (await dlg.boundingBox())!;
    expect(box.x).toBe(0);
    expect(Math.round(box.y + box.height)).toBe(844);
    await expect(dlg.getByRole('button', { name: 'Cerrar' })).toBeVisible();
  });
});
