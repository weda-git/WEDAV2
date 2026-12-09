// Estructura común de la página pública de un casamiento (la de /ejemplo y la de cada pareja):
// barra de arriba, contenido, pie y el formulario de confirmación. Lee todo de useSite().
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { ArrowLeft, CalendarCheck, Gift, Mail, Menu, X } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { RsvpProvider, useRsvp } from '@/components/rsvp-dialog';
import { hasGiftsPage, useSite } from '@/lib/weda/site-model';
import '@/demo.css';
import '@/ejemplo.css';
import '@/invitacion.css';
import '@/invitacion-secciones.css';
import { WedaLogo } from '@/components/weda-logo';

// `to` recibe rutas dinámicas (/sitio/tomas-y-martina): el router solo conoce los patrones, no cada valor.
const to = (path: string) => path as never;

// true cuando la página se muestra dentro de la vista previa del panel (un iframe): ahí no hace falta el botón de salir.
const useEmbedded = () => useSyncExternalStore(() => () => {}, () => window.self !== window.top, () => false);

// true cuando la página se carga como «ventana» del editor (`?ventana`): la misma página real, recortada, sin barra, pie ni accesos.
const useWindowMode = () => useSyncExternalStore(() => () => {}, () => new URLSearchParams(window.location.search).has('ventana'), () => false);

// Barra de arriba (SITE-08, D2): transparente sobre la portada, con las iniciales a la izquierda y «Regalos» y «RSVP» a la derecha;
// al bajar se vuelve blanca y queda fija para que nada se pierda. En el celular, los mismos dos botones, más chicos; el resto, en el menú.
function SiteNav() {
  const rsvp = useRsvp();
  const site = useSite();
  const ref = useRef<HTMLElement>(null);
  const embedded = useEmbedded();
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown); };
  }, [open]);
  useEffect(() => {
    const onScroll = () => {
      const cover = document.querySelector('.iv-cover');
      const edge = cover ? cover.getBoundingClientRect().bottom : 0;
      setSolid(edge < 72);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, []);
  const showInvitation = site.blocks.invitation;
  const showRsvp = site.blocks.rsvp;
  const showGifts = hasGiftsPage(site);
  const initials = site.names.split('&').map(n => n.trim().charAt(0).toUpperCase()).filter(Boolean).join(' & ');
  return (
    <header className={`sv-nav${solid || open ? ' is-solid' : ''}${embedded ? ' is-embedded' : ''}`} ref={ref}>
      <nav className="sv-nav-inner" aria-label="Secciones del sitio">
        <div className="sv-nav-left">
          {!embedded && <Link to={to(site.exit.href)} className="sv-nav-exit" aria-label={site.exit.label} title={site.exit.label}><ArrowLeft size={16} aria-hidden="true" /></Link>}
          {showInvitation
            ? <Link to={to(site.homePath)} hash="top" className="sv-mono" aria-label="Invitación">{initials}</Link>
            : <span className="sv-mono" aria-hidden="true">{initials}</span>}
        </div>
        <div className="sv-nav-right">
          {showGifts && <Link to={to(site.giftsPath)} className="sv-nav-btn" activeProps={{ 'aria-current': 'page' }}>Regalos</Link>}
          {showRsvp && <button type="button" className="sv-nav-btn is-fill" onClick={rsvp.open}><span className="sv-long">Confirmar asistencia</span><span className="sv-short">Confirmar</span></button>}
          {(showInvitation || showGifts || showRsvp) && <button type="button" className="sv-nav-burger" aria-label={open ? 'Cerrar el menú' : 'Abrir el menú'} aria-expanded={open} aria-controls="ej-bar-menu" onClick={() => setOpen(o => !o)}>{open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}</button>}
        </div>
      </nav>
      <div id="ej-bar-menu" className="sv-menu" hidden={!open}>
        {showInvitation && <Link to={to(site.homePath)} hash="top" className="menu-row" onClick={() => setOpen(false)}><span className="menu-tile"><Mail size={22} strokeWidth={1.4} aria-hidden="true" /></span><span><small>Los detalles</small><strong>Invitación</strong></span></Link>}
        {showGifts && <Link to={to(site.giftsPath)} className="menu-row" onClick={() => setOpen(false)}><span className="menu-tile"><Gift size={22} strokeWidth={1.4} aria-hidden="true" /></span><span><small>Lista de regalos</small><strong>Regalos</strong></span></Link>}
        {showRsvp && <button type="button" className="menu-row" onClick={() => { setOpen(false); rsvp.open(); }}><span className="menu-tile"><CalendarCheck size={22} strokeWidth={1.4} aria-hidden="true" /></span><span><small>{site.rsvp.deadline ? `Antes del ${site.rsvp.deadline}` : 'Contanos si venís'}</small><strong>Confirmar asistencia</strong></span></button>}
        <Link to={to(site.exit.href)} className="menu-row is-exit" onClick={() => setOpen(false)}><span className="menu-tile"><ArrowLeft size={22} strokeWidth={1.4} aria-hidden="true" /></span><span><strong>{site.exit.label}</strong></span></Link>
      </div>
    </header>
  );
}

/* Títulos y nombres en un solo renglón: si un texto corto no entra en su ancho, se achica lo justo (hasta un 72 %) para que entre; si aun así no entra, queda en dos
   renglones parejos (text-wrap: balance). Se recalcula al cambiar el ancho, el contenido o cuando carga la tipografía. */
const ONE_LINE = '.iv-h2, .iv-dress-title, .iv-cover-title';
function useFitOneLine(root: RefObject<HTMLElement | null>, selector: string, minScale = 0.72) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let raf = 0;
    const fit = () => {
      el.querySelectorAll<HTMLElement>(selector).forEach(n => {
        n.style.fontSize = ''; n.style.whiteSpace = '';
        if (!n.clientWidth) return;
        n.style.whiteSpace = 'nowrap';
        if (n.scrollWidth > n.clientWidth + 1) {
          const base = parseFloat(getComputedStyle(n).fontSize);
          // Con prioridad: varios títulos fijan su tamaño con !important en invitacion.css y un estilo en línea común no les ganaría.
          n.style.setProperty('font-size', `${Math.floor(base * Math.max(minScale, n.clientWidth / n.scrollWidth) * 100) / 100}px`, 'important');
          if (n.scrollWidth > n.clientWidth + 1) n.style.whiteSpace = ''; // sigue sin entrar: se parte en dos renglones parejos
        }
      });
    };
    const run = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(fit); };
    run();
    const ro = new ResizeObserver(run); ro.observe(el);
    const mo = new MutationObserver(run); mo.observe(el, { childList: true, subtree: true, characterData: true });
    void document.fonts?.ready.then(run);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); };
  }, [root, selector, minScale]);
}

export function SiteShell({ children }: { children: ReactNode }) {
  const site = useSite();
  const windowMode = useWindowMode();
  const rootRef = useRef<HTMLDivElement>(null);
  useFitOneLine(rootRef, ONE_LINE);
  return <RsvpProvider><div ref={rootRef} className={`dm-root${windowMode ? ' is-window' : ''}`}>
    <a className="skip-link" href="#main">Ir al contenido</a>
    <SiteNav />
    <main id="main">{children}</main>
    <footer className="iv-footer"><div className="iv-wrap">
      <Link to="/" className="iv-footer-brand seed-logo" aria-label="Weda, volver a la página principal"><WedaLogo /></Link>
      <p>{site.kind === 'demo'
        ? 'Este sitio fue creado con Weda.'
        : `Sitio de ${site.names} creado con Weda.`}</p>
      {site.kind === 'demo' && <Link to="/crear/cuenta" className="iv-footer-cta">Empezar</Link>}
      <span>© 2026 Weda</span>
    </div></footer>
  </div></RsvpProvider>;
}
