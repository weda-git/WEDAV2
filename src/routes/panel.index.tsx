import { useEffect, useState } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { CoupleDialog } from '@/components/panel/couple-form';
import { GetStarted, HomeHero } from '@/components/panel/get-started';
import { coupleLabel } from '@/lib/weda/logic';
import { useRemote } from '@/lib/weda/remote';
import { useAppState } from '@/lib/weda/store';
import '@/panel-inicio.css';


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


  return (
    <div className="pn-page ic-home">
      {/* Inicio en cajas (2026-12-09, referencia de la dueña: designbookmark.com/motion en fondo claro): bienvenida y tres pasos. */}
      <HomeHero greeting={firstVisit ? '¡Bienvenidos,' : 'Hola,'} names={coupleLabel(s.couple)} firstVisit={firstVisit} />
      {askWa && (
        <section className="ic-card ic-wa" aria-label="Tu WhatsApp">
          <div className="ic-wa-body">
            <h2 className="ic-t">Sumá tu WhatsApp</h2>
            <p>Así podemos ayudarte rápido si necesitás algo con tu cuenta. No lo publicamos.</p>
          </div>
          <div className="ic-acts">
            <button type="button" className="ic-btn is-small is-ghost" onClick={hideWa}>Ahora no</button>
            <button type="button" className="ic-btn is-small" onClick={() => setEditing(true)}>Sumar mi WhatsApp</button>
          </div>
        </section>
      )}
      <GetStarted />
      {editing && <CoupleDialog open onClose={closeEditing} />}
    </div>
  );
}
