// Inicio (rediseño 2026-12-09, referencia de la dueña: designbookmark.com/motion, pasada a fondo claro). Dos cajas, una debajo de la otra:
// la bienvenida con la foto de hojas y los tres pasos en vertical; cada paso lleva adentro lo de su sección (regalos, sitio, enlace).
// Cada paso se marca solo, según los datos reales (journey.ts). El botón verde está solo en el paso que toca.
import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import { usePlans } from '@/components/panel/ui';
import { coupleLabel, coverPlace, resolvePhoto, sitePath } from '@/lib/weda/logic';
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

/** Bloque 1 · Bienvenida: la foto de hojas elegida por la dueña, con el estado, el saludo, la fecha con lo que falta y el lugar. */
export function HomeHero({ greeting, names, firstVisit }: { greeting: string; names: string; firstVisit: boolean }) {
  const s = useAppState();
  const { current, doneCount, live } = useSteps(s);
  const place = coverPlace(s.site.events.filter(e => e.enabled));
  const days = s.date ? daysTo(s.date) : 0;
  const status = live ? 'Publicado' : doneCount === 2 && current?.key === 'publicar' ? 'Listo para publicar' : `Paso ${doneCount + 1} de 3`;
  return (
    <section className="ic-card ic-hero-card" aria-label="Bienvenida">
      <header className="ic-hero">
        <span className={`ic-chip is-on-photo ${live ? 'is-live' : ''}`}><i aria-hidden="true" />{status}</span>
        <h1 className="ic-title">{greeting} {names}{firstVisit ? '!' : ''}</h1>
        {(s.date || place) && (
          <p className="ic-hero-meta">
            {s.date && <span>{fmtLong(s.date)}</span>}
            {s.date && days > 0 && <span>Faltan {days} {days === 1 ? 'día' : 'días'}</span>}
            {place && <span>{place}</span>}
          </p>
        )}
      </header>
    </section>
  );
}

/** Lo que muestra cada paso adentro: los datos de su sección y sus botones. */
function StepContent({ step, isCurrent }: { step: Step; isCurrent: boolean }) {
  const s = useAppState();
  const [copied, setCopied] = useState(false);
  const path = sitePath(s);
  const live = isLive(s);
  const copy = () => {
    void navigator.clipboard?.writeText(new URL(path, window.location.origin).toString())
      .then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2500); }, () => undefined);
  };
  if (step.key === 'regalos') {
    const n = s.gifts.items.length, alias = s.gifts.alias.trim() !== '';
    return (
      <>
        <dl className="ic-facts">
          <div className="ic-fact"><dt>Regalos elegidos</dt><dd className="ic-num">{n}</dd></div>
          <div className="ic-fact"><dt>Cómo los recibís</dt><dd className={alias ? 'ic-ok' : 'ic-miss'}>{alias ? <Check size={16} strokeWidth={2.5} aria-label="Cargado" /> : 'Falta'}</dd></div>
        </dl>
        <div className="ic-acts">
          {isCurrent ? <PrimaryCta step={step} /> : <Link to="/panel/regalos" className="ic-btn is-small">Editar lista</Link>}
          <Link to="/panel/regalos" search={{ tab: 'cobro' } as never} className="ic-btn is-small">Cobro</Link>
        </div>
      </>
    );
  }
  if (step.key === 'sitio') {
    return (
      <>
        <button type="button" className="ic-thumb" onClick={() => openPreview('home')} aria-label="Ver la vista previa de mi sitio">
          <img src={resolvePhoto(s.photo)} alt="" loading="lazy" />
          <span>{coupleLabel(s.couple)}</span>
        </button>
        <div className="ic-acts">
          {isCurrent ? <PrimaryCta step={step} /> : <Link to="/panel/sitio" className="ic-btn is-small">Editar sitio</Link>}
          <button type="button" className="ic-btn is-small" onClick={() => openPreview('home')}>Vista previa</button>
        </div>
      </>
    );
  }
  return (
    <>
      <div className="ic-field">
        <span>{window.location.host}{path}</span>
        <button type="button" className="ic-field-btn" onClick={copy} aria-label={copied ? 'Enlace copiado' : 'Copiar el enlace'}>
          {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
        </button>
      </div>
      <div className="ic-acts">
        {isCurrent && <PrimaryCta step={step} />}
        {live
          ? <a className="ic-btn is-small" href={path} target="_blank" rel="noreferrer">Ver mi sitio<ArrowUpRight size={14} aria-hidden="true" /></a>
          : <button type="button" className="ic-btn is-small" onClick={() => openPreview('home')}>Vista previa</button>}
      </div>
    </>
  );
}

/** Bloque 2 · Los tres pasos, uno debajo del otro. Cada paso lleva adentro lo de su sección (regalos, sitio, enlace). */
export function GetStarted() {
  const s = useAppState();
  const { steps, current, doneCount } = useSteps(s);
  return (
    <section className="ic-card ic-steps-card" aria-labelledby="ic-steps-title">
      <ol className="ic-vsteps">
        {steps.map((x, i) => {
          const isCurrent = x.key === current?.key;
          const state = x.done ? 'is-done' : isCurrent ? 'is-current' : 'is-next';
          return (
            <li key={x.key} className={`ic-vstep ${state}`} aria-current={isCurrent ? 'step' : undefined}>
              <span className="ic-dot" aria-hidden="true">{x.done ? <Check size={16} strokeWidth={3} /> : i + 1}</span>
              <div className="ic-vstep-main">
                <div className="ic-vstep-head">
                  <h3>{x.title}<span className="pn-sr">{x.done ? ' (listo)' : ''}</span></h3>
                  <span className="ic-meta">{x.done ? 'Listo' : isCurrent ? 'Ahora' : 'Próximo'}</span>
                </div>
                <p className="ic-vstep-d">{x.done ? x.doneText : isCurrent ? x.now : x.later}</p>
                {(x.done || isCurrent) && <div className="ic-vstep-body"><StepContent step={x} isCurrent={isCurrent} /></div>}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="ic-foot-row ic-steps-foot">
        <h2 className="ic-t" id="ic-steps-title">Tu casamiento en tres pasos</h2>
        <span className="ic-meta">{doneCount} de 3</span>
      </div>
    </section>
  );
}
