// SITE-10 · Editores del panel para la información para invitados: cronograma, guía y preguntas frecuentes.
// Mismo estilo que los demás editores de «Tu sitio»: filas que se agregan y se quitan, y cada cambio se guarda al instante.
import { Plus, X } from 'lucide-react';
import { Field } from '@/components/panel/ui';
import { FAQ_SUGGESTIONS, GUEST_INFO, httpsUrl } from '@/lib/weda/logic';
import { update, useAppState } from '@/lib/weda/store';
import type { FaqItem, GuideStay, GuideTip, ScheduleItem, SiteConfig } from '@/lib/weda/types';

const patchSite = (fn: (s: SiteConfig) => SiteConfig) => update(x => ({ ...x, site: fn(x.site) }));
/** Horarios cada 15 minutos, como los de los eventos. */
const TIMES = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i / 4)).padStart(2, '0')}:${String((i % 4) * 15).padStart(2, '0')}`);
/** Momentos de siempre, para sumar de un toque (2026-12-18). */
const SCHEDULE_SUGGESTIONS = ['Ceremonia', 'Recepción', 'Cena', 'Vals', 'Fiesta', 'Torta'];
const linkError = (v: string) => (v.trim() && !httpsUrl(v) ? 'Pegá un link completo que empiece con https://' : undefined);

function RemoveRow({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" className="pn-icon gi-remove" onClick={onClick} aria-label={label}><X size={16} aria-hidden="true" /></button>;
}
function AddRow({ label, disabled, max, onClick }: { label: string; disabled: boolean; max: number; onClick: () => void }) {
  return (
    <>
      <button type="button" className="ed-addrow" disabled={disabled} onClick={onClick}><Plus size={17} aria-hidden="true" />{label}</button>
      {disabled && <span className="pn-hint">Entran hasta {max}.</span>}
    </>
  );
}

/* Cronograma: horario y momento por fila. */
export function ScheduleEditor() {
  const { site } = useAppState();
  const items = site.schedule.items;
  const set = (i: number, patch: Partial<ScheduleItem>) => patchSite(x => ({ ...x, schedule: { ...x.schedule, items: x.schedule.items.map((r, j) => (j === i ? { ...r, ...patch } : r)) } }));
  // Si hay una fila vacía, la sugerencia la completa; si no, suma una nueva.
  const addLabel = (label: string) => patchSite(x => {
    const list = x.schedule.items;
    const empty = list.findIndex(r => !r.label.trim());
    return { ...x, schedule: { ...x.schedule, items: empty >= 0 ? list.map((r, j) => (j === empty ? { ...r, label } : r)) : [...list, { time: '', label }] } };
  });
  const quick = SCHEDULE_SUGGESTIONS.filter(q => !items.some(r => r.label.trim().toLowerCase() === q.toLowerCase()));
  return (
    <>
      <p className="ed-explain">Cargá cada momento con su hora, en orden. Los que no tengan nombre no se muestran.</p>
      {/* Un toque suma el momento con su nombre; la hora la elige la pareja. */}
      {quick.length > 0 && items.length < GUEST_INFO.schedule && (
        <div className="gi-suggest" role="group" aria-label="Momentos sugeridos">
          {quick.map(q => <button key={q} type="button" className="gi-chip" onClick={() => addLabel(q)}><Plus size={14} aria-hidden="true" />{q}</button>)}
        </div>
      )}
      <ol className="gi-rows">
        {items.map((r, i) => (
          <li key={i} className="gi-row is-schedule">
            <Field label={`Hora del momento ${i + 1}`} labelInside>{a => (
              <select id={a.id} value={r.time} onChange={e => set(i, { time: e.target.value })}>
                <option value="">Sin horario</option>
                {TIMES.map(t => <option key={t} value={t}>{t} hs</option>)}
              </select>
            )}</Field>
            <Field label={`Momento ${i + 1}`} labelInside>{a => <input id={a.id} type="text" value={r.label} maxLength={GUEST_INFO.short} placeholder="Ceremonia, cena, fiesta…" onChange={e => set(i, { label: e.target.value })} />}</Field>
            <RemoveRow label={`Quitar el momento ${i + 1}`} onClick={() => patchSite(x => ({ ...x, schedule: { ...x.schedule, items: x.schedule.items.filter((_, j) => j !== i) } }))} />
          </li>
        ))}
      </ol>
      <AddRow label="Agregar momento" max={GUEST_INFO.schedule} disabled={items.length >= GUEST_INFO.schedule} onClick={() => patchSite(x => ({ ...x, schedule: { ...x.schedule, items: [...x.schedule.items, { time: '', label: '' }] } }))} />
    </>
  );
}

/* Guía: alojamiento y recomendaciones. Cada parte aparece en el sitio solo si tiene algo. */
export function GuideEditor() {
  const { site } = useAppState();
  const g = site.guide;
  const setGuide = (fn: (x: SiteConfig['guide']) => SiteConfig['guide']) => patchSite(x => ({ ...x, guide: fn(x.guide) }));
  const setStay = (i: number, patch: Partial<GuideStay>) => setGuide(x => ({ ...x, stays: x.stays.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));
  const setTip = (i: number, patch: Partial<GuideTip>) => setGuide(x => ({ ...x, tips: x.tips.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));
  return (
    <>
      <p className="ed-explain">En tu sitio se ve como dos cuadros con foto. Cada uno abre una ventana con lo que cargues acá.</p>

      <h3 className="gi-sub">Alojamiento</h3>
      <ol className="gi-rows">
        {g.stays.map((r, i) => (
          <li key={i} className="gi-card">
            <div className="gi-card-head"><strong>{r.name.trim() || `Alojamiento ${i + 1}`}</strong><RemoveRow label={`Quitar ${r.name.trim() || `el alojamiento ${i + 1}`}`} onClick={() => setGuide(x => ({ ...x, stays: x.stays.filter((_, j) => j !== i) }))} /></div>
            <div className="ed-ev-row">
              <Field label="Nombre">{a => <input id={a.id} type="text" value={r.name} maxLength={GUEST_INFO.short} placeholder="Hotel del Centro" onChange={e => setStay(i, { name: e.target.value })} />}</Field>
              <Field label="Zona o distancia" optional>{a => <input id={a.id} type="text" value={r.area} maxLength={GUEST_INFO.short} placeholder="A 10 minutos del salón" onChange={e => setStay(i, { area: e.target.value })} />}</Field>
            </div>
            <Field label="Texto" optional>{a => <input id={a.id} type="text" value={r.note} maxLength={GUEST_INFO.note} placeholder="Desayuno incluido" onChange={e => setStay(i, { note: e.target.value })} />}</Field>
            <div className="ed-ev-row">
              <Field label="Link" optional error={linkError(r.url)}>{a => <input id={a.id} type="url" inputMode="url" value={r.url} maxLength={GUEST_INFO.url} placeholder="https://…" onChange={e => setStay(i, { url: e.target.value })} aria-invalid={a.invalid} aria-describedby={a.describedBy} />}</Field>
              <Field label="Código de descuento" optional>{a => <input id={a.id} type="text" value={r.code} maxLength={GUEST_INFO.code} onChange={e => setStay(i, { code: e.target.value })} />}</Field>
            </div>
          </li>
        ))}
      </ol>
      <AddRow label="Agregar alojamiento" max={GUEST_INFO.stays} disabled={g.stays.length >= GUEST_INFO.stays} onClick={() => setGuide(x => ({ ...x, stays: [...x.stays, { name: '', area: '', note: '', url: '', code: '' }] }))} />

      <h3 className="gi-sub">Recomendaciones</h3>
      <ol className="gi-rows">
        {g.tips.map((r, i) => (
          <li key={i} className="gi-card">
            <div className="gi-card-head"><strong>{r.title.trim() || `Recomendación ${i + 1}`}</strong><RemoveRow label={`Quitar ${r.title.trim() || `la recomendación ${i + 1}`}`} onClick={() => setGuide(x => ({ ...x, tips: x.tips.filter((_, j) => j !== i) }))} /></div>
            <Field label="Título">{a => <input id={a.id} type="text" value={r.title} maxLength={GUEST_INFO.short} placeholder="Dónde almorzar" onChange={e => setTip(i, { title: e.target.value })} />}</Field>
            <Field label="Texto" optional>{a => <input id={a.id} type="text" value={r.note} maxLength={GUEST_INFO.note} onChange={e => setTip(i, { note: e.target.value })} />}</Field>
            <Field label="Link" optional error={linkError(r.url)}>{a => <input id={a.id} type="url" inputMode="url" value={r.url} maxLength={GUEST_INFO.url} placeholder="https://…" onChange={e => setTip(i, { url: e.target.value })} aria-invalid={a.invalid} aria-describedby={a.describedBy} />}</Field>
          </li>
        ))}
      </ol>
      <AddRow label="Agregar recomendación" max={GUEST_INFO.tips} disabled={g.tips.length >= GUEST_INFO.tips} onClick={() => setGuide(x => ({ ...x, tips: [...x.tips, { title: '', note: '', url: '' }] }))} />
    </>
  );
}

/* Preguntas frecuentes: pregunta y respuesta. Las sugeridas se suman sin respuesta: la escribe la pareja. */
export function FaqEditor() {
  const { site } = useAppState();
  const items = site.faq.items;
  const set = (i: number, patch: Partial<FaqItem>) => patchSite(x => ({ ...x, faq: { ...x.faq, items: x.faq.items.map((r, j) => (j === i ? { ...r, ...patch } : r)) } }));
  const add = (q: string) => patchSite(x => ({ ...x, faq: { ...x.faq, items: [...x.faq.items, { q, a: '' }] } }));
  const full = items.length >= GUEST_INFO.faq;
  const suggestions = FAQ_SUGGESTIONS.filter(q => !items.some(r => r.q.trim() === q));
  return (
    <>
      <p className="ed-explain">Tocá una sugerida para sumarla y escribí la respuesta. Las que no tengan respuesta no se muestran.</p>
      {suggestions.length > 0 && !full && (
        <div className="gi-suggest" role="group" aria-label="Preguntas sugeridas">
          {suggestions.map(q => <button key={q} type="button" className="gi-chip" onClick={() => add(q)}><Plus size={14} aria-hidden="true" />{q}</button>)}
        </div>
      )}
      <ol className="gi-rows">
        {items.map((r, i) => (
          <li key={i} className="gi-card">
            <div className="gi-card-head"><strong>Pregunta {i + 1}</strong><RemoveRow label={`Quitar la pregunta ${i + 1}`} onClick={() => patchSite(x => ({ ...x, faq: { ...x.faq, items: x.faq.items.filter((_, j) => j !== i) } }))} /></div>
            <Field label="Pregunta">{a => <input id={a.id} type="text" value={r.q} maxLength={GUEST_INFO.short * 2} onChange={e => set(i, { q: e.target.value })} />}</Field>
            <Field label="Respuesta" hint={r.q.trim() && !r.a.trim() ? 'Sin respuesta no aparece en tu sitio.' : undefined}>{a => <textarea id={a.id} rows={2} value={r.a} maxLength={GUEST_INFO.answer} onChange={e => set(i, { a: e.target.value })} aria-describedby={a.describedBy} />}</Field>
          </li>
        ))}
      </ol>
      <AddRow label="Agregar pregunta" max={GUEST_INFO.faq} disabled={full} onClick={() => add('')} />
    </>
  );
}
