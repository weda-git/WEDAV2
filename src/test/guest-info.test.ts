// @vitest-environment node
// SITE-10 · Información para invitados: cronograma, guía y preguntas frecuentes.
import { describe, expect, it } from 'vitest';
import { emptyState, GUEST_INFO, httpsUrl } from '@/lib/weda/logic';
import { sanitize } from '@/lib/weda/store';
import { siteFromState } from '@/lib/weda/site-model';
import { sectionGaps } from '@/lib/weda/journey';
import { publicSite, sanitizeDraft } from '@/server/draft';

const base = () => ({ ...emptyState(), onboarded: true, planId: 'invitacion' as const, couple: { first: 'Ana', second: 'Leo' } });

describe('SITE-10 · saneado', () => {
  it('un borrador guardado antes de SITE-10 se lee con las tres secciones vacías y apagadas', () => {
    const old = JSON.parse(JSON.stringify(emptyState()));
    delete old.site.schedule; delete old.site.guide; delete old.site.faq;
    const s = sanitize(old).site;
    expect(s.schedule).toEqual({ enabled: false, items: [] });
    expect(s.guide).toEqual({ enabled: false, stays: [], tips: [] });
    expect(s.faq).toEqual({ enabled: false, items: [] });
  });

  it('acota cantidades y largos; un horario que no es HH:MM queda vacío', () => {
    const raw = JSON.parse(JSON.stringify(emptyState()));
    raw.site.schedule = { enabled: true, items: Array.from({ length: 12 }, (_, i) => ({ time: i === 0 ? '7pm' : '19:00', label: 'x'.repeat(500) })) };
    raw.site.faq = { enabled: true, items: Array.from({ length: 15 }, () => ({ q: '¿?', a: 'y'.repeat(5000) })) };
    raw.site.guide = { enabled: true, stays: Array.from({ length: 20 }, () => ({ name: 'Hotel', area: '', note: '', url: '', code: 'c'.repeat(100) })), tips: [] };
    const s = sanitize(raw).site;
    expect(s.schedule.items).toHaveLength(GUEST_INFO.schedule);
    expect(s.schedule.items[0]!.time).toBe('');
    expect(s.schedule.items[1]!.time).toBe('19:00');
    expect(s.schedule.items[0]!.label).toHaveLength(GUEST_INFO.short);
    expect(s.faq.items).toHaveLength(GUEST_INFO.faq);
    expect(s.faq.items[0]!.a).toHaveLength(GUEST_INFO.answer);
    expect(s.guide.stays).toHaveLength(GUEST_INFO.stays);
    expect(s.guide.stays[0]!.code).toHaveLength(GUEST_INFO.code);
  });

  it('CA-6 · los enlaces llegan a la página solo si son https (también en lo que se publica)', () => {
    expect(httpsUrl('https://hotel.com/reservas')).toBe('https://hotel.com/reservas');
    for (const bad of ['http://hotel.com', 'javascript:alert(1)', 'data:text/html,x', 'hotel.com', 'https://usuario:clave@hotel.com', '']) expect(httpsUrl(bad)).toBe('');
    const s = base();
    s.site.guide = { enabled: true, stays: [
      { name: 'Bueno', area: '', note: '', url: 'https://bueno.com', code: '' },
      { name: 'Malo', area: '', note: '', url: 'javascript:alert(1)', code: '' },
    ], tips: [{ title: 'Comer', note: '', url: 'http://inseguro.com' }] };
    const draft = sanitizeDraft(JSON.parse(JSON.stringify(s)));
    const pub = publicSite(draft, 'invitacion', 'ana-y-leo');
    expect(pub.guide?.stays.map(x => x.url)).toEqual(['https://bueno.com/', '']);
    expect(pub.guide?.tips[0]!.url).toBe('');
    expect(JSON.stringify(pub)).not.toContain('javascript:');
  });
});

describe('SITE-10 · qué se muestra (CA-1)', () => {
  it('prendidas pero vacías no aparecen, y el editor las marca como pendientes', () => {
    const s = base();
    s.site.schedule = { enabled: true, items: [{ time: '19:00', label: '  ' }] };
    s.site.guide = { enabled: true, stays: [{ name: '', area: 'centro', note: '', url: '', code: '' }], tips: [] };
    s.site.faq = { enabled: true, items: [{ q: '¿Hay estacionamiento?', a: '' }] }; // sin respuesta no se publica
    const site = siteFromState(s);
    expect([site.blocks.schedule, site.blocks.guide, site.blocks.faq]).toEqual([false, false, false]);
    expect(sectionGaps(s).map(g => g.id)).toEqual(expect.arrayContaining(['cronograma', 'guia', 'faq']));
  });

  it('con contenido aparecen, solo con las filas completas', () => {
    const s = base();
    s.site.schedule = { enabled: true, items: [{ time: '19:00', label: 'Ceremonia' }, { time: '', label: '' }, { time: '', label: 'Fiesta' }] };
    s.site.guide = { enabled: true, stays: [{ name: ' Posada ', area: '', note: '', url: '', code: '' }], tips: [{ title: '', note: 'sin título', url: '' }] };
    s.site.faq = { enabled: true, items: [{ q: '¿Puedo ir con chicos?', a: 'Sí.' }, { q: '¿Hay estacionamiento?', a: '' }] };
    const site = siteFromState(s);
    expect([site.blocks.schedule, site.blocks.guide, site.blocks.faq]).toEqual([true, true, true]);
    expect(site.schedule).toEqual([{ time: '19:00', label: 'Ceremonia' }, { time: '', label: 'Fiesta' }]);
    expect(site.guide).toEqual({ stays: [{ name: 'Posada', area: '', note: '', url: '', code: '' }], tips: [] });
    expect(site.faq).toEqual([{ q: '¿Puedo ir con chicos?', a: 'Sí.' }]);
    expect(sectionGaps(s).map(g => g.id)).not.toEqual(expect.arrayContaining(['cronograma']));
  });

  it('apagadas no aparecen aunque tengan contenido (lo cargado se conserva)', () => {
    const s = base();
    s.site.schedule = { enabled: false, items: [{ time: '19:00', label: 'Ceremonia' }] };
    const site = siteFromState(s);
    expect(site.blocks.schedule).toBe(false);
    expect(sanitize(JSON.parse(JSON.stringify(s))).site.schedule.items).toEqual([{ time: '19:00', label: 'Ceremonia' }]);
  });
});
