// SITE-09 · Contraseña del sitio: la pareja la pide desde el panel y el invitado entra con ella. Lo usan el proyecto de celular y el de compu.
import type { Page } from '@playwright/test';
import { expect } from './helpers';

const PASS = 'Clave1234';
const SITE_PASSWORD = 'jazmin-2027';

export async function sitePasswordJourney(page: Page, consoleErrors: string[]) {
  const tag = Math.random().toString(36).slice(2, 7);
  const first = `Amparo${tag}`;
  const api = page.request;
  expect((await api.post('/api/auth/register', { data: { email: `contrasena-${tag}@example.com`, password: PASS } })).status()).toBe(201);
  let w = await (await api.get('/api/wedding')).json();
  // Publicar pide la fecha y el lugar de al menos un momento (los tres pasos, 2026-12-07).
  const events = (w.draft.site.events as { enabled: boolean; title: string; name: string }[]).map((e, i) => (i === 0 ? { ...e, enabled: true, title: e.title || 'Ceremonia', name: 'Quinta Los Álamos' } : e));
  const draft = { ...w.draft, site: { ...w.draft.site, events }, onboarded: true, couple: { first, second: 'Tomás' }, date: '2027-04-17', planId: 'invitacion',
    gifts: { ...w.draft.gifts, items: [{ id: 'g1', name: 'Cena', text: '', amount: 100000, category: 'Luna de miel', icon: 'compass' }] } };
  expect((await api.put('/api/wedding', { data: { baseRevision: w.revision, draft } })).status()).toBe(200);
  w = await (await api.get('/api/wedding')).json();
  expect((await api.post('/api/wedding/payout', { data: { alias: `amparo.${tag}`, currentPassword: '', baseVersion: w.payout.version } })).status()).toBe(200);
  const pub = await api.post('/api/wedding/publish');
  expect(pub.status()).toBe(200);
  const slug = (await pub.json()).slug as string;

  // La pareja pide contraseña desde «¿Quién puede ver tu sitio?» en el editor del sitio.
  await page.goto('/panel/sitio', { waitUntil: 'networkidle' });
  await page.getByRole('radio', { name: /Pedir contraseña/ }).click();
  await page.getByLabel('Elegí la contraseña').fill(SITE_PASSWORD);
  await page.getByRole('button', { name: 'Guardar contraseña' }).click();
  await expect(page.getByText('Listo: tu sitio pide contraseña.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cambiar contraseña' })).toBeVisible();

  // Un invitado sin sesión: ve solo los nombres, ni la fecha ni los regalos (tampoco en la página de regalos).
  await page.context().clearCookies();
  for (const path of [`/sitio/${slug}`, `/sitio/${slug}/regalos`]) {
    await page.goto(path, { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: `${first} & Tomás` })).toBeVisible();
    await expect(page.getByText('Nos casamos')).toBeVisible();
    await expect(page.getByText(/2027|abril|Cena/)).toHaveCount(0);
  }

  // Contraseña equivocada: lo dice y no entra.
  await page.goto(`/sitio/${slug}`, { waitUntil: 'networkidle' });
  const field = page.getByLabel('Contraseña');
  await field.fill('otra-cosa');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText('La contraseña no es correcta.')).toBeVisible();
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  // El 401 esperado queda en la consola como recurso fallido; es el único error admitido.
  const expected = consoleErrors.findIndex(e => /401/.test(e));
  expect(expected).toBeGreaterThanOrEqual(0);
  consoleErrors.splice(expected, 1);

  // Con la correcta entra a la invitación, y al volver no la pide de nuevo.
  await field.fill(SITE_PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('link', { name: 'Seguir bajando' })).toBeVisible();
  await expect(page.getByLabel('Contraseña')).toHaveCount(0);
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByRole('link', { name: 'Seguir bajando' })).toBeVisible();
  await page.goto(`/sitio/${slug}/regalos`, { waitUntil: 'networkidle' });
  await expect(page.getByText('Cena').first()).toBeVisible();
}
