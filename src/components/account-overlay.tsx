// «Crear mi evento» e «Iniciar sesión» desde la landing (2026-12-01): el formulario se abre ENCIMA de la página, sin salir de ella. Antes se iba a
// /crear/cuenta, que volvía a cargar la landing entera de fondo: la pantalla se ponía blanca y la portada arrancaba de cero.
// Se carga recién al abrirlo (con los estilos del panel), así la landing no los descarga.
import { useEffect, useRef } from 'react';
import { AccountForm, type Mode } from '@/routes/crear.cuenta';
import '@/panel.css';

export default function AccountOverlay({ mode, onClose }: { mode: Mode; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    box.current?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true });
    return () => { document.documentElement.style.overflow = prev; window.removeEventListener('keydown', onKey); };
  }, [onClose]);
  return (
    <div className="pn-root pn-flow is-overlay" role="dialog" aria-modal="true" aria-label={mode === 'login' ? 'Ingresá a Weda' : 'Registrate en Weda'} ref={box}>
      <div className="pn-flow-veil" aria-hidden="true" onClick={onClose} />
      <main className="pn-flow-main"><AccountForm key={mode} initial={mode} onClose={onClose} /></main>
    </div>
  );
}
