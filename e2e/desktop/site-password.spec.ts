// SITE-09 · Contraseña del sitio en compu (1280 × 800).
import { test } from '../helpers';
import { sitePasswordJourney } from '../site-password-flow';

test('la pareja pide contraseña y el invitado entra con ella (compu)', async ({ page, consoleErrors }) => {
  await sitePasswordJourney(page, consoleErrors);
});
