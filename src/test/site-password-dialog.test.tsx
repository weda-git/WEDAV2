import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SitePasswordSwitch } from '@/components/panel/site-password';

vi.mock('@/lib/weda/remote', () => ({
  useRemote: () => ({ user: { email: 'ana@example.com' } }),
  api: async () => ({ sitePassword: false }),
  ApiFailure: class extends Error {},
}));

afterEach(() => { vi.unstubAllGlobals(); });

it('el cuadro de la contraseña sigue el centro de lo visible cuando se abre el teclado', async () => {
  const vv = Object.assign(new EventTarget(), { offsetTop: 0, height: 800 });
  vi.stubGlobal('visualViewport', vv);
  render(<SitePasswordSwitch />);
  fireEvent.click(await screen.findByRole('switch'));
  const dialog = await screen.findByRole('dialog');
  expect(dialog.style.getPropertyValue('--ed-pass-center')).toBe('400px');

  act(() => { vv.height = 400; vv.offsetTop = 60; vv.dispatchEvent(new Event('resize')); });
  expect(dialog.style.getPropertyValue('--ed-pass-center')).toBe('260px');
  expect(dialog.style.getPropertyValue('--ed-pass-height')).toBe('400px');
});
