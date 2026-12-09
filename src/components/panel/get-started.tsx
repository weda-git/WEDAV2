// Inicio (rediseño 2026-12-09, referencia de la dueña: designbookmark.com/motion, pasada a fondo claro).
// Un encabezado chico (saludo, fecha y lugar) y una grilla de cajas que ocupa todo el ancho: cada caja tiene su «escenario» (el objeto: los
// tres pasos, la portada, los regalos, el enlace, los invitados) y un pie con el nombre y sus botones. Mismos datos y destinos que antes.
// Cada paso se marca solo, según los datos reales (journey.ts). El botón verde está solo en el paso que toca.
import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import { usePlans } from '@/components/panel/ui';
import { coupleLabel, coverPlace, guestStats, resolvePhoto, sitePath } from '@/lib/weda/logic';
import { giftsStage, nextAction, siteStage } from '@/lib/weda/journey';
import { isLive } from '@/lib/weda/payments';
import { openPreview } from '@/lib/weda/preview-event';
import { useAppState } from '@/lib/weda/store';
import type { AppState } from '@/lib/weda/types';

type Key = 'regalos' | 'sitio' | 'publicar';
type Step = { key: Key; title: string; short: string; done: boolean; now: string; later: string; doneText: string };

const fmtLong = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
const daysTo = (d: string) => Math.ceil((new Date(`${d}T00:00:00`).getTime() - new Date(new Date().toDateString()).getTime()) / 86_400_000);

/** Los tres pasos con su estado, a partir de los datos reales. */
function useSteps(s: AppState) {
  const g = giftsStage(s), si = siteStage(s), live = isLive(s);
  const noGifts = s.gifts.items.length === 0;
  const steps: Step[] = [
    // En orden (decisión de la dueña, 2026-12-07): un paso solo cuenta como listo si el anterior también lo está. Publicar refleja la realidad.
    { key: 'regalos', title: 'Lista de regalos', short: 'Regalos', done: g.status === 'done',
      now: noGifts ? 'Elegí un set completo o los regalos uno por uno, y cómo querés recibirlos.' : g.detail,
      later: 'Los regalos y cómo te llegan.', doneText: g.detail },
    { key: 'sitio', title: 'Tu sitio', short: 'Sitio', done: g.status === 'done' && si.status === 'done',
      now: si.detail, later: 'La fecha y el lugar. Lo demás es opcional.', doneText: si.detail },
    { key: 'publicar', title: 'Publicar y compartir', short: 'Publicar', done: live,
      now: 'Elegí si publicás solo la lista de regalos o la invitación completa.',
      later: 'Tu enlace para compartir con los invitados.', doneText: 'Tu sitio está en línea.' },
  ];
  const current = steps.find(x => !x.done) ?? null;
  const doneCount = steps.filter(x => x.done).length;
  return { steps, current, doneCount, noGifts, siteTodo: si.status === 'todo', live };
}

/** Botón principal del paso que toca. */
function PrimaryCta({ step }: { step: Step }) {
  const s = useAppState();
  const plans = usePlans();
  const next = nextAction(s);
  const { noGifts, siteTodo } = useSteps(s);
  const cls = 'ic-btn is-primary';
  if (step.key === 'regalos') {
    const cta = noGifts ? 'Armar mi lista' : next.stage === 'regalos' ? next.cta : 'Continuar';
    return <Link to="/panel/regalos" {...(next.stage === 'regalos' && next.search ? { search: next.search as never } : {})} className={cls}>{cta}</Link>;
  }
  if (step.key === 'sitio') return <Link to="/panel/sitio" className={cls}>{siteTodo ? 'Armar mi sitio' : 'Continuar con mi sitio'}</Link>;
  return <button type="button" className={cls} onClick={plans.open}>Publicar mi casamiento</button>;
}

/** Encabezado: saludo, fecha con lo que falta, lugar y el estado en una píldora. */
export function HomeHero({ greeting, names, firstVisit }: { greeting: string; names: string; firstVisit: boolean }) {
  const s = useAppState();
  const { current, doneCount, live } = useSteps(s);
  const place = coverPlace(s.site.events.filter(e => e.enabled));
  const days = s.date ? daysTo(s.date) : 0;
  const status = live ? 'Publicado' : doneCount === 2 && current?.key === 'publicar' ? 'Listo para publicar' : 'Borrador';
  const meta = [s.date && fmtLong(s.date), s.date && days > 0 && `faltan ${days} ${days === 1 ? 'día' : 'días'}`, place].filter(Boolean).join(' · ');
  return (
    <header className="ic-head">
      <div>
        <h1 className="ic-title">{greeting} {names}{firstVisit ? '!' : ''}</h1>
        {meta && <p className="ic-sub">{meta}</p>}
      </div>
      <span className={`ic-chip ${live ? 'is-live' : ''}`}><i aria-hidden="true" />{status}</span>
    </header>
  );
}

/** Pie de cada caja: el nombre, un dato, y sus botones en una fila. */
function Foot({ title, meta, children }: { title: string; meta?: string; children?: React.ReactNode }) {
  return (
    <div className="ic-foot">
      <div className="ic-foot-row"><h2 className="ic-t">{title}</h2>{meta && <span className="ic-meta">{meta}</span>}</div>
      {children && <div className="ic-acts">{children}</div>}
    </div>
  );
}

function StepsCard() {
  const s = useAppState();
  const { steps, current, doneCount } = useSteps(s);
  return (
    <li className="ic-card is-wide">
      <div className="ic-stage ic-stage-steps">
        <ol className="ic-steps" aria-label="Tus tres pasos">
          {steps.map((x, i) => {
            const state = x.done ? 'is-done' : x.key === current?.key ? 'is-current' : 'is-next';
            return (
              <li key={x.key} className={`ic-step ${state}`} aria-current={x.key === current?.key ? 'step' : undefined}>
                <span className="ic-dot" aria-hidden="true">{x.done ? <Check size={16} strokeWidth={3} /> : i + 1}</span>
                <span className="ic-step-name">{x.short}<span className="pn-sr">{x.done ? ' (listo)' : ''}</span></span>
              </li>
            );
          })}
        </ol>
        {current
          ? <div className="ic-now"><p className="ic-now-t">{current.title}</p><p className="ic-now-d">{current.now}</p></div>
          : <div className="ic-now"><p className="ic-now-t">¡Listo!</p><p className="ic-now-d">Tu invitación ya está en línea.</p></div>}
        <div className="ic-stage-acts">
          <button type="button" className="ic-btn is-soft" onClick={() => openPreview('home')}>Vista previa</button>
          {current ? <PrimaryCta step={current} /> : <a className="ic-btn is-primary" href={sitePath(s)} target="_blank" rel="noreferrer">Ver mi sitio</a>}
        </div>
      </div>
      <Foot title="Tu casamiento en tres pasos" meta={`${doneCount} de 3`} />
    </li>
  );
}

function SiteCard() {
  const s = useAppState();
  const si = siteStage(s);
  return (
    <li className="ic-card is-tall">
      <button type="button" className="ic-stage ic-stage-cover" onClick={() => openPreview('home')} aria-label="Ver la vista previa de mi sitio">
        <img src={resolvePhoto(s.photo)} alt="" />
        <span className="ic-cover-names">{coupleLabel(s.couple)}</span>
      </button>
      <Foot title="Tu sitio" meta={si.status === 'done' ? 'Completo' : 'En curso'}>
        <Link to="/panel/sitio" className="ic-btn is-small">Editar sitio</Link>
        <button type="button" className="ic-btn is-small" onClick={() => openPreview('home')}>Vista previa</button>
      </Foot>
    </li>
  );
}

function GiftsCard() {
  const s = useAppState();
  const n = s.gifts.items.length;
  const alias = s.gifts.alias.trim();
  return (
    <li className="ic-card">
      <div className="ic-stage">
        <dl className="ic-panel">
          <div className="ic-row"><dt>Regalos elegidos<span>En tu lista</span></dt><dd className="ic-num">{n}</dd></div>
          <div className="ic-row"><dt>Cómo los recibís<span>{alias ? 'Alias para los aportes' : 'Todavía sin cargar'}</span></dt><dd className={alias ? 'ic-ok' : 'ic-miss'}>{alias ? <Check size={18} strokeWidth={2.5} aria-label="Cargado" /> : 'Falta'}</dd></div>
        </dl>
      </div>
      <Foot title="Lista de regalos" meta={n === 0 ? 'Sin regalos' : `${n} ${n === 1 ? 'regalo' : 'regalos'}`}>
        <Link to="/panel/regalos" className="ic-btn is-small">Editar lista</Link>
        <Link to="/panel/regalos" search={{ tab: 'cobro' } as never} className="ic-btn is-small">Cobro</Link>
      </Foot>
    </li>
  );
}

function GuestsCard() {
  const s = useAppState();
  const g = guestStats(s);
  return (
    <li className="ic-card">
      <div className="ic-stage">
        <dl className="ic-panel">
          <div className="ic-row"><dt>Confirmados<span>Van al casamiento</span></dt><dd className="ic-num">{g.confirmed}</dd></div>
          <div className="ic-row"><dt>Pendientes<span>Todavía no respondieron</span></dt><dd className="ic-num">{g.pending}</dd></div>
        </dl>
      </div>
      <Foot title="Invitados" meta={g.total === 0 ? 'Sin invitados' : `${g.total} en total`}>
        <Link to="/panel/invitados" className="ic-btn is-small">Ver invitados</Link>
      </Foot>
    </li>
  );
}

function LinkCard() {
  const s = useAppState();
  const live = isLive(s);
  const [copied, setCopied] = useState(false);
  const path = sitePath(s);
  const copy = () => {
    void navigator.clipboard?.writeText(new URL(path, window.location.origin).toString())
      .then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2500); }, () => undefined);
  };
  return (
    <li className="ic-card">
      <div className="ic-stage ic-stage-link">
        <p className="ic-link-label">{live ? 'Compartilo con tus invitados' : 'Así va a quedar tu enlace'}</p>
        <div className="ic-field">
          <span>{window.location.host}{path}</span>
          <button type="button" className="ic-field-btn" onClick={copy} aria-label={copied ? 'Enlace copiado' : 'Copiar el enlace'}>
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          </button>
        </div>
      </div>
      <Foot title="Tu enlace" meta={live ? 'En línea' : 'Se activa al publicar'}>
        <button type="button" className="ic-btn is-small" onClick={copy}>{copied ? 'Copiado' : 'Copiar'}</button>
        {live && <a className="ic-btn is-small" href={path} target="_blank" rel="noreferrer">Abrir<ArrowUpRight size={14} aria-hidden="true" /></a>}
      </Foot>
    </li>
  );
}

/** La grilla del Inicio. `extra` va al final, a todo el ancho (el aviso de WhatsApp). */
export function GetStarted({ extra }: { extra?: React.ReactNode }) {
  return (
    <ul className="ic-grid">
      <StepsCard />
      <SiteCard />
      <GiftsCard />
      <GuestsCard />
      <LinkCard />
      {extra}
    </ul>
  );
}
