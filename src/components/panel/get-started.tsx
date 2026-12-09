// Inicio (rediseño 2026-12-09, referencia de la dueña: designbookmark.com/motion, pasada a fondo claro). Dos cajas, una debajo de la otra:
// la bienvenida con la foto de hojas y la guía de tres pasos (1, 2, 3), que dice qué hacer en cada uno, sin datos de más.
// Cada paso se marca solo, según los datos reales (journey.ts). El botón verde está solo en el paso que toca.
import { Link } from '@tanstack/react-router';
import { ArrowUpRight, Check, ChevronRight } from 'lucide-react';
import { usePlans } from '@/components/panel/ui';
import { coverPlace, sitePath } from '@/lib/weda/logic';
import { giftsStage, nextAction, siteStage } from '@/lib/weda/journey';
import { isLive } from '@/lib/weda/payments';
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

/** Rosquita de avance: cuántos de los tres pasos están listos. */
function Ring({ done }: { done: number }) {
  const r = 22, c = 2 * Math.PI * r;
  return (
    <svg className="ic-ring" viewBox="0 0 56 56" role="img" aria-label={`${done} de 3 pasos listos`}>
      <circle cx="28" cy="28" r={r} className="ic-ring-track" />
      <circle cx="28" cy="28" r={r} className="ic-ring-fill" strokeDasharray={c} strokeDashoffset={c * (1 - done / 3)} transform="rotate(-90 28 28)" />
      <text x="28" y="33" textAnchor="middle">{done}/3</text>
    </svg>
  );
}

/** Bloque 2 · Tu casamiento en tres pasos: una guía 1, 2, 3 en línea de tiempo (horizontal en compu, vertical en celu).
 *  Cada paso dice solo qué hacer; el que toca lleva el botón verde y los hechos, un acceso para editarlos. */
export function GetStarted() {
  const s = useAppState();
  const { steps, current, doneCount, live } = useSteps(s);
  const tag = (x: Step) => x.done ? 'Listo' : x.key === current?.key ? 'Ahora' : 'Próximo';
  const edit = (x: Step) => x.key === 'publicar'
    ? <a className="ic-link" href={sitePath(s)} target="_blank" rel="noreferrer">Ver mi sitio<ArrowUpRight size={14} aria-hidden="true" /></a>
    : <Link to={x.key === 'regalos' ? '/panel/regalos' : '/panel/sitio'} className="ic-link">Editar<span className="pn-sr"> {x.title}</span><ChevronRight size={14} aria-hidden="true" /></Link>;
  return (
    <section className="ic-card ic-steps-card" aria-labelledby="ic-steps-title">
      <header className="ic-steps-head">
        <div>
          <h2 className="ic-t" id="ic-steps-title">Tu casamiento en tres pasos</h2>
          <p>{live ? 'Tu invitación ya está en línea.' : 'Armá tu lista, personalizá tu sitio y publicalo para compartirlo.'}</p>
        </div>
        <Ring done={doneCount} />
      </header>
      <ol className="ic-tl">
        {steps.map((x, i) => {
          const isCurrent = x.key === current?.key;
          const state = x.done ? 'is-done' : isCurrent ? 'is-current' : 'is-next';
          return (
            <li key={x.key} className={`ic-tl-step ${state}`} aria-current={isCurrent ? 'step' : undefined}>
              <span className="ic-dot" aria-hidden="true">{x.done ? <Check size={16} strokeWidth={3} /> : i + 1}</span>
              <div className="ic-tl-body">
                <span className="ic-tag">{tag(x)}</span>
                <h3>{x.title}<span className="pn-sr">{x.done ? ' (listo)' : ''}</span></h3>
                <p>{x.done ? x.doneText : isCurrent ? x.now : x.later}</p>
              </div>
              {(isCurrent || x.done) && (
                <div className="ic-tl-acts">
                  {isCurrent && <PrimaryCta step={x} />}
                  {x.done && edit(x)}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
