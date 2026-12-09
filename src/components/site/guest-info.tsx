// SITE-10 · Información para invitados: cronograma del día, guía (alojamiento y recomendaciones) y preguntas frecuentes.
// Pedido de la dueña (2026-12-07): sumar lo práctico sin cargar la página. Por eso la guía son cuadros con foto y cada uno abre
// una ventana (en el celular, una hoja desde abajo); su contenido se monta recién al abrirla. Todo en Cormorant, como el resto de la invitación.
import { useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ArrowUpRight, X } from 'lucide-react';
import { useSite } from '@/lib/weda/site-model';

/* Cronograma: una línea fina con puntos; la hora en versalitas y el momento al lado. */
export function ScheduleBlock() {
  const { schedule = [] } = useSite();
  return (
    <section className="iv-section iv-schedule" id="cronograma" aria-labelledby="iv-schedule-title">
      <div className="iv-wrap">
        <h2 id="iv-schedule-title" className="iv-info-title">Cronograma</h2>
        <ol className="iv-schedule-list">
          {schedule.map((r, i) => (
            <li key={`${r.time}-${i}`} className="iv-schedule-row">
              <span className="iv-schedule-time">{r.time ? `${r.time} hs` : ''}</span>
              <span className="iv-schedule-dot" aria-hidden="true" />
              <span className="iv-schedule-label">{r.label}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

type GuidePart = 'stays' | 'tips' | 'dress';
/* Fotos que eligió la dueña (2026-12-08): el cuadro muestra un pedacito; `focus` elige qué parte se ve. */
const PART: Record<GuidePart, { button: string; title: string; photo: string; focus?: string }> = {
  stays: { button: 'Ver alojamiento', title: 'Alojamiento', photo: '/guia-alojamiento.webp' },
  tips: { button: 'Ver recomendaciones', title: 'Recomendaciones', photo: '/guia-recomendaciones.webp', focus: '50% 78%' },
  dress: { button: 'Ver dress code', title: 'Dress code', photo: '/guia-dresscode.webp', focus: '50% 22%' },
};
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function ExternalLink({ href, label, name }: { href: string; label: string; name: string }) {
  return (
    <a className="iv-sheet-link" href={href} target="_blank" rel="noopener noreferrer">
      <span>{label}</span><ArrowUpRight size={15} strokeWidth={1.4} aria-hidden="true" /><span className="iv-sheet-sr"> de {name} (se abre en una pestaña nueva)</span>
    </a>
  );
}

/* Lo que va dentro de cada ventana. Se monta solo con la ventana abierta. */
function GuideContent({ part }: { part: GuidePart }) {
  const { guide, dressCode } = useSite();
  if (part === 'dress') {
    // Mismo texto que antes tenía la sección propia: si el texto repite el título al principio, se saca.
    const note = dressCode.title && dressCode.text.startsWith(`${dressCode.title}. `) ? dressCode.text.slice(dressCode.title.length + 2) : dressCode.text;
    return (
      <div className="iv-sheet-item">
        {dressCode.title && <h3 className="iv-sheet-name">{dressCode.title}</h3>}
        {note && <p className="iv-sheet-text">{note}</p>}
        {dressCode.palette.length > 0 && (
          <ul className="iv-sheet-swatches" aria-label="Colores sugeridos">
            {dressCode.palette.map((c, i) => <li key={`${c.color}-${i}`}><i style={{ background: c.color }} aria-hidden="true" />{c.name && <span>{c.name}</span>}</li>)}
          </ul>
        )}
      </div>
    );
  }
  if (!guide) return null;
  if (part === 'stays') {
    return (
      <ul className="iv-sheet-list">
        {guide.stays.map((x, i) => (
          <li key={`${x.name}-${i}`} className="iv-sheet-item">
            <h3 className="iv-sheet-name">{x.name}</h3>
            {x.area && <p className="iv-sheet-meta">{x.area}</p>}
            {x.note && <p className="iv-sheet-text">{x.note}</p>}
            {x.code && <p className="iv-sheet-code">Código de descuento: <strong>{x.code}</strong></p>}
            {x.url && <ExternalLink href={x.url} label="Ver el lugar" name={x.name} />}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="iv-sheet-list">
      {guide.tips.map((x, i) => (
        <li key={`${x.title}-${i}`} className="iv-sheet-item">
          <h3 className="iv-sheet-name">{x.title}</h3>
          {x.note && <p className="iv-sheet-text">{x.note}</p>}
          {x.url && <ExternalLink href={x.url} label="Ver más" name={x.title} />}
        </li>
      ))}
    </ul>
  );
}

/* Guía para invitados: hasta tres cuadros con foto (solo los que tienen contenido). El dress code va acá como un cuadro más (pedido de la
   dueña, 2026-12-08) cuando está prendido. Cada uno abre su ventana; Escape, la X o tocar afuera la cierran y el foco vuelve al cuadro. */
export function GuideBlock({ withGuide = true, withDress = false }: { withGuide?: boolean; withDress?: boolean }) {
  const { guide } = useSite();
  const [open, setOpen] = useState<GuidePart | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const parts = (['stays', 'tips', 'dress'] as const).filter(p =>
    p === 'dress' ? withDress : withGuide && !!guide && (p === 'stays' ? guide.stays.length > 0 : guide.tips.length > 0));
  if (parts.length === 0) return null;
  return (
    <section className="iv-section iv-guide" id="guia" aria-labelledby="iv-guide-title">
      <div className="iv-wrap">
        <h2 id="iv-guide-title" className="iv-info-title">Guía para invitados</h2>
        {/* Cuadros con foto (pedido de la dueña, 2026-12-08): se ve un pedacito de la foto, el título y «Ver». Todo el cuadro abre la ventana. */}
        <ul className="iv-guide-tiles" data-n={parts.length}>
          {parts.map(p => {
            const { photo, title, button, focus } = PART[p];
            const meta = p === 'stays' ? count(guide?.stays.length ?? 0, 'opción para quedarse', 'opciones para quedarse') : p === 'tips' ? count(guide?.tips.length ?? 0, 'recomendación', 'recomendaciones') : 'Cómo vestirse';
            return (
              <li key={p} id={p === 'dress' ? 'dresscode' : undefined}>
                <button type="button" className="iv-guide-tile" aria-haspopup="dialog" aria-label={`${button}: ${meta}`} onClick={e => { trigger.current = e.currentTarget; setOpen(p); }}>
                  <span className="iv-guide-photo" aria-hidden="true"><img src={photo} alt="" loading="lazy" decoding="async" style={focus ? { objectPosition: focus } : undefined} /></span>
                  <span className="iv-guide-name">{title}</span>
                  <span className="iv-guide-cta" aria-hidden="true">Ver</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <DialogPrimitive.Root open={open !== null} onOpenChange={o => { if (!o) setOpen(null); }}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="iv-sheet-overlay" />
          <DialogPrimitive.Content className="iv-sheet" aria-describedby={undefined} onCloseAutoFocus={e => { e.preventDefault(); trigger.current?.focus(); }}>
            {open && (
              <>
                <div className="iv-sheet-head">
                  <DialogPrimitive.Title className="iv-sheet-title">{PART[open].title}</DialogPrimitive.Title>
                  <DialogPrimitive.Close className="iv-sheet-close" aria-label="Cerrar"><X size={20} strokeWidth={1.4} aria-hidden="true" /></DialogPrimitive.Close>
                </div>
                <div className="iv-sheet-body"><GuideContent part={open} /></div>
              </>
            )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </section>
  );
}

/* Preguntas frecuentes: la pregunta a la vista y la respuesta al tocar (details/summary, sin JavaScript). */
export function FaqBlock() {
  const { faq = [] } = useSite();
  return (
    <section className="iv-section iv-faq" id="preguntas" aria-labelledby="iv-faq-title">
      <div className="iv-wrap">
        <h2 id="iv-faq-title" className="iv-info-title">Preguntas frecuentes</h2>
        <div className="iv-faq-list">
          {faq.map((x, i) => (
            <details key={`${x.q}-${i}`} className="iv-faq-item">
              <summary className="iv-faq-q">{x.q}</summary>
              <p className="iv-faq-a">{x.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
