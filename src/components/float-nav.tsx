import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { CalendarHeartIcon, CloseIcon, GiftIcon, LogInIcon, MenuIcon } from '@/components/weda-icons';
import { WedaLogo } from '@/components/weda-logo';

/** Barra flotante de la landing. Se reutiliza tal cual en las demás pantallas para que el logo quede siempre en el mismo lugar. */
export function FloatNav({ onLanding = false, back = false }: { onLanding?: boolean; back?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  // Una sola barra, como en Seed: sube con la página hasta pegarse arriba y sus píldoras se van "rellenando" (--p de 0 a 1).
  useEffect(() => {
    const onScroll = () => {
      const el = ref.current;
      if (!el) return;
      el.style.setProperty('--p', String(Math.min(1, Math.max(0, window.scrollY / 56))));
      // Pasada la portada la barra queda sobre fondo claro y las píldoras se oscurecen para que el texto no se pierda.
      const hero = document.querySelector('.seed-hero');
      el.classList.toggle('is-over-light', (hero ? hero.getBoundingClientRect().bottom : 0) < 64);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    // El panel arranca justo debajo de la barra y ocupa el resto de la pantalla.
    const bar = ref.current?.querySelector('.float-bar');
    if (bar && panelRef.current) panelRef.current.style.top = `${Math.round(bar.getBoundingClientRect().bottom + 8)}px`;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = prev; };
  }, [open]);
  const close = () => setOpen(false);
  return (
    <header className="float-nav" ref={ref}>
      <nav className="float-bar" aria-label="Principal">
        <div className="float-pill float-left">
          {onLanding
            ? <a href="#top" className="seed-logo" aria-label="Weda, volver arriba"><WedaLogo /></a>
            : <Link to="/" className="seed-logo" aria-label="Weda, ir al inicio"><WedaLogo /></Link>}
        </div>
        {back ? (
          <div className="float-pill float-right">
            <Link to="/" className="float-link float-close" aria-label="Cerrar y volver al inicio"><CloseIcon size={20} strokeWidth={1.6} aria-hidden="true" /></Link>
          </div>
        ) : (
          <div className="float-pill float-right">
            {onLanding
              ? <><Link to="/" search={{ cuenta: 'ingresar' }} resetScroll={false} className="float-link float-desktop">Iniciar sesión</Link>
                <Link to="/" search={{ cuenta: 'crear' }} resetScroll={false} className="float-cta">Crear mi evento</Link></>
              : <><Link to="/crear/cuenta" search={{ modo: 'ingresar' }} className="float-link float-desktop">Iniciar sesión</Link>
                <Link to="/crear/cuenta" className="float-cta">Crear mi evento</Link></>}
            <button type="button" className="float-burger" aria-label={open ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={open} aria-controls="float-menu" onClick={() => setOpen(o => !o)}>{open ? <CloseIcon size={20} /> : <MenuIcon size={20} />}</button>
          </div>
        )}
      </nav>
      <div id="float-menu" ref={panelRef} className="float-menu" hidden={!open}>
        <Link to="/encontrar" className="menu-row" onClick={close}><span className="menu-tile"><GiftIcon size={30} strokeWidth={1.4} /></span><span><small>Para invitados</small><strong>Hacé un regalo</strong></span></Link>
        <Link {...(onLanding ? { to: '/', search: { cuenta: 'crear' as const }, resetScroll: false } : { to: '/crear/cuenta' })} className="menu-row" onClick={close}><span className="menu-tile"><CalendarHeartIcon size={30} strokeWidth={1.4} /></span><span><small>Para novios</small><strong>Crear mi evento</strong></span></Link>
        <Link {...(onLanding ? { to: '/', search: { cuenta: 'ingresar' as const }, resetScroll: false } : { to: '/crear/cuenta', search: { modo: 'ingresar' as const } })} className="menu-row" onClick={close}><span className="menu-tile"><LogInIcon size={30} strokeWidth={1.4} /></span><span><small>Ya tengo cuenta</small><strong>Iniciar sesión</strong></span></Link>
      </div>
    </header>
  );
}
