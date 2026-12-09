// SITE-10 · Información para invitados en celular (390 px, táctil).
import { test } from './helpers';
import { guestInfoJourney } from './guest-info-flow';

test('la pareja suma cronograma, guía y preguntas, y el invitado las ve (celular)', async ({ page }) => {
  await guestInfoJourney(page, process.env['WEDA_SHOTS'] ? `${process.env['WEDA_SHOTS']}/celular` : undefined);
});
