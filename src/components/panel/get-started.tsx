// Inicio: banner de bienvenida y «Tu casamiento en tres pasos» (lista de regalos → sitio → publicación). Cada paso se marca solo,
// según los datos reales (journey.ts).
// Rediseño 2026-12-07 (referencia de la dueña): el banner suma una línea de estado, la fecha con lo que falta y el lugar, y los dos botones
// del momento (el paso que toca y la vista previa). Los pasos van en filas: hechos con tilde verde, «Listo» y «Editar»; el actual en una
// banda gris con su botón; los que vienen, apagados. El avance se ve en una píldora y en un anillo. Con la foto de fondo de la dueña.
import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowUpRight, CalendarDays, Check, ChevronRight, Copy, Play } from 'lucide-react';
import { usePlans } from '@/components/panel/ui';
import { coverPlace, resolvePhoto, sitePath } from '@/lib/weda/logic';
import { giftsStage, nextAction, siteStage } from '@/lib/weda/journey';
import { isLive } from '@/lib/weda/payments';
import { openPreview } from '@/lib/weda/preview-event';
import { useAppState } from '@/lib/weda/store';
import type { AppState } from '@/lib/weda/types';

type Key = 'regalos' | 'sitio' | 'publicar';
type Step = { key: Key; title: string; done: boolean; now: string; later: string; doneText: string };

const fmtLong = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
const daysTo = (d: string) => Math.ceil((new Date(`${d}T00:00:00`).getTime() - new Date(new Date().toDateString()).getTime()) / 86_400_000);

/** Los tres pasos con su estado, a partir de los datos reales. Lo usan el banner (estado y botón) y la lista de pasos. */
function useSteps(s: AppState) {
  const g = giftsStage(s), si = siteStage(s), live = isLive(s);
  const noGifts = s.gifts.items.length === 0;
  const steps: Step[] = [
    // En orden (decisión de la dueña, 2026-12-07): un paso solo cuenta como listo si el anterior también lo está. Publicar refleja la realidad.
    { key: 'regalos', title: 'Lista de regalos', done: g.status === 'done',
      now: noGifts ? 'Elegí un set completo o los regalos uno por uno, y cómo querés recibirlos.' : g.detail,
      later: 'Los regalos y cómo te llegan.', doneText: g.detail },
    { key: 'sitio', title: 'Tu sitio', done: g.status === 'done' && si.status === 'done',
      now: si.detail,
      later: 'La fecha y el lugar. Lo demás es opcional.', doneText: si.detail },
    { key: 'publicar', title: 'Publicar y compartir', done: live,
      now: 'Mirá cómo queda y elegí si publicás solo la lista de regalos o la invitación completa.',
      later: 'Tu enlace para compartir con los invitados.', doneText: 'Tu sitio está en línea.' },
  ];
  const current = steps.find(x => !x.done) ?? null;
  const doneCount = steps.filter(x => x.done).length;
  return { steps, current, doneCount, noGifts, siteTodo: si.status === 'todo', live };
}

/** Botón principal del paso que toca (el mismo en el banner y en su fila). */
function PrimaryCta({ step, className }: { step: Step; className: string }) {
  const s = useAppState();
  const plans = usePlans();
  const next = nextAction(s);
  const { noGifts, siteTodo } = useSteps(s);
  if (step.key === 'regalos') {
    const cta = noGifts ? 'Armar mi lista' : next.stage === 'regalos' ? next.cta : 'Continuar';
    return <Link to="/panel/regalos" {...(next.stage === 'regalos' && next.search ? { search: next.search as never } : {})} className={className}>{cta}<Play size={13} fill="currentColor" aria-hidden="true" /></Link>;
  }
  if (step.key === 'sitio') return <Link to="/panel/sitio" className={className}>{siteTodo ? 'Armar mi sitio' : 'Continuar con mi sitio'}<Play size={13} fill="currentColor" aria-hidden="true" /></Link>;
  return <button type="button" className={className} onClick={plans.open}>Publicar mi casamiento<Play size={13} fill="currentColor" aria-hidden="true" /></button>;
}

/** Banner de bienvenida: estado, saludo, y fecha con lo que falta y lugar. Sin botones: el paso que toca y la vista previa ya están en
 *  los tres pasos y en la barra de arriba (pedido de la dueña, era repetitivo). */
export function HomeHero({ greeting, names, firstVisit }: { greeting: string; names: string; firstVisit: boolean }) {
  const s = useAppState();
  const { steps, current, doneCount, live } = useSteps(s);
  const place = coverPlace(s.site.events.filter(e => e.enabled));
  const days = s.date ? daysTo(s.date) : 0;
  const status = live ? 'Publicado · Tu invitación está en línea'
    : doneCount === 2 && current?.key === 'publicar' ? 'Listo para publicar · Regalos y sitio configurados'
    : current ? `Paso ${steps.indexOf(current) + 1} de 3 · ${current.title}` : '';
  return (
    <header className="hx-hero">
      <span className="hx-hero-bg" aria-hidden="true" />
      <div className="hx-hero-body">
        {status && <p className="hx-eyebrow">{status}</p>}
        <h1>{greeting} {names}{firstVisit ? '!' : ''}</h1>
        {(s.date || place) && (
          <p className="hx-meta">
            {s.date && <span className="hx-meta-date"><CalendarDays size={17} strokeWidth={1.8} aria-hidden="true" />{fmtLong(s.date)}</span>}
            {s.date && days > 0 && <span>Faltan {days} {days === 1 ? 'día' : 'días'}</span>}
            {place && <span>{place}</span>}
          </p>
        )}
      </div>
    </header>
  );
}

/** Anillo de avance: cuántos de los tres pasos están listos. */
function Ring({ done }: { done: number }) {
  const r = 22, c = 2 * Math.PI * r;
  return (
    <svg className="hx-ring" viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">
      <circle cx="28" cy="28" r={r} className="hx-ring-track" />
      <circle cx="28" cy="28" r={r} className="hx-ring-fill" strokeDasharray={c} strokeDashoffset={c * (1 - done / 3)} transform="rotate(-90 28 28)" />
      <text x="28" y="32.5" textAnchor="middle">{done}/3</text>
    </svg>
  );
}

/** Miniatura del sitio: una ventanita con la foto de portada. Abre la vista previa. */
function SiteThumb() {
  const s = useAppState();
  return (
    <button type="button" className="hx-thumb" onClick={() => openPreview('home')} aria-label="Ver la vista previa de mi sitio">
      <span className="hx-thumb-bar" aria-hidden="true"><i /><i /><i /><b>Vista previa</b></span>
      <img src={resolvePhoto(s.photo)} alt="" loading="lazy" />
    </button>
  );
}

/** El enlace del sitio, con «Copiar». */
function SiteLink() {
  const s = useAppState();
  const [copied, setCopied] = useState(false);
  const path = sitePath(s);
  const shown = `${window.location.host}${path}`;
  const copy = () => {
    void navigator.clipboard?.writeText(new URL(path, window.location.origin).toString())
      .then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2500); }, () => undefined);
  };
  return (
    <p className="hx-link">
      <span>Tu enlace:</span> <code>{shown}</code>
      <button type="button" className="hx-copy" onClick={copy}><Copy size={15} aria-hidden="true" />{copied ? 'Copiado' : 'Copiar'}</button>
    </p>
  );
}

export function GetStarted() {
  const s = useAppState();
  const { steps, current, doneCount } = useSteps(s);

  const tag = (x: Step) => x.done ? 'Listo'
    : x.key === current?.key ? (x.key === 'publicar' ? 'Listo para activar' : 'En curso')
    : 'Próximo';
  const edit = (x: Step) => {
    if (x.key === 'publicar') return <a className="hx-btn is-chip" href={sitePath(s)} target="_blank" rel="noreferrer">Ver mi sitio<ArrowUpRight size={15} aria-hidden="true" /></a>;
    return <Link to={x.key === 'regalos' ? '/panel/regalos' : '/panel/sitio'} className="hx-btn is-chip">Editar<span className="pn-sr"> {x.title}</span><ChevronRight size={16} aria-hidden="true" /></Link>;
  };

  return (
    <section className="hx-steps" aria-labelledby="hs-title">
      <header className="hx-steps-head">
        <div>
          <h2 id="hs-title">Tu casamiento en tres pasos</h2>
          <p>{doneCount === 3 ? 'Tu invitación ya está en línea.' : 'Armá tu lista de regalos, personalizá tu sitio y publicalo para compartirlo.'}</p>
        </div>
        <div className="hx-progress">
          <span className="hx-pill">Progreso <strong>{doneCount}/3</strong></span>
          <Ring done={doneCount} />
        </div>
      </header>
      <ol className="hx-list">
        {steps.map((x, i) => {
          const isCurrent = x.key === current?.key;
          const state = x.done ? 'is-done' : isCurrent ? 'is-current' : 'is-next';
          return (
            <li key={x.key} className={`hx-row hx-row-${x.key} ${state}`} aria-current={isCurrent ? 'step' : undefined}>
              <span className="hx-mark" aria-hidden="true">{x.done ? <Check size={24} strokeWidth={2.4} /> : i + 1}</span>
              <div className="hx-body">
                <h3>{x.title} <span className="hx-tag">{tag(x)}</span></h3>
                {x.key === 'publicar' && (isCurrent || x.done)
                  ? <SiteLink />
                  : <p>{x.done ? x.doneText : isCurrent ? x.now : x.later}</p>}
              </div>
              {x.key === 'sitio' && (x.done || isCurrent) && <SiteThumb />}
              <div className="hx-acts">
                {isCurrent && <PrimaryCta step={x} className="hx-btn is-primary" />}
                {isCurrent && x.key === 'publicar' && <button type="button" className="hx-btn is-text" onClick={() => openPreview('home')}>Vista previa<ArrowUpRight size={16} aria-hidden="true" /></button>}
                {x.done && edit(x)}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
