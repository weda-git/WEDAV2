// SITE-09 · Contraseña del sitio en celular (390 px, táctil).
import { test } from './helpers';
import { sitePasswordJourney } from './site-password-flow';

test('la pareja pide contraseña y el invitado entra con ella (celular)', async ({ page, consoleErrors }) => {
  await sitePasswordJourney(page, consoleErrors);
});
