import { trackOnce } from '@/lib/analytics';
import { giftsStage, siteStage } from '@/lib/weda/journey';
import { useEffect, useState } from 'react';
import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { ChevronDown, CircleHelp, Eye, Gift, Globe, Heart, House, Mail, Users } from 'lucide-react';
import { useAportesCount } from '@/lib/weda/aportes-count';
import { asGiftTab, GIFT_TABS } from '@/lib/weda/gift-tabs';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { SideMenuIcon } from '@/components/panel/side-menu-icon';
import { PlansProvider, PreviewFrame, ToastProvider, usePlans } from '@/components/panel/ui';
import { coupleLabel, publicPages, resolvePhoto, sitePath } from '@/lib/weda/logic';
import { openPreview, OPEN_PREVIEW, type PreviewRequest } from '@/lib/weda/preview-event';
import { formatPrice, PLANS, TRIAL_DAYS } from '@/lib/weda/plans';
import { ensureRemote, errorText, hasUnsaved, dismissNotice, reloadFromServer, retrySave, useRemote } from '@/lib/weda/remote';
import { useAppSelector, useAppState, useHydrated, useStorageFull } from '@/lib/weda/store';
import { isLive } from '@/lib/weda/payments';
import { WedaLogo } from '@/components/weda-logo';
import { ImpersonationBar } from '@/components/admin/impersonation-bar';

export const Route = createFileRoute('/panel')({
  head: () => ({
    meta: [
      { title: 'Mi evento • Weda' },
      // Panel de una demo con datos locales: no debe indexarse.
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
  component: PanelLayout,
});

type NavItem = { to: string; label: string; icon: typeof House; end?: boolean };
const NAV: NavItem[] = [
  { to: '/panel', label: 'Inicio', icon: House, end: true },
  { to: '/panel/regalos', label: 'Regalos', icon: Gift },
  { to: '/panel/sitio', label: 'Tu sitio', icon: Globe },
  { to: '/panel/invitados', label: 'Invitados', icon: Users },
];
/* Perfil de la pareja arriba del menú: la misma foto que usa la portada, los nombres y el estado. «Publicada» solo con cuenta: la publicación
   real la hace el servidor (sin cuenta no hay página en Internet, aunque quede una publicación vieja guardada en este navegador).
   Es un enlace a /panel/perfil (datos del casamiento y cuenta). En escritorio va en el menú; en celular, como avatar arriba (`compact`). */
function Profile({ compact = false }: { compact?: boolean }) {
  const photo = useAppSelector(s => s.photo);
  const couple = useAppSelector(s => s.couple);
  const online = !!useRemote().user;
  const status = useAppSelector(s => isLive(s)) && online ? 'Publicado' : 'Borrador';
  const date = useAppSelector(s => s.date);
  const when = date ? new Date(`${date}T12:00:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' }) : status;
  const img = <img className="pn-profile-img" src={resolvePhoto(photo)} alt="" />;
  if (compact) return (
    <Link to="/panel/perfil" className="pn-top-avatar" activeProps={{ 'aria-current': 'page' }} aria-label={`Perfil de ${coupleLabel(couple)}`}>
      {img}
      <span className="pn-top-id" aria-hidden="true"><span className="pn-profile-names">{coupleLabel(couple)}</span><span className="pn-profile-meta">{status}</span></span>
    </Link>
  );
  return (
    <Link to="/panel/perfil" className="pn-profile" activeProps={{ 'aria-current': 'page' }} title="Perfil" aria-label={`Perfil de ${coupleLabel(couple)}`}>
      {img}
      <span className="pn-profile-text">
        <span className="pn-profile-names">{coupleLabel(couple)}</span>
        <span className="pn-profile-meta"><span>{when}</span></span>
      </span>
    </Link>
  );
}

/* Arriba del menú (referencia de la dueña, 2026-11-29): las iniciales de la pareja y el estado de su sitio. */
function SideBrand() {
  const couple = useAppSelector(s => s.couple);
  const online = !!useRemote().user;
  const live = useAppSelector(s => isLive(s)) && online;
  const ini = (v: string) => v.trim().charAt(0).toUpperCase() || '·';
  return (
    <Link to="/panel" className="pn-brand" aria-label={`${coupleLabel(couple)}, ir al inicio`}>
      <span className="pn-brand-mono" aria-hidden="true">{ini(couple.first)} &amp; {ini(couple.second)}</span>
      <span className={`pn-brand-status${live ? ' is-live' : ''}`}><span aria-hidden="true" />{live ? 'Publicado' : 'Borrador'}</span>
    </Link>
  );
}

const PAGE_NAMES: Record<string, string> = { '/panel/regalos': 'Regalos', '/panel/sitio': 'Tu sitio', '/panel/invitados': 'Invitados', '/panel/mesas': 'Mesas', '/panel/perfil': 'Perfil', '/panel/pago': 'Plan', '/panel/vista-previa': 'Vista previa' };
/* Miga de pan de la barra de arriba: Inicio / sección / pestaña. */
function Crumbs() {
  const pathname = useRouterState({ select: s => s.location.pathname });
  const tab = useRouterState({ select: s => asGiftTab((s.location.search as Record<string, unknown>)['tab']) });
  const page = PAGE_NAMES[pathname.replace(/\/$/, '')];
  const sub = pathname.startsWith('/panel/regalos') ? GIFT_TABS.find(t => t.id === (tab ?? 'lista'))?.label : undefined;
  return (
    <nav className="pn-crumbs" aria-label="Estás en">
      <ol>
        <li>{page ? <Link to="/panel">Inicio</Link> : <span aria-current="page">Inicio</span>}</li>
        {page && <li>{sub ? <Link to={pathname as never}>{page}</Link> : <span aria-current="page">{page}</span>}</li>}
        {sub && <li><span aria-current="page">{sub}</span></li>}
      </ol>
    </nav>
  );
}

/* Debajo de «Regalos», sus cuatro secciones (con cuántos regalos y aportes hay). */
function GiftsSubnav() {
  const items = useAppSelector(s => s.gifts.items.length);
  const aportes = useAportesCount();
  const tab = useRouterState({ select: s => asGiftTab((s.location.search as Record<string, unknown>)['tab']) }) ?? 'lista';
  return (
    <ul className="pn-subnav">
      {GIFT_TABS.map(t => {
        const n = t.id === 'lista' ? items : t.id === 'aportes' ? aportes : null;
        return (
          <li key={t.id}>
            <Link to="/panel/regalos" search={(t.id === 'lista' ? {} : { tab: t.id }) as never} className="pn-subnav-link" aria-current={tab === t.id ? 'page' : undefined}>
              <span>{t.label}</span>{n ? <small>{n}</small> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/* Vista previa: el micrositio REAL con tus datos, en un pop-up, tal como lo recibe un invitado: invitación, «Regalos» y «RSVP» se recorren con la barra del propio micrositio.
   No hay selector de página (la invitación incluye todo). Solo se elige cómo verlo: en compu, web o celular; en el celular, formato celular.
   `req.page` es solo desde dónde abre: «gifts» arranca en la lista de regalos (si el plan no incluye una de las dos páginas, abre la otra). */
function PreviewDialog({ req, onClose }: { req: PreviewRequest; onClose: () => void }) {
  const s = useAppState();
  const pages = publicPages(s.planId);
  const first = req.page === 'home' && !pages.invitation ? 'gifts' : req.page === 'gifts' && !pages.gifts ? 'home' : req.page;
  const wide = typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches;
  const [device, setDevice] = useState<'mobile' | 'desktop'>(wide ? 'desktop' : 'mobile');
  const path = first === 'gifts' ? `${sitePath(s)}/regalos` : sitePath(s);
  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      {/* El foco entra al diálogo y no al iframe de la página: así Escape lo cierra y el teclado no queda atrapado dentro de la página embebida. */}
      <DialogContent className={`pn-dialog is-pv is-${device}`} onOpenAutoFocus={e => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}>
        <DialogTitle>Vista previa</DialogTitle>
        <DialogDescription>Así recibe tu casamiento un invitado, con tus datos. Todavía no está publicado.</DialogDescription>
        {wide && (
          <div className="pn-pv-tools">
            <div className="pn-switch is-small" role="group" aria-label="Cómo verla">
              <button type="button" className={device === 'desktop' ? 'on' : ''} aria-pressed={device === 'desktop'} onClick={() => setDevice('desktop')}>Web</button>
              <button type="button" className={device === 'mobile' ? 'on' : ''} aria-pressed={device === 'mobile'} onClick={() => setDevice('mobile')}>Celular</button>
            </div>
          </div>
        )}
        <PreviewFrame path={path} device={device} {...(first === 'home' && req.anchor !== undefined ? { anchor: req.anchor } : {})} />
      </DialogContent>
    </Dialog>
  );
}

/* Arriba a la derecha, junto a «Vista previa». Sin publicar es la acción «Publicar» (verde). Publicada pasa a ser el ESTADO de la página
   («● Publicada» o «● Despublicada»), y al tocarlo abre «Tu publicación», donde se controla: ver, copiar el link, actualizarla o bajarla.
   Con cambios guardados que la página todavía no muestra (lo dice el servidor), el estado suma un puntito; nunca dice «Publicar cambios»
   (decisión de la dueña, 2026-11-23). */
function PublishButton() {
  const plans = usePlans();
  const state = useAppState();
  const remote = useRemote();
  const online = !!remote.user;
  const live = isLive(state) && online;
  const down = online && !!state.publication && !live;
  const pending = live && remote.publication?.pendingChanges === true;
  if (!live && !down) return <button type="button" className="pn-btn pn-publish-btn" onClick={plans.open}><Heart size={16} aria-hidden="true" /><span>Publicar</span></button>;
  const label = live ? 'Publicado' : 'Despublicado';
  return (
    <button type="button" className={`pn-btn pn-publish-btn is-status${live ? ' is-live' : ' is-down'}`} onClick={plans.open}
      aria-label={pending ? `${label}: hay cambios que tus invitados todavía no ven` : label}>
      <span className="pn-status-dot" aria-hidden="true" /><span>{label}</span>
      {pending && <span className="pn-status-badge" aria-hidden="true" />}
    </button>
  );
}

/* Ayuda: preguntas frecuentes (cada respuesta se abre al tocar la pregunta) y el correo de consultas. Precios y duración salen de `plans.ts`.
   Respuestas definidas por la dueña (2026-10-28). */
function HelpDialog({ onClose }: { onClose: () => void }) {
  const prices = PLANS.map(p => `${p.name} ${formatPrice(p.price)}`).join(', ');
  const faq: [string, string][] = [
    ['¿Cuánto cuesta y cuándo pago?', `Tenés ${TRIAL_DAYS} días para armar todo gratis, sin tarjeta. Cuando está listo, elegís un plan y pagás una sola vez: ${prices}. Al confirmarse el pago, tu sitio se publica.`],
    ['¿Qué pasa si no contrato en esos días?', 'Tu proyecto queda guardado y en pausa: lo podés ver, pero no editar ni publicar. Elegís un plan cuando quieras y seguís desde donde lo dejaste.'],
    ['¿Puedo cambiar de plan después de publicar?', 'Por ahora no: el plan que elegís al publicar no se puede cambiar después de contratarlo.'],
    ['¿Cómo comparto mi sitio?', 'Al publicar se genera el link de tu sitio. Lo podés mandar a todos tus contactos.'],
    ['¿Cómo recibo los regalos?', 'Cargás el alias de tu cuenta en Regalos → Datos de cobro. Tus invitados eligen un regalo, te transfieren directo a esa cuenta y adjuntan el comprobante. No hay comisión: el dinero va directo a tu banco y podés validar cada regalo con su comprobante.'],
    ['¿Dónde veo los regalos que recibí?', 'En Regalos → Aportes recibidos: quién te hizo el regalo, qué regalos eligió (puede ser más de uno), el monto, la fecha y el comprobante.'],
    ['¿Puedo editar mi sitio después de publicarlo?', 'Sí, cuando quieras. Lo que cambies se ve en tu sitio cuando lo actualizás: tocá «Publicado», arriba a la derecha, y después «Actualizar mi sitio».'],
    ['¿Cuánto tiempo queda online mi sitio?', 'No vence: es un pago único, sin renovaciones. Tu sitio y tu link siguen activos y lo podés seguir usando.'],
  ];
  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="pn-dialog">
        <DialogTitle>Ayuda</DialogTitle>
        <DialogDescription>Preguntas frecuentes</DialogDescription>
        <div className="pn-faq">
          {faq.map(([q, a]) => (
            <details key={q}>
              <summary>{q}<ChevronDown size={18} aria-hidden="true" /></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <p className="pn-contact"><Mail size={16} aria-hidden="true" /><span>¿Necesitás ayuda? Escribinos a <a className="pn-link" href="mailto:hola@weda.app">hola@weda.app</a></span></p>
        <div className="pn-actions is-end"><button type="button" className="pn-btn" onClick={onClose}>Entendido</button></div>
      </DialogContent>
    </Dialog>
  );
}

/* Estado del guardado en la cuenta: nunca dice «guardado» sin que el servidor lo haya confirmado. Sin sesión no muestra nada (modo demostración). */
function SyncBanner() {
  const r = useRemote();
  if (r.save === 'conflict') return (
    <p className="pn-banner" role="alert">{errorText('revision_conflict')} Para no pisar esos cambios, dejamos de guardar acá. <button type="button" className="pn-link" onClick={() => { void reloadFromServer(); }}>Recargar lo guardado</button></p>
  );
  if (r.save === 'error') return (
    <p className="pn-banner" role="alert">No pudimos guardar tus últimos cambios en tu cuenta ({errorText(r.error)}) Siguen en este navegador y vamos a reintentar. <button type="button" className="pn-link" onClick={retrySave}>Reintentar ahora</button></p>
  );
  if (r.notice) return <p className="pn-banner is-info" role="status">{r.notice} <button type="button" className="pn-link" onClick={dismissNotice}>Entendido</button></p>;
  if (r.user) return <p className="pn-sr" role="status" aria-live="polite">{r.save === 'saving' ? 'Guardando…' : r.save === 'saved' ? 'Cambios guardados en tu cuenta' : ''}</p>;
  return null;
}

/* Trial y pausa (PAY-07, BR-63, BR-64): solo cuando el período gratuito terminó, que el proyecto quedó guardado (durante la prueba no se muestra nada desde el 2026-11-23). El estado lo
   calcula el servidor (`access`); acá solo se muestra, sin ventanas que interrumpan. Sin cuenta (borrador local) no hay trial que mostrar. */
function TrialBanner() {
  const access = useRemote().access;
  const plans = usePlans();
  if (!access?.trialEndsAt || (access.state !== 'trial' && access.state !== 'paused')) return null;
  if (access.state === 'paused') return (
    <p className="pn-banner is-info pn-trial-end" role="status"><strong>Terminó tu período gratuito.</strong> Tu proyecto está guardado. Elegí un plan para publicarlo y seguir editando. <button type="button" className="pn-link" onClick={plans.open}>Elegir plan</button></p>
  );
  // Sin el aviso «Prueba gratis: te quedan…» durante la prueba (pedido de la dueña, 2026-11-23). Queda solo el aviso de cuando terminó.
  return null;
}

/** Embudo: avances que se ven en el panel (una vez por navegador). Sin efecto si la analítica está apagada (analytics.ts). */
function FunnelProgress() {
  const s = useAppState();
  const gifts = giftsStage(s).status, site = siteStage(s).status;
  useEffect(() => {
    if (s.gifts.items.length > 0) trackOnce('gift_list_started');
    if (gifts === 'done') trackOnce('gift_list_completed');
    if (site === 'done') trackOnce('microsite_completed');
  }, [s.gifts.items.length, gifts, site]);
  return null;
}

function PanelLayout() {
  const navigate = useNavigate();
  // Solo lo que usa el contenedor: así escribir en el editor o los invitados no lo vuelve a dibujar.
  const onboarded = useAppSelector(s => s.onboarded);
  const hydrated = useHydrated();
  const full = useStorageFull();
  const [help, setHelp] = useState(false);
  // Menú lateral (solo en web): abierto o recogido en una columna de íconos. Se recuerda en este navegador.
  const [collapsed, setCollapsed] = useState(() => { try { return typeof window !== 'undefined' && window.localStorage.getItem('weda-side') === 'collapsed'; } catch { return false; } });
  const toggleSide = () => setCollapsed(c => { const next = !c; try { window.localStorage.setItem('weda-side', next ? 'collapsed' : 'open'); } catch { /* sin almacenamiento: queda solo en esta sesión */ } return next; });
  const [pv, setPv] = useState<PreviewRequest | null>(null);
  useEffect(() => {
    const open = (e: Event) => setPv((e as CustomEvent<PreviewRequest>).detail ?? { page: 'home' });
    window.addEventListener(OPEN_PREVIEW, open);
    return () => window.removeEventListener(OPEN_PREVIEW, open);
  }, []);
  const pathname = useRouterState({ select: s => s.location.pathname });
  const onPreview = pathname === '/panel/vista-previa';
  const onGifts = pathname === '/panel/regalos';

  // Sin evento no hay panel: se vuelve a crearlo. El plan no hace falta para entrar: se elige al publicar.
  // Primero se sabe si hay sesión (y se trae el casamiento de la cuenta): recién ahí se decide si falta crearlo.
  const remote = useRemote();
  useEffect(() => { void ensureRemote(); }, []);
  // Sin cuenta no hay panel (decisión de la dueña, 2026-11-06): se va a crear la cuenta o ingresar.
  useEffect(() => {
    if (!remote.settled) return;
    if (!remote.user) void navigate({ to: '/crear/cuenta', search: { modo: 'ingresar' }, replace: true }); // quien entra al panel ya tiene cuenta: va a ingresar
    else if (hydrated && !onboarded) void navigate({ to: '/crear', replace: true });
  }, [hydrated, remote.settled, remote.user, onboarded, navigate]);
  // Cambios sin confirmar por el servidor: avisa antes de cerrar la pestaña.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (hasUnsaved()) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  if (!hydrated || !remote.settled || !remote.user || !onboarded) return <div className="pn-root pn-root-wait"><p className="pn-loading" role="status">Cargando tu evento…</p></div>;

  return (
    <ToastProvider>
      <FunnelProgress />
      <PlansProvider>
      <div className="pn-root pn-app" data-side={collapsed ? 'collapsed' : 'open'}>
        <a className="skip-link" href="#main">Ir al contenido</a>
        <header className="pn-top">
          <Link to="/panel" className="seed-logo" aria-label="Weda, ir al inicio"><WedaLogo /></Link>
          <div className="pn-top-left">
            <button type="button" className="pn-side-toggle pn-top-toggle" onClick={toggleSide} aria-expanded={!collapsed} aria-controls="pn-side-nav" aria-label={collapsed ? 'Abrir el menú' : 'Recoger el menú'} title={collapsed ? 'Abrir el menú' : 'Recoger el menú'}><SideMenuIcon size={18} /></button>
            <Crumbs />
          </div>
          {/* Vista previa en todas las secciones: abre la página pública en un pop-up. «Regalos» va directo a la lista; el resto, al inicio de la invitación. */}
          <Profile compact />
          <div className="pn-top-actions">
            {!onPreview && <button type="button" className="pn-btn is-ghost pn-preview-btn" onClick={() => openPreview(onGifts ? 'gifts' : 'home')}><Eye size={16} aria-hidden="true" /><span>Vista previa</span></button>}
            <PublishButton />
          </div>
        </header>

        <aside className="pn-side">
          <div className="pn-side-top">
            <SideBrand />
          </div>
          <Profile />
          <nav aria-label="Secciones del panel" className="pn-nav" id="pn-side-nav">
            <div className="pn-nav-group">
              {NAV.map(n => {
                const link = (
                  <Link key={n.to} to={n.to as never} activeOptions={{ exact: !!n.end }} activeProps={{ 'aria-current': 'page' }} className="pn-nav-link" title={n.label}>
                    <n.icon size={20} strokeWidth={1.5} aria-hidden="true" />
                    <span>{n.label}</span>
                    {n.to === '/panel/regalos' && <ChevronDown size={16} className="pn-nav-caret" aria-hidden="true" />}
                  </Link>
                );
                if (n.to !== '/panel/regalos' || !onGifts) return link;
                return <div key={n.to} className="pn-nav-tree">{link}<GiftsSubnav /></div>;
              })}
            </div>
          </nav>
          <button type="button" className="pn-side-help" title="Ayuda" onClick={() => setHelp(true)}><CircleHelp size={20} strokeWidth={1.5} aria-hidden="true" /><span>Ayuda</span></button>
        </aside>

        <main id="main" className="pn-main">
          <ImpersonationBar />
          <SyncBanner />
          <TrialBanner />
          {full && <p className="pn-banner" role="alert">No hay más lugar para guardar fotos en este navegador. Quitá alguna foto: los últimos cambios no se guardaron.</p>}
          {/* BR-64: en pausa todo el panel queda en solo lectura (se ve, no se edita); contratar sigue disponible desde «Elegir plan» y «Publicar». */}
          {remote.access?.state === 'paused'
            ? <fieldset className="pn-readonly" disabled><legend className="pn-sr">Solo lectura: terminó el período gratuito</legend><Outlet /></fieldset>
            : <Outlet />}
        </main>
      </div>
      {help && <HelpDialog onClose={() => setHelp(false)} />}
      {pv && <PreviewDialog key={`${pv.page}-${pv.anchor ?? ''}`} req={pv} onClose={() => setPv(null)} />}
      </PlansProvider>
    </ToastProvider>
  );
}
