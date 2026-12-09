import { describe, expect, it } from 'vitest';
import { emptyState } from '@/lib/weda/logic';
import { publishSummary } from '@/lib/weda/publish';

// Desde el 2026-12-07 (decisión de la dueña, «tres pasos»): la fecha es obligatoria para publicar con cualquier plan, así que es un bloqueo y no un pendiente.
describe('Publicar · la fecha es obligatoria', () => {
  it('sin fecha, el bloqueo abre «Datos del casamiento» directamente', () => {
    const b = publishSummary({ ...emptyState(), date: null }, 'invitacion').blockers.find(t => /fecha/i.test(t.text));
    expect(b).toMatchObject({ to: '/panel', cta: 'Definir la fecha', search: { editar: 'datos' } });
  });
  it('con fecha, el bloqueo desaparece', () => {
    expect(publishSummary({ ...emptyState(), date: '2030-05-18' }, 'invitacion').blockers.some(t => /fecha/i.test(t.text))).toBe(false);
  });
  it('el plan Regalos también la pide', () => {
    expect(publishSummary({ ...emptyState(), date: null }, 'regalos').blockers.some(t => /fecha/i.test(t.text))).toBe(true);
  });
});
