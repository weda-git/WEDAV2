import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PublishDialog } from '@/components/panel/publish-dialog';
import { GuestForm } from '@/routes/panel.invitados';
import { reset, update } from '@/lib/weda/store';
import { emptyState } from '@/lib/weda/logic';

// Arreglos de la auditoría de recorridos del 2026-12-18 (auditoria-extrema/informe/07-fricciones.md).
const remote = vi.hoisted(() => ({
  state: { settled: true, user: { email: 'pareja@correo.com' }, save: 'saved', error: null, notice: null, payments: null, publication: null, publishBlocked: null },
}));
// La revisión del plan enlaza a cada pendiente; acá alcanza con un enlace común, sin router.
vi.mock('@tanstack/react-router', async orig => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ to, children, className, onClick }: { to: string; children: React.ReactNode; className?: string; onClick?: () => void }) => <a href={to} className={className} onClick={onClick}>{children}</a>,
}));
vi.mock('@/lib/weda/remote', async orig => ({ ...(await orig<typeof import('@/lib/weda/remote')>()), useRemote: () => remote.state }));

// jsdom no implementa scrollTo en los elementos; el diálogo lo usa para volver arriba al cambiar de paso.
Element.prototype.scrollTo ??= () => {};
afterEach(() => { cleanup(); sessionStorage.clear(); });

describe('F-02 · Publicar recuerda el plan elegido', () => {
  beforeEach(() => {
    reset();
    update(() => ({ ...emptyState(), onboarded: true, couple: { first: 'Ana', second: 'Leo' }, slug: 'ana-y-leo' }));
  });

  it('al cerrar y volver a abrir, sigue en la revisión del plan', () => {
    const first = render(<PublishDialog open onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Elegir Celebración' }));
    expect(screen.getAllByText(/Publicar Celebración/).length).toBeGreaterThan(0);
    first.unmount();

    render(<PublishDialog open onClose={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Elegir Celebración' })).toBeNull();
    expect(screen.getAllByText(/Publicar Celebración/).length).toBeGreaterThan(0);
  });

  it('«‹ Planes» lo olvida: la próxima vez se elige de nuevo', () => {
    const first = render(<PublishDialog open onClose={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Elegir Regalos' }));
    fireEvent.click(screen.getByRole('button', { name: /Planes/ }));
    first.unmount();

    render(<PublishDialog open onClose={() => {}} />);
    expect(screen.getByRole('button', { name: 'Elegir Regalos' })).toBeInTheDocument();
  });
});

describe('F-05 · un doble toque agrega una sola vez', () => {
  it('dos envíos seguidos del formulario llaman una vez', () => {
    const onSubmit = vi.fn();
    render(<GuestForm groups={[]} submitLabel="Agregar" onSubmit={onSubmit} onCancel={() => {}} />);
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Carla' } });
    fireEvent.change(screen.getByLabelText('Apellido'), { target: { value: 'Ruiz' } });
    const button = screen.getByRole('button', { name: 'Agregar' });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('si faltan datos, el error no bloquea el envío corregido', () => {
    const onSubmit = vi.fn();
    render(<GuestForm groups={[]} submitLabel="Agregar" onSubmit={onSubmit} onCancel={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Agregar' }));
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Carla' } });
    fireEvent.change(screen.getByLabelText('Apellido'), { target: { value: 'Ruiz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Agregar' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
