import { useEffect, useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { CalendarHeart, Database, Gift, Users } from 'lucide-react';
import { CoupleDialog } from '@/components/panel/couple-form';
import { GetStarted } from '@/components/panel/get-started';
import { contributionsFromServer, countsAsGift, coupleLabel, guestStats } from '@/lib/weda/logic';
import { formatMoney } from '@/lib/weda/money';
import { api, useRemote } from '@/lib/weda/remote';
import { useAppState } from '@/lib/weda/store';

const fmtLong = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
const daysTo = (d: string) => Math.ceil((new Date(`${d}T00:00:00`).getTime() - new Date(new Date().toDateString()).getTime()) / 86_400_000);

export const Route = createFileRoute('/panel/')({
  // «?editar=datos» abre «Datos del casamiento» al entrar (lo usa el pendiente «Definí la fecha» del diálogo de publicar).
  validateSearch: (q: Record<string, unknown>): { editar?: 'datos' } => (q['editar'] === 'datos' ? { editar: 'datos' } : {}),
  component: Home,
});

/* Adorno del saludo (rediseño 2026-12-02): dos alianzas sobre una cinta de seda, chico y tenue, arriba a la derecha. Dibujado en SVG
   para que pese poco y no compita con el título. */
function Rings() {
  return (
    <svg className="hd-rings" viewBox="0 0 160 96" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="hd-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#efd9ae" /><stop offset=".5" stopColor="#c9a467" /><stop offset="1" stopColor="#a98446" />
        </linearGradient>
        <linearGradient id="hd-silk" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#efe3d3" stopOpacity="0" /><stop offset=".35" stopColor="#ecdcc6" /><stop offset="1" stopColor="#f4ebdf" stopOpacity=".2" />
        </linearGradient>
      </defs>
      <path d="M2 30 C 40 6, 70 58, 104 30 S 150 4, 160 18 L 160 32 C 148 22, 132 38, 106 46 C 72 74, 42 22, 2 44 Z" fill="url(#hd-silk)" />
      <ellipse cx="74" cy="66" rx="22" ry="12" fill="none" stroke="url(#hd-gold)" strokeWidth="5" />
      <ellipse cx="100" cy="62" rx="22" ry="12" fill="none" stroke="url(#hd-gold)" strokeWidth="5" transform="rotate(-14 100 62)" />
      <ellipse cx="74" cy="64" rx="22" ry="12" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.2" />
    </svg>
  );
}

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

  // Números reales del casamiento (docs/auditoria-ux-mobile-2026-12-01.md §5): regalos en la lista, lo recaudado y las confirmaciones.
  const remote = useRemote();
  const [raised, setRaised] = useState<{ ars: number; usd: number; n: number } | null>(null);
  useEffect(() => {
    if (!remote.user) return;
    let alive = true;
    api<{ contributions: unknown }>('GET', '/api/contributions').then(r => {
      if (!alive) return;
      const list = contributionsFromServer(r.contributions).filter(countsAsGift);
      setRaised({ ars: list.filter(c => (c.currency ?? 'ARS') === 'ARS').reduce((n, c) => n + c.total, 0), usd: list.filter(c => c.currency === 'USD').reduce((n, c) => n + c.total, 0), n: list.length });
    }).catch(() => undefined);
    return () => { alive = false; };
  }, [remote.user]);
  const gs = guestStats(s);
  const money = raised ? (raised.usd && !raised.ars ? formatMoney(raised.usd, 'USD') : formatMoney(raised.ars, 'ARS')) : '—';

  return (
    <div className="pn-page pn-journey hd-home">
      <header className="hd-head">
        <Rings />
        <h1>{firstVisit ? '¡Bienvenidos,' : 'Hola,'} <span>{coupleLabel(s.couple)}{firstVisit ? '!' : ''}</span></h1>
        {s.date && <p className="hd-date"><CalendarHeart size={15} aria-hidden="true" />{fmtLong(s.date)}{daysTo(s.date) > 0 ? ` · faltan ${daysTo(s.date)} días` : ''}</p>}
      </header>

      {askWa && (
        <section className="pn-wa-nudge" aria-label="Tu WhatsApp">
          <p><strong>Sumá tu WhatsApp.</strong> Así podemos ayudarte rápido si necesitás algo con tu cuenta. No lo publicamos.</p>
          <button type="button" className="pn-btn is-small" onClick={() => setEditing(true)}>Sumar mi WhatsApp</button>
          <button type="button" className="pn-link is-muted" onClick={hideWa}>Ahora no</button>
        </section>
      )}

      <GetStarted />

      <ul className="hd-metrics" aria-label="Tu casamiento en números">
        <li><Link to="/panel/regalos"><Gift size={20} strokeWidth={1.6} aria-hidden="true" /><strong>{s.gifts.items.length}</strong><span>Regalos</span></Link></li>
        <li><Link to="/panel/regalos" search={{ tab: 'aportes' } as never}><Database size={20} strokeWidth={1.6} aria-hidden="true" /><strong>{money}</strong><span>{raised?.n ? `${raised.n} ${raised.n === 1 ? 'aporte' : 'aportes'}` : 'Recaudado'}</span></Link></li>
        <li><Link to="/panel/invitados"><Users size={20} strokeWidth={1.6} aria-hidden="true" /><strong>{gs.confirmed}</strong><span>{gs.total ? `de ${gs.total} confirmados` : 'Confirmados'}</span></Link></li>
      </ul>

      {editing && <CoupleDialog open onClose={closeEditing} />}
    </div>
  );
}
