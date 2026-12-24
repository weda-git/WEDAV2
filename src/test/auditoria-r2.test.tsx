import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { startCheckout, ensureRemote } from '@/lib/weda/remote';
import { getState, reset, update } from '@/lib/weda/store';
import { emptyState } from '@/lib/weda/logic';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { dialogJustClosed } from '@/components/ui/dialog-close';

// Arreglos del backlog de la segunda auditoría (auditoria-extrema/ronda-2/informe/08-hallazgos-y-backlog.md).

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('R2-05 · «Pagar» con un guardado en curso', () => {
  it('espera a que termine el guardado antes de pedir el cobro', async () => {
    const events: string[] = [];
    let releasePut: () => void = () => {};
    const draft = { ...emptyState(), onboarded: true, couple: { first: 'Ana', second: 'Leo' } };
    const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      if (url === '/api/me') return json({ user: { email: 'pareja@correo.com' } });
      if (url === '/api/wedding' && method === 'GET') return json({ revision: 1, draft, guests: [], payout: { alias: '', bank: '', cbu: '', version: 0 }, payoutUsd: null, publication: null, access: null, slug: 'ana-y-leo' });
      if (url === '/api/wedding' && method === 'PUT') {
        events.push('guardado: empieza');
        return new Promise<Response>(resolve => { releasePut = () => { events.push('guardado: termina'); resolve(new Response(JSON.stringify({ revision: 2, guests: [] }), { status: 200 })); }; });
      }
      if (url === '/api/checkout') { events.push('cobro'); return json({ id: 'ord_1', checkoutUrl: '/pago/prueba' }); }
      return json({});
    }));

    reset();
    await ensureRemote();
    // Un cambio (por ejemplo, el lugar recién cargado) arranca un guardado que tarda.
    update(s => ({ ...s, couple: { ...s.couple, first: 'Ana María' } }));
    await vi.waitFor(() => expect(events).toContain('guardado: empieza'), { timeout: 3000 });

    const pay = startCheckout('completo');
    await new Promise(r => setTimeout(r, 200));
    expect(events).not.toContain('cobro'); // mientras se guarda, no se pide el cobro
    releasePut();
    await expect(pay).resolves.toEqual({ ok: true, orderId: 'ord_1', url: '/pago/prueba' });
    expect(events).toEqual(['guardado: empieza', 'guardado: termina', 'cobro']);
    expect(getState().couple.first).toBe('Ana María');
  });
});

// R2-06 (el borde rojo del WhatsApp), R2-07 y R2-08 (fecha y nombres al recargar) se verifican en el navegador, sobre la compilación de producción:
// auditoria-extrema/ronda-2/motor/verificar-backlog.mjs.

describe('R2-04 · toques después de cerrar una hoja', () => {
  it('anota el cierre de la hoja para que la barra ignore el toque de ese instante', async () => {
    const { rerender } = render(<Dialog open onOpenChange={() => {}}><DialogContent><DialogTitle>Hoja</DialogTitle></DialogContent></Dialog>);
    expect(dialogJustClosed()).toBe(false);
    rerender(<Dialog open={false} onOpenChange={() => {}}><DialogContent><DialogTitle>Hoja</DialogTitle></DialogContent></Dialog>);
    await vi.waitFor(() => expect(dialogJustClosed()).toBe(true));
    // Pasado el instante, la barra vuelve a responder.
    await new Promise(r => setTimeout(r, 450));
    expect(dialogJustClosed()).toBe(false);
  });
});

