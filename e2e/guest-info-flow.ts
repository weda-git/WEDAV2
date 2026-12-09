// SITE-10 · Información para invitados: la pareja suma cronograma, guía y preguntas desde «Tu sitio» y la vista previa las muestra.
// En /ejemplo, la ventana de alojamiento se abre y se cierra con el teclado (CA-3). Lo usan el proyecto de celular y el de compu.
import type { Page } from '@playwright/test';
import { expect, openPreview, previewFrame, previewText } from './helpers';

const PASS = 'Clave1234';

export async function guestInfoJourney(page: Page, shots?: string) {
  const tag = Math.random().toString(36).slice(2, 7);
  const api = page.request;
  expect((await api.post('/api/auth/register', { data: { email: `info-${tag}@example.com`, password: PASS } })).status()).toBe(201);
  const w = await (await api.get('/api/wedding')).json();
  const events = (w.draft.site.events as { key: string; enabled: boolean; title: string; name: string; time: string }[]).map((e, i) =>
    i === 0 ? { ...e, enabled: true, title: 'Ceremonia', name: 'Parroquia', time: '18:00' } : i === 2 ? { ...e, enabled: true, title: 'Fiesta', name: 'Salón', time: '21:00' } : e);
  const draft = { ...w.draft, onboarded: true, couple: { first: 'Inés', second: 'Pablo' }, date: '2027-03-13', planId: 'invitacion', site: { ...w.draft.site, events } };
  expect((await api.put('/api/wedding', { data: { baseRevision: w.revision, draft } })).status()).toBe(200);

  await page.goto('/panel/sitio', { waitUntil: 'networkidle' });

  // Cronograma: arranca con los momentos de «Eventos», con su hora.
  await page.getByRole('button', { name: 'Agregar Cronograma a tu sitio' }).click();
  await expect(page.getByLabel('Momento 1', { exact: true })).toHaveValue('Ceremonia');
  await expect(page.getByLabel('Hora del momento 1')).toHaveValue('18:00');
  await expect(page.getByLabel('Momento 2', { exact: true })).toHaveValue('Fiesta');
  await page.getByRole('button', { name: 'Agregar momento' }).click();
  await page.getByLabel('Momento 3', { exact: true }).fill('Desayuno');
  await page.getByLabel('Hora del momento 3').selectOption('04:00');
  if (shots) await page.locator('.ed-inline').screenshot({ path: `${shots}-cronograma.png` });
  await page.getByRole('button', { name: 'Listo', exact: true }).click();

  // Guía: un alojamiento; un link que no es https avisa y no se publica.
  await page.getByRole('button', { name: 'Agregar Guía para invitados a tu sitio' }).click();
  await page.getByRole('button', { name: 'Agregar alojamiento' }).click();
  await page.getByLabel('Nombre', { exact: true }).fill('Hotel Plaza');
  await page.getByLabel(/^Zona o distancia/).fill('A 5 minutos');
  await page.getByLabel(/^Link/).first().fill('http://hotel.com');
  await expect(page.getByText('Pegá un link completo que empiece con https://')).toBeVisible();
  if (shots) await page.locator('.ed-inline').screenshot({ path: `${shots}-guia.png` });
  await page.getByRole('button', { name: 'Listo', exact: true }).click();

  // Preguntas: una sugerida sin respuesta no se muestra; con respuesta, sí.
  await page.getByRole('button', { name: 'Agregar Preguntas frecuentes a tu sitio' }).click();
  await page.getByRole('button', { name: '¿Hay estacionamiento?' }).click();
  await expect(page.getByText('Sin respuesta no aparece en tu sitio.')).toBeVisible();
  await page.getByRole('button', { name: '¿Puedo ir con chicos?' }).click();
  await page.getByLabel('Respuesta').last().fill('Sí, son bienvenidos.');
  if (shots) await page.locator('.ed-inline').screenshot({ path: `${shots}-preguntas.png` });
  await page.getByRole('button', { name: 'Listo', exact: true }).click();

  // La vista previa muestra lo mismo (CA-2).
  await openPreview(page);
  await expect.poll(() => previewText(page)).toMatch(/Cronograma/);
  const text = await previewText(page);
  expect(text).toMatch(/Desayuno/);
  expect(text).toMatch(/Guía para invitados/i);
  expect(text).toMatch(/Preguntas frecuentes/);
  expect(text).toMatch(/¿Puedo ir con chicos\?/);
  expect(text).not.toMatch(/¿Hay estacionamiento\?/);
  expect(text).not.toMatch(/Hotel Plaza/); // el alojamiento está en su ventana, no en la página
  await previewFrame(page).getByRole('button', { name: 'Ver alojamiento' }).click();
  await expect(previewFrame(page).getByRole('dialog', { name: 'Alojamiento' })).toContainText('Hotel Plaza');
  await expect(previewFrame(page).getByRole('dialog', { name: 'Alojamiento' }).getByRole('link')).toHaveCount(0); // el link http no llega
  await previewFrame(page).getByRole('button', { name: 'Cerrar' }).click();
  await expect(previewFrame(page).getByRole('dialog')).toHaveCount(0);
  // El foco quedó dentro de la vista previa: se cierra con su propia X (Escape no le llega al panel).
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // CA-3 en /ejemplo, con el teclado: abrir, Escape y el foco vuelve al botón.
  await page.goto('/ejemplo', { waitUntil: 'networkidle' });
  const stays = page.getByRole('button', { name: 'Ver alojamiento' });
  await expect(page.getByText('Posada de muestra')).toHaveCount(0);
  await stays.focus();
  await page.keyboard.press('Enter');
  const sheet = page.getByRole('dialog', { name: 'Alojamiento' });
  await expect(sheet).toContainText('Posada de muestra');
  if (shots) { await page.waitForTimeout(400); await page.screenshot({ path: `${shots}-alojamiento.png` }); } // después de la animación de entrada
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(stays).toBeFocused();
  await page.getByRole('button', { name: /^Ver recomendaciones/ }).click();
  await expect(page.getByRole('dialog', { name: 'Recomendaciones' })).toContainText('Almorzar el sábado');
  await page.getByRole('button', { name: 'Cerrar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
