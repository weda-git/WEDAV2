import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PublishDialog } from '@/components/panel/publish-dialog';
import { publishPaid } from '@/lib/weda/payments';
import { reset, update } from '@/lib/weda/store';
import { emptyState } from '@/lib/weda/logic';

// El estado del servidor (sesión, publicación y «cambios sin publicar») se fija acá; el resto del módulo es el real.
const remote = vi.hoisted(() => ({
  state: { settled: true, user: { email: 'pareja@correo.com' }, save: 'saved', error: null, notice: null, payments: null, publication: null as null | Record<string, unknown>, publishBlocked: null as string | null },
  publish: vi.fn(),
}));
vi.mock('@/lib/weda/remote', async orig => ({ ...(await orig<typeof import('@/lib/weda/remote')>()), useRemote: () => remote.state, publishRemote: remote.publish }));

const publication = (pendingChanges?: boolean) => ({ status: 'live', planId: 'completo', version: 1, publishedAt: '2026-10-01T00:00:00.000Z', pendingChanges });

beforeEach(() => {
  reset();
  update(() => publishPaid({ ...emptyState(), onboarded: true, couple: { first: 'Ana', second: 'Leo' }, slug: 'ana-y-leo' }, 'completo'));
});
afterEach(() => { cleanup(); remote.publish.mockReset(); });

// Lo publicado se actualiza solo (2026-12-18): «Tu publicación» ya no ofrece «Actualizar mi sitio» ni dice si hay cambios pendientes.
describe('«Tu publicación» con actualización automática', () => {
  afterEach(() => { remote.state.publishBlocked = null; });

  it('con cambios pendientes: no ofrece actualizar a mano', () => {
    remote.state.publication = publication(true);
    render(<PublishDialog open onClose={() => {}} />);
    expect(screen.getByText('Publicado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Actualizar mi sitio' })).toBeNull();
    expect(remote.publish).not.toHaveBeenCalled();
  });

  it('al día: muestra los datos y los accesos', () => {
    remote.state.publication = publication(false);
    render(<PublishDialog open onClose={() => {}} />);
    expect(screen.getByText('Publicado')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ver mi sitio/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Copiar link/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Actualizar mi sitio' })).toBeNull();
  });

  it('si falta un dato obligatorio para actualizar: dice qué falta', () => {
    remote.state.publication = publication(true);
    remote.state.publishBlocked = 'place_required';
    render(<PublishDialog open onClose={() => {}} />);
    expect(screen.getByText(/Tus invitados ven la última versión completa/)).toBeInTheDocument();
    expect(screen.getByText(/cargá el lugar de la ceremonia o la fiesta/)).toBeInTheDocument();
  });
});
