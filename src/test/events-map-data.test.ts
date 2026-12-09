import { describe, expect, it } from 'vitest';
import { emptyState } from '@/lib/weda/logic';
import { sanitize } from '@/lib/weda/store';

// SITE-08: las coordenadas de cada evento (para el mapa de la invitación) se guardan de a pares y solo si son válidas.
const withEvent = (ev: Record<string, unknown>) => {
  const s = emptyState();
  return sanitize({ ...s, site: { ...s.site, events: [{ ...s.site.events[0], ...ev }] } }).site.events[0]!;
};

describe('coordenadas de los eventos (SITE-08)', () => {
  it('conserva latitud y longitud válidas', () => {
    expect(withEvent({ lat: -34.458, lng: -58.914 })).toMatchObject({ lat: -34.458, lng: -58.914 });
  });

  it('los eventos guardados antes, sin coordenadas, siguen igual', () => {
    const ev = withEvent({});
    expect(ev.lat).toBeUndefined();
    expect(ev.lng).toBeUndefined();
  });

  it('descarta valores inválidos o incompletos', () => {
    for (const bad of [{ lat: 120, lng: 10 }, { lat: -34, lng: 200 }, { lat: '-34', lng: -58 }, { lat: -34 }, { lat: Number.NaN, lng: -58 }]) {
      const ev = withEvent(bad);
      expect(ev.lat).toBeUndefined();
      expect(ev.lng).toBeUndefined();
    }
  });
});
