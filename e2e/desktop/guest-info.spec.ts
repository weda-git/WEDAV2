// SITE-10 · Información para invitados en compu (1280 × 800).
import { test } from '../helpers';
import { guestInfoJourney } from '../guest-info-flow';

test('la pareja suma cronograma, guía y preguntas, y el invitado las ve (compu)', async ({ page }) => {
  await guestInfoJourney(page, process.env['WEDA_SHOTS'] ? `${process.env['WEDA_SHOTS']}/compu` : undefined);
});
