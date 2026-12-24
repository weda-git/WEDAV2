import { closePreview, closeSection, expect, nav, navAfterSheet, onboard, openPreview, openSection, previewFrame, previewText, publishCelebration, sheet, stored, test } from './helpers';

test.describe('Recorridos del panel en celular (390 px)', () => {
  test.beforeEach(async ({ page }) => { await onboard(page); });

  test('Flujo 1: Inicio → Regalos → catálogo → pack → revisión, sin perder nada', async ({ page }) => {
    // Inicio: una sola acción principal que lleva a elegir los primeros regalos.
    await page.getByRole('link', { name: 'Armar mi lista' }).click();
    await expect(page).toHaveURL(/\/panel\/regalos/);

    // Las cuatro solapas entran en el ancho de la pantalla (sin scroll lateral).
    const tabs = page.getByRole('tablist', { name: 'Lista de regalos' }).getByRole('tab');
    await expect(tabs).toHaveCount(4);
    for (const box of await tabs.evaluateAll(els => els.map(e => e.getBoundingClientRect().right))) expect(box).toBeLessThanOrEqual(390);

    // Catálogo → pack «Luna de miel»: se agregan sus 8 regalos y el aviso ofrece «Deshacer».
    await page.getByRole('tab', { name: 'Catálogo' }).click();
    const pack = page.getByRole('list', { name: 'Packs de regalos' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Luna de miel' }) });
    await pack.getByRole('button', { name: /^Agregar el pack/ }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Agregaste 8 regalos.' })).toBeVisible();
    await expect(pack.getByText('En tu lista')).toBeVisible();

    await page.getByRole('tab', { name: /Mi lista/ }).click();
    const cards = page.getByRole('list', { name: /Regalos de tu lista/ }).getByRole('listitem');
    await expect(cards).toHaveCount(8);
    await expect(page.getByRole('heading', { name: 'Pasaje luna de miel' })).toBeVisible();

    // Quitar uno actualiza la lista al instante; «Deshacer» lo devuelve.
    await page.getByRole('button', { name: 'Quitar Pasaje luna de miel' }).click();
    await expect(cards).toHaveCount(7);
    await expect(page.getByRole('tab', { name: 'Mi lista (7)' })).toBeVisible();
    await page.getByRole('button', { name: 'Deshacer' }).click();
    await expect(cards).toHaveCount(8);
    await page.getByRole('button', { name: 'Quitar Pasaje luna de miel' }).click();
    await expect(cards).toHaveCount(7);

    // La vista previa desde Regalos abre la página de regalos real, con los datos actuales.
    await openPreview(page);
    await expect.poll(() => previewText(page)).toContain('Noche en hotel boutique');
    expect(await previewText(page)).not.toContain('Pasaje luna de miel');
    await closePreview(page);

    await page.reload({ waitUntil: 'networkidle' });
    expect((await stored(page)).gifts.items).toHaveLength(7);
  });

  test('Flujo 2: Regalos → cobro (opcional) → volver a la lista → continuar sin alias', async ({ page }) => {
    await nav(page, 'Regalos').click();
    await page.getByRole('tab', { name: 'Catálogo' }).click();
    await page.getByRole('list', { name: 'Packs de regalos' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Hogar', exact: true }) }).getByRole('button', { name: /^Agregar el pack/ }).click();
    await page.getByRole('tab', { name: /Mi lista/ }).click();
    // Falta el alias, pero no bloquea: el aviso lo explica y se puede seguir.
    await expect(page.getByRole('region', { name: 'Cargá tu cuenta' })).toBeVisible();   // banner del alias, con 3 regalos o más (2026-11-23)
    await page.getByRole('tab', { name: /Moneda y cobro/ }).click();
    await expect(page.getByRole('region', { name: 'Cuenta en pesos' }).getByText('Falta cargarla')).toBeVisible();

    // Se puede seguir sin completar el cobro.
    await navAfterSheet(page, 'Tu sitio');
    await expect(page.getByRole('heading', { name: 'Tu sitio', exact: true })).toBeVisible();
    await nav(page, 'Regalos').click();

    // La cuenta se carga a la vista en «Moneda y cobro»: «Guardar cuenta» y se confirma (la primera vez no pide la clave).
    await page.getByRole('tab', { name: /Moneda y cobro/ }).click();
    const acc = page.getByRole('region', { name: 'Cuenta en pesos' });
    await acc.getByLabel('Alias').fill('lucia.violeta');
    await acc.getByRole('button', { name: 'Guardar cuenta' }).click();
    await acc.getByRole('button', { name: 'Confirmar', exact: true }).click();
    await expect(page.getByRole('region', { name: 'Cuenta en pesos' }).getByText('Configurada')).toBeVisible();
    await page.getByRole('tab', { name: /Mi lista/ }).click();
    await expect(page.getByRole('list', { name: /Regalos de tu lista/ }).getByRole('listitem')).toHaveCount(8);
    await expect(page.getByRole('region', { name: 'Cargá tu cuenta' })).toHaveCount(0);
    await expect.poll(async () => (await stored(page)).gifts.alias).toBe('lucia.violeta');   // el guardado local es diferido
    await page.reload({ waitUntil: 'networkidle' });
    expect((await stored(page)).gifts.alias).toBe('lucia.violeta');
  });

  test('Flujo 3: Tu página → elegir Eventos → editar → verlo en la vista previa a pantalla completa → volver sin perder datos', async ({ page }) => {
    await nav(page, 'Tu sitio').click();
    // Primero la estructura de la invitación; los campos de una sección aparecen recién al elegirla.
    await expect(page.getByRole('heading', { name: 'Tus secciones', exact: true })).toBeVisible();
    await expect(page.getByLabel('Nombre del lugar')).toHaveCount(0);
    await openSection(page, 'Eventos');
    await page.getByLabel('Nombre del evento').fill('Ceremonia');
    await page.getByLabel('Nombre del lugar').fill('Parroquia San Isidro');
    await page.getByLabel('Dirección').fill('Calle 123, Ciudad');
    await expect(page.locator('#sec-ceremonia')).toContainText('Ceremonia');

    await closeSection(page);

    // La vista previa abre la página real en un pop-up con salida clara y refleja lo escrito.
    await openPreview(page);
    await expect.poll(() => previewText(page)).toContain('Parroquia San Isidro');
    await closePreview(page);
    await openSection(page, 'Eventos');
    await expect(page.getByLabel('Nombre del lugar')).toHaveValue('Parroquia San Isidro');
    await page.reload({ waitUntil: 'networkidle' });
    expect((await stored(page)).site.events[0].name).toBe('Parroquia San Isidro');
  });

  test('Flujo 4: quitar y volver a agregar una sección se refleja en la vista previa, sin perder lo cargado', async ({ page }) => {
    await nav(page, 'Tu sitio').click();
    const inPreview = async () => { await openPreview(page); await previewFrame(page).locator('.iv-cover-img').waitFor(); const n = await previewFrame(page).locator('#confirmar').count(); await closePreview(page); return n; };
    await expect.poll(inPreview).toBe(1);
    await openSection(page, 'Confirmación');
    await sheet(page).getByRole('button', { name: 'Quitar de tu sitio' }).click();
    await expect(sheet(page)).toHaveCount(0);
    // Pasa a «Para agregar» (reversible) y la página ya no la muestra.
    await expect(page.getByRole('button', { name: 'Agregar Confirmación a tu sitio' })).toBeVisible();
    await expect.poll(inPreview).toBe(0);
    await page.getByRole('button', { name: 'Agregar Confirmación a tu sitio' }).click();
    // Al sumarla se abre su hoja.
    await expect(sheet(page)).toHaveAccessibleName('Confirmación de asistencia');
    await closeSection(page);
    await expect.poll(inPreview).toBe(1);
  });

  test('Flujo 4b: el orden de las secciones es el de Weda: no hay controles para cambiarlo (SITE-02)', async ({ page }) => {
    await nav(page, 'Tu sitio').click();
    await page.getByRole('button', { name: 'Agregar Dress code a tu sitio' }).click();
    await page.getByLabel('Título').fill('Elegante sport');
    await closeSection(page);
    await expect(page.getByRole('button', { name: /^(Ordenar|Subir|Bajar)/ })).toHaveCount(0);
    await openPreview(page);
    await previewFrame(page).locator('.iv-cover-img').waitFor();
    await expect.poll(() => previewFrame(page).locator('#confirmar, #dresscode').evaluateAll(els => els.map(e => e.id))).toEqual(['confirmar', 'dresscode']);
    await closePreview(page);
  });

  test('Flujo 4c: dirección corta con «Cómo llegar» a Maps, dress code con colores propios, texto libre y acceso a regalos', async ({ page }) => {
    // Los colores de fábrica están vacíos desde el 2026-12-09 y el editor no tiene cómo sumar uno: se parte de un borrador que ya tiene cuatro.
    await expect.poll(async () => (await (await page.request.get('/api/wedding')).json()).draft.couple.first, { timeout: 15_000 }).not.toBe('');
    const w = await (await page.request.get('/api/wedding')).json();
    const colors = ['#6b7a5e', '#c9a58b', '#3f4a5a', '#d9cdb8'].map(color => ({ name: '', color }));
    expect((await page.request.put('/api/wedding', { data: { baseRevision: w.revision, draft: { ...w.draft, site: { ...w.draft.site, dressCode: { ...w.draft.site.dressCode, colors } } } } })).status()).toBe(200);
    await page.goto('/panel/regalos', { waitUntil: 'networkidle' });
    await page.getByRole('tab', { name: 'Catálogo' }).click();
    await page.getByRole('list', { name: 'Packs de regalos' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Luna de miel' }) }).getByRole('button', { name: /^Agregar el pack/ }).click();
    await navAfterSheet(page, 'Tu sitio');

    // Eventos: la tarjeta muestra solo calle y altura; «Cómo llegar» usa la dirección completa y hay un acceso a Google Maps para fijar el lugar.
    await openSection(page, 'Eventos');
    await page.getByLabel('Nombre del evento').fill('Ceremonia');
    await page.getByLabel('Nombre del lugar').fill('Parroquia San Isidro');
    await page.getByLabel('Dirección').fill('Av. del Libertador 1234, C1425 CABA, Argentina');
    await page.getByLabel('Hora', { exact: true }).selectOption('18:00');
    // Sin clave de Google: sin texto de ayuda sobre la tarjeta ni campo para pegar un enlace; «Cómo llegar» busca nombre + dirección.
    await expect(page.getByText(/En la tarjeta se ve/)).toHaveCount(0);
    await expect(page.getByLabel('Enlace de Google Maps')).toHaveCount(0);
    await closeSection(page);
    // «Probar el enlace» se sacó en el rediseño de «Tu sitio» (2026-11-25): «Cómo llegar» se comprueba en la vista previa.
    await openPreview(page);
    await expect(previewFrame(page).locator('#dia a', { hasText: /Cómo llegar/i }).first()).toHaveAttribute('href', /google\.com\/maps\/search/);
    await closePreview(page);

    // Dress code: círculos de colores que se pueden apagar y cuyo color elige la pareja.
    await page.getByRole('button', { name: 'Agregar Dress code a tu sitio' }).click();
    await page.getByLabel('Título').fill('Elegante sport');
    await page.getByLabel('Color del círculo 1').evaluate((el: HTMLInputElement) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, '#ff6699');
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.getByLabel('Nombre del círculo 1').fill('Rosa');
    await closeSection(page);

    // Texto libre y sección de regalos.
    await page.getByRole('button', { name: 'Agregar Texto libre a tu sitio' }).click();
    await page.getByLabel('Título').fill('Un aviso');
    await sheet(page).getByLabel('Mensaje').fill('Habrá estacionamiento en el lugar.');
    await closeSection(page);
    await openSection(page, 'Regalos');
    await page.getByLabel('Título').fill('Si querés regalarnos algo');
    await page.getByLabel('Texto del botón').fill('Quiero regalar');
    await closeSection(page);
    await expect.poll(async () => (await stored(page)).site.giftsSection.button).toBe('Quiero regalar');

    await page.goto('/sitio/lucia-y-violeta?borrador', { waitUntil: 'networkidle' });
    await expect(page.locator('.iv-agenda-addr').first()).toHaveText('Av. del Libertador 1234');
    expect(decodeURIComponent((await page.locator('.iv-agenda-map').first().getAttribute('href')) ?? '')).toContain('C1425 CABA, Argentina');
    // El dress code es un cuadro que se abre en una ventana (2026-12-08): los círculos están adentro.
    await page.locator('#dresscode').getByRole('button').click();
    await expect(page.getByRole('dialog').locator('.iv-sheet-swatches li')).toHaveCount(4);
    await expect(page.getByRole('dialog').locator('.iv-sheet-swatches i').first()).toHaveCSS('background-color', 'rgb(255, 102, 153)');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('#texto')).toContainText('Habrá estacionamiento en el lugar.');
    await expect(page.locator('#regalos h2')).toHaveText('Si querés regalarnos algo');
    await page.getByRole('link', { name: 'Quiero regalar' }).click();
    await expect(page).toHaveURL(/\/sitio\/lucia-y-violeta\/regalos/);

    // Los círculos se pueden apagar y la página los saca.
    await page.goto('/panel/sitio', { waitUntil: 'networkidle' });
    await openSection(page, 'Dress code');
    await page.getByLabel('Mostrar círculos de colores sugeridos').uncheck();
    await expect.poll(async () => (await stored(page)).site.dressCode.showColors).toBe(false);
    await page.goto('/sitio/lucia-y-violeta?borrador', { waitUntil: 'networkidle' });
    await page.locator('#dresscode').getByRole('button').click();
    await expect(page.getByRole('dialog')).toContainText('Elegante sport');
    await expect(page.locator('.iv-sheet-swatches')).toHaveCount(0);
  });

  test('Tipografía: en la página pública ningún título se parte en dos renglones ni hay scroll horizontal, en celulares angostos y anchos', async ({ page }) => {
    for (const w of [320, 390, 430]) {
      await page.setViewportSize({ width: w, height: 844 });
      await page.goto('/ejemplo', { waitUntil: 'networkidle' });
      await page.waitForTimeout(600);
      // El título de la playlist queda afuera: se compone a propósito en renglones cortos (`.is-split`, 15 letras de ancho).
      const r = await page.evaluate(() => {
        const multi = [...document.querySelectorAll('.iv-cover-title, .iv-h2, .iv-dress-title, .iv-welcome-date')].filter(e => {
          const b = e.getBoundingClientRect(), cs = getComputedStyle(e); return b.width > 0 && b.height / (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2) > 1.5;
        }).map(e => (e as HTMLElement).innerText);
        return { multi, overflow: document.documentElement.scrollWidth > innerWidth };
      });
      expect(r, `ancho ${w}`).toEqual({ multi: [], overflow: false });
    }
  });

  test('Flujo 5: invitados → alta manual → importar (duplicados y errores) → exportar', async ({ page }) => {
    await publishCelebration(page);
    await nav(page, 'Invitados').click();
    await page.getByRole('button', { name: 'Agregar invitado' }).first().click();
    await page.getByLabel('Nombre', { exact: true }).fill('Ana');
    await page.getByLabel('Apellido').fill('Pérez');
    await page.getByRole('button', { name: 'Agregar', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: /^\s*1 de 1 invitado/ })).toBeVisible();

    await page.getByRole('button', { name: 'Importar', exact: true }).click();
    const csv = 'Nombre,Apellido,Asistencia,Restricción alimentaria\nAna,Pérez,Pendiente,\nBeto,Sosa,Confirmado,\nCarla,,Pendiente,\nDiego,Luna,Quizás,\n';
    await page.setInputFiles('input[type=file]', { name: 'invitados.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    const result = page.locator('.pn-import-result');
    await expect(result).toContainText('1 invitado listo para importar');
    await expect(result).toContainText('Ana Pérez');                 // duplicado nombrado
    await expect(result).toContainText('Fila 4: Escribí el apellido');
    await expect(result).toContainText('Fila 5: No entendemos la asistencia');
    // Nada cambió hasta confirmar.
    expect((await stored(page)).guests).toHaveLength(1);
    await page.getByRole('button', { name: 'Importar 1' }).click();
    await expect.poll(async () => (await stored(page)).guests).toHaveLength(2);

    // Un «Deshacer» pendiente no sobrevive a un cambio de pantalla: no puede pisar cambios posteriores.
    await expect(page.getByRole('button', { name: 'Deshacer' })).toBeVisible();
    await navAfterSheet(page, 'Inicio');
    await expect(page.getByRole('button', { name: 'Deshacer' })).toHaveCount(0);

    await nav(page, 'Invitados').click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Exportar', exact: true }).click()]);
    expect(download.suggestedFilename()).toBe('invitados-weda.xlsx');
  });

  test('Flujo 6: mesas y grupos → crear y asignar sin ser obligatorio', async ({ page }) => {
    await publishCelebration(page);
    await nav(page, 'Invitados').click();
    await page.getByRole('button', { name: 'Agregar invitado' }).first().click();
    await page.getByLabel('Nombre', { exact: true }).fill('Marta');
    await page.getByLabel('Apellido').fill('Sosa');
    await page.getByRole('button', { name: 'Agregar', exact: true }).click();
    // Sin crear nada, ya hay una mesa de ejemplo («Mesa 1»): usar mesas no es obligatorio. Se crea otra desde el diálogo.
    await page.getByRole('button', { name: /^Mesas y grupos/ }).click();
    await expect(page.getByRole('article', { name: 'Mesa 1' })).toBeVisible();
    await page.getByRole('button', { name: 'Crear mesa' }).click();
    await page.getByRole('dialog').getByLabel('Nombre').fill('Familia');
    await page.getByRole('dialog').getByRole('button', { name: 'Crear', exact: true }).click();
    await expect(page.getByRole('article', { name: 'Familia' })).toBeVisible();
    // Asignar desde la lista de invitados: en el celular la fila es compacta y el grupo se cambia desde la hoja de edición.
    await page.getByRole('button', { name: /^Lista de invitados/ }).click();
    await page.getByRole('button', { name: 'Editar a Marta Sosa' }).click();
    await page.getByRole('dialog').getByLabel('Grupo o mesa').selectOption({ label: 'Familia' });
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByRole('button', { name: 'Editar a Marta Sosa' })).toContainText('Familia');
    await expect.poll(async () => (await stored(page)).guests[0].groupId).not.toBeNull();   // el guardado local es diferido
    const state = await stored(page);
    expect(state.groups.map((g: { name: string }) => g.name)).toEqual(['Mesa 1', 'Familia']);
    expect(state.guests[0].groupId).toBe(state.groups[1].id);
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /^Mesas y grupos/ }).click();
    // Cada mesa es una tarjeta con sus asientos: la persona sentada se ve sin abrir nada.
    const familia = page.getByRole('article', { name: 'Familia' });
    await expect(familia).toContainText('1 persona');
    await expect(familia).toContainText('Marta Sosa');
  });

  test('Publicar → «Ver link» de Celebración muestra la sección de regalos con su botón, porque el plan incluye la lista', async ({ page }) => {
    await nav(page, 'Regalos').click();
    await page.getByRole('tab', { name: 'Catálogo' }).click();
    await page.getByRole('list', { name: 'Packs de regalos' }).getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Luna de miel' }) }).getByRole('button', { name: /^Agregar el pack/ }).click();
    await page.locator('.pn-top').getByRole('button', { name: 'Publicar', exact: true }).click();
    const links: Record<string, string> = {};
    for (const plan of ['Regalos', 'Celebración']) {
      links[plan] = (await page.getByRole('link', { name: new RegExp(`Ver cómo queda con ${plan} \\(`) }).getAttribute('href'))!;
    }
    await page.keyboard.press('Escape');
    for (const plan of ['Celebración']) {
      await page.goto(links[plan]!, { waitUntil: 'networkidle' });
      const sec = page.locator('#regalos');
      // Solo foto, título y botón (sin frase desde 2026-12-08): la invitación no muestra regalos de la lista; el botón lleva a la página de regalos.
      await expect(sec.getByRole('heading', { name: '¿Querés regalarnos algo?' })).toBeVisible();
      await expect(sec).not.toContainText('Pasaje luna de miel');
      await expect(sec.getByRole('link', { name: 'Ver lista de regalos' })).toHaveAttribute('href', /\/regalos/);
    }
    // El plan Regalos es solo la lista: el link abre directamente la página de regalos.
    await page.goto(links['Regalos']!, { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/regalos/);
    await expect(page.getByText('Pasaje luna de miel')).toBeVisible();
  });

  test('Flujo 7: si la sesión se cierra, el panel lleva a ingresar y no queda nada publicado (cuenta obligatoria, 2026-11-06)', async ({ page }) => {
    // El beforeEach crea una cuenta: se borra la sesión.
    await page.context().clearCookies();
    await page.goto('/panel/vista-previa');
    await page.waitForURL(/\/crear\/cuenta/);
    await expect(page.locator('#ac-email')).toBeVisible();
    await expect(page.getByText('Publicado')).toHaveCount(0);
  });
});

test.describe('Responsive: sin scroll horizontal', () => {
  for (const width of [320, 360, 390, 430]) {
    test(`${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await onboard(page);
      for (const route of ['/panel', '/panel/regalos', '/panel/invitados', '/panel/invitados?vista=mesas', '/panel/sitio', '/panel/vista-previa']) {
        await page.goto(route, { waitUntil: 'networkidle' });
        const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
        expect(m.sw, route).toBeLessThanOrEqual(m.cw);
      }
    });
  }
});
