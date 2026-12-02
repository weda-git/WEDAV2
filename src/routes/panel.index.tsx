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
    <svg className="hd-rings" viewBox="0 0 520 200" preserveAspectRatio="xMaxYMin meet" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="hd-silk" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ecdcc8" stopOpacity="0" /><stop offset=".25" stopColor="#ecdac4" stopOpacity=".75" />
          <stop offset=".55" stopColor="#f5e9da" /><stop offset=".78" stopColor="#e3cbb0" /><stop offset="1" stopColor="#f2e4d3" stopOpacity=".6" />
        </linearGradient>
        <linearGradient id="hd-silk-hi" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="hd-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff2d2" /><stop offset=".22" stopColor="#e8c47c" /><stop offset=".48" stopColor="#b8893d" />
          <stop offset=".7" stopColor="#f0d390" /><stop offset="1" stopColor="#97702f" />
        </linearGradient>
        <filter id="hd-blur" x="-30%" y="-80%" width="160%" height="260%"><feGaussianBlur stdDeviation="5" /></filter>
        <clipPath id="hd-over"><rect x="374" y="138" width="34" height="34" /></clipPath>
      </defs>
      {/* Cinta de seda: entra suave desde la izquierda, hace un pliegue y sale por arriba a la derecha. */}
      <path d="M0 176 C 90 160, 150 128, 232 124 C 312 120, 334 74, 402 52 C 452 36, 492 18, 520 0 L 520 24 C 490 42, 454 60, 412 74 C 344 98, 320 146, 238 148 C 158 150, 92 170, 0 188 Z" fill="url(#hd-silk)" />
      <path d="M40 172 C 120 156, 170 132, 236 130 C 306 128, 332 84, 398 62" fill="none" stroke="url(#hd-silk-hi)" strokeWidth="2.2" strokeLinecap="round" />
      {/* Alianzas entrelazadas con sombra suave. */}
      <ellipse cx="380" cy="176" rx="82" ry="7" fill="#6b5a3a" opacity=".16" filter="url(#hd-blur)" />
      <g fill="none" strokeLinecap="round">
        <ellipse cx="350" cy="146" rx="46" ry="25" stroke="url(#hd-gold)" strokeWidth="9" transform="rotate(-6 350 146)" />
        <ellipse cx="350" cy="146" rx="41" ry="20.5" stroke="#8d6a2e" strokeOpacity=".35" strokeWidth="1.2" transform="rotate(-6 350 146)" />
        <ellipse cx="350" cy="146" rx="46" ry="25" stroke="#fff" strokeOpacity=".75" strokeWidth="1.6" strokeDasharray="34 400" strokeDashoffset="-150" transform="rotate(-6 350 146)" />
        <ellipse cx="410" cy="134" rx="46" ry="25" stroke="url(#hd-gold)" strokeWidth="9" transform="rotate(-18 410 134)" />
        <ellipse cx="410" cy="134" rx="41" ry="20.5" stroke="#8d6a2e" strokeOpacity=".35" strokeWidth="1.2" transform="rotate(-18 410 134)" />
        <ellipse cx="410" cy="134" rx="46" ry="25" stroke="#fff" strokeOpacity=".75" strokeWidth="1.6" strokeDasharray="34 400" strokeDashoffset="-150" transform="rotate(-18 410 134)" />
        <ellipse cx="350" cy="146" rx="46" ry="25" stroke="url(#hd-gold)" strokeWidth="9" transform="rotate(-6 350 146)" clipPath="url(#hd-over)" />
      </g>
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
