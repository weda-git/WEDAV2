import { useEffect, useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { ArrowRight, ChevronRight, Gift, Heart, LayoutGrid, Lock, Users } from 'lucide-react';
import { CoupleDialog } from '@/components/panel/couple-form';
import { GetStarted } from '@/components/panel/get-started';
import { coupleLabel } from '@/lib/weda/logic';
import { operates, planForOperation, type Operation } from '@/lib/weda/plans';
import { useRemote } from '@/lib/weda/remote';
import { useAppState } from '@/lib/weda/store';

const fmtLong = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
const daysTo = (d: string) => Math.ceil((new Date(`${d}T00:00:00`).getTime() - new Date(new Date().toDateString()).getTime()) / 86_400_000);

export const Route = createFileRoute('/panel/')({
  // «?editar=datos» abre «Datos del casamiento» al entrar (lo usa el pendiente «Definí la fecha» del diálogo de publicar).
  validateSearch: (q: Record<string, unknown>): { editar?: 'datos' } => (q['editar'] === 'datos' ? { editar: 'datos' } : {}),
  component: Home,
});

/* Inicio (diseño de la dueña, 2026-10-28; rediseño 2026-11-21): encabezado con los nombres y la foto de la pareja, el avance y los tres pasos
   (regalos → sitio → publicación) con el paso actual destacado y, separada, la organización que no se publica.
   Sin la foto en arco (2026-11-21): repetía la del perfil y se metía en el bloque de pasos. */
function Home() {
  const s = useAppState();
  // «¡Bienvenidos!» la primera vez de cada cuenta (2026-11-29): al terminar el alta, o la primera vez que esa cuenta entra al Inicio en este
  // navegador. Desde la segunda, «Hola de nuevo». La marca va por cuenta (antes era una sola por navegador y una cuenta nueva podía recibir
  // «Hola de nuevo»). El Inicio se arma recién en el cliente (el panel espera la sesión), así que se puede leer al montar.
  // La decisión vale para toda la primera visita (2026-12-01): el Inicio puede armarse dos veces al entrar y la segunda ya no veía la marca.
  const userEmail = useRemote().user?.email ?? s.email;
  const [firstVisit] = useState(() => {
    try {
      const key = `weda-welcomed:${(userEmail || 'sin-cuenta').toLowerCase()}`;
      if (sessionStorage.getItem('weda-welcome-session') === key) return true;
      const first = sessionStorage.getItem('weda-just-onboarded') === '1' || !localStorage.getItem(key);
      localStorage.setItem(key, '1');
      if (first) sessionStorage.setItem('weda-welcome-session', key);
      return first;
    } catch { return false; }
  });
  useEffect(() => { try { sessionStorage.removeItem('weda-just-onboarded'); } catch { /* sin almacenamiento */ } }, []);
  const access = useRemote().access;
  const navigate = useNavigate();
  const { editar } = Route.useSearch();
  const [editing, setEditing] = useState(editar === 'datos');
  // Ya estando en el Inicio (por ejemplo, desde el diálogo de publicar) el parámetro cambia sin montar la pantalla de nuevo: se abre igual.
  useEffect(() => { if (editar === 'datos') setEditing(true); }, [editar]);
  const closeEditing = () => { setEditing(false); if (editar) void navigate({ to: '/panel', search: {}, replace: true }); };
  // ONB-06 (D7): las parejas que se registraron antes no tienen WhatsApp. Un aviso que se puede cerrar (se recuerda en este navegador).
  const [waHidden, setWaHidden] = useState(() => { try { return window.localStorage.getItem('weda-wa-nudge') === 'off'; } catch { return false; } });
  const hideWa = () => { setWaHidden(true); try { window.localStorage.setItem('weda-wa-nudge', 'off'); } catch { /* sin almacenamiento: se oculta igual hasta recargar */ } };
  const askWa = s.onboarded && !s.couple.whatsapp && !waHidden;

  type Tile = { key: string; title: string; text: string; Icon: typeof Gift; tone?: string; to?: string; search?: Record<string, string>; op?: Operation; onClick?: () => void };
  /* Administración de fondo. No se publica y no hace falta para publicar. */
  const manage: Tile[] = [
    { key: 'invitados', title: 'Invitados', text: 'Cargá tu lista y seguí las confirmaciones.', Icon: Users, tone: 'sage', to: '/panel/invitados', op: 'guests' },
    { key: 'mesas', title: 'Mesas y grupos', text: 'Organizá dónde se sienta cada persona.', Icon: LayoutGrid, tone: 'sage', to: '/panel/invitados', search: { vista: 'mesas' }, op: 'groups' },
  ];

  const renderTile = ({ title, text, Icon, tone, to, search, op, onClick }: Tile) => {
    // Se ven y se recorren siempre; operar exige Celebración publicada y vigente (BR-62).
    const locked = !!op && !operates(access, op);
    const body = (
      <>
        <span className={`hm-ico${tone ? ` is-${tone}` : ''}`} aria-hidden="true"><Icon size={22} strokeWidth={1.5} /></span>
        <span className="hm-text">
          <strong>{title}</strong>
          <span>{text}</span>
          {locked && <em className="hm-tag is-lock"><Lock size={12} aria-hidden="true" /> Se habilita con {planForOperation(op)?.name}</em>}
        </span>
        <ArrowRight size={18} className="hm-go is-arrow" aria-hidden="true" />
        <ChevronRight size={20} className="hm-go is-chev" aria-hidden="true" />
      </>
    );
    return to
      ? <Link to={to as never} {...(search ? { search: search as never } : {})} className="hm-tile">{body}</Link>
      : <button type="button" className="hm-tile" onClick={onClick}>{body}</button>;
  };

  return (
    <div className="pn-page pn-journey hx-home">
      {/* Encabezado con calidez (2026-12-01, referencias de la dueña): la foto de la pareja, el saludo con sus nombres, la fecha con
          cuántos días faltan y una ramita de olivo. */}
      <header className="hx-hero hx-warm">
        <span className="hx-icon" aria-hidden="true"><Heart size={22} strokeWidth={1.8} /></span>
        <div className="hx-hero-copy">
          <h1>{firstVisit ? '¡Bienvenidos,' : 'Hola de nuevo,'}<br /><span>{coupleLabel(s.couple)}{firstVisit ? '!' : ''}</span></h1>
          {s.date && <p className="hx-date">{fmtLong(s.date)}{daysTo(s.date) > 0 ? <span> · faltan {daysTo(s.date)} días</span> : null}</p>}
        </div>
      </header>

      {askWa && (
        <section className="pn-wa-nudge" aria-label="Tu WhatsApp">
          <p><strong>Sumá tu WhatsApp.</strong> Así podemos ayudarte rápido si necesitás algo con tu cuenta. No lo publicamos.</p>
          <button type="button" className="pn-btn is-small" onClick={() => setEditing(true)}>Sumar mi WhatsApp</button>
          <button type="button" className="pn-link is-muted" onClick={hideWa}>Ahora no</button>
        </section>
      )}

      <GetStarted />

      {/* Rediseño 2026-11-21: los accesos «Diseñá tu invitación» y «Elegí qué publicar» repetían los pasos 2 y 3 de arriba; se sacaron
          (siguen en los pasos, en el menú y en «Publicar»). La organización queda como una lista liviana, separada de lo que se publica. */}
      <section className="hm-manage" aria-labelledby="hm-manage-title">
        <div className="hm-head">
          <h2 id="hm-manage-title">Organización</h2>
          <p className="pn-sub">No se publica: es para vos.</p>
        </div>
        <ul className="hm-grid">
          {manage.map(tile => <li key={tile.key}>{renderTile(tile)}</li>)}
        </ul>
      </section>

      {editing && <CoupleDialog open onClose={closeEditing} />}
    </div>
  );
}
