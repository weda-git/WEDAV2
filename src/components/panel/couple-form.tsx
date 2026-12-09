// Foto de portada y datos de la pareja: se usan en el onboarding y para editar después (diálogo del resumen).
import { useEffect, useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { Field, useToast } from './ui';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { readImage } from '@/lib/weda/images';
import { todayIso, validateOnboarding } from '@/lib/weda/logic';
import { PhoneField } from './phone-field';
import { normalizePhone, splitPhone, validatePhone } from '@/lib/weda/phone';
import { update, useAppState } from '@/lib/weda/store';
import type { PhotoChoice } from '@/lib/weda/types';

/** Elegir la foto: subir una propia o seguir sin foto (mientras tanto, el sitio usa una imagen provisoria de Weda). Todo es local. */
export function PhotoPicker({ value, onChange, legend = 'Foto de portada' }: { value: PhotoChoice; onChange: (p: PhotoChoice) => void; legend?: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  // Se recuerda la última foto subida para no perderla si la pareja prueba otra opción y vuelve.
  const [last, setLast] = useState<{ src: string; name: string } | null>(value.kind === 'upload' ? { src: value.src, name: value.name } : null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(''); setLoading(true);
    try { const img = await readImage(file); setLast(img); onChange({ kind: 'upload', ...img }); }
    catch (e) { setError(e instanceof Error ? e.message : 'No pudimos cargar la foto.'); }
    finally { setLoading(false); if (fileRef.current) fileRef.current.value = ''; }
  };

  const uploaded = value.kind === 'upload';
  return (
    <fieldset className="pn-photo">
      <legend>{legend} <span className="pn-opt">· Opcional · Podés cambiarla después</span></legend>
      <div className="pn-photo-row">
        <button type="button" className="pn-btn is-ghost is-small" onClick={() => fileRef.current?.click()} disabled={loading}>
          <ImagePlus size={18} strokeWidth={1.4} aria-hidden="true" />{loading ? 'Cargando…' : uploaded ? 'Cambiar la foto' : 'Subir una foto'}
        </button>
        {last && (
          <button type="button" className={`pn-cover-pick${uploaded ? ' on' : ''}`} aria-pressed={uploaded} onClick={() => onChange({ kind: 'upload', ...last })}>
            <img src={last.src} alt="" /><span>Tu foto</span>
          </button>
        )}
      </div>
      <input ref={fileRef} className="pn-sr" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => void pick(e.target.files?.[0])} aria-label="Elegir una foto de tu dispositivo" />
      {error && <p className="pn-error" role="alert">{error}</p>}
    </fieldset>
  );
}

/** Foto de portada grande y tocable: muestra la foto (o las dos siluetas si todavía no hay) y al tocarla se elige o se cambia. */
function PhotoTile({ value, onChange }: { value: PhotoChoice; onChange: (p: PhotoChoice) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const uploaded = value.kind === 'upload';
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(''); setLoading(true);
    try { const img = await readImage(file); onChange({ kind: 'upload', ...img }); }
    catch (e) { setError(e instanceof Error ? e.message : 'No pudimos cargar la foto.'); }
    finally { setLoading(false); if (fileRef.current) fileRef.current.value = ''; }
  };
  return (
    <div className="pn-couple-photo">
      <span className="pn-label" id="pn-photo-label">Foto de portada</span>
      <div className="pn-tile-wrap">
        <button type="button" className="pn-tile-photo" onClick={() => fileRef.current?.click()} disabled={loading} aria-label={`${uploaded ? 'Cambiar' : 'Subir'} la foto de portada. Es lo primero que ven tus invitados (JPG, PNG o WebP de hasta 8 MB)`}>
          <img src={uploaded ? value.src : '/foto-por-defecto.svg'} alt="" />
          <span className="ob-photo-hint"><ImagePlus size={16} strokeWidth={1.5} aria-hidden="true" />{loading ? 'Cargando…' : uploaded ? 'Cambiar foto' : 'Subir foto'}</span>
        </button>
        {uploaded && <button type="button" className="pn-tile-remove" onClick={() => onChange({ kind: 'none' })} aria-label="Quitar la foto"><X size={16} strokeWidth={1.6} aria-hidden="true" /></button>}
      </div>
      <input ref={fileRef} className="pn-sr" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => void pick(e.target.files?.[0])} aria-label="Elegir una foto de tu dispositivo" />
      {error && <p className="pn-error" role="alert">{error}</p>}
    </div>
  );
}

/** Formulario para editar los datos básicos (nombres y apellidos, fecha, lugar y foto) una vez creado el evento. Lo usan el diálogo del inicio y la página de perfil.
 *  `onDone` se llama después de guardar; `onCancel` (si hay) agrega el botón «Cancelar». */
export function CoupleForm({ onDone, onCancel }: { onDone?: () => void; onCancel?: () => void }) {
  const state = useAppState();
  const toast = useToast();
  const [first, setFirst] = useState(state.couple.first);
  const [firstLast, setFirstLast] = useState(state.couple.firstLast ?? '');
  const [second, setSecond] = useState(state.couple.second);
  const [secondLast, setSecondLast] = useState(state.couple.secondLast ?? '');
  const [date, setDate] = useState(state.date ?? '');
  // El lugar es el nombre de la ceremonia (primer momento de la página): se completa o se edita también desde «Tu página».
  const [place, setPlace] = useState(state.site.events[0]?.name ?? '');
  const [photo, setPhoto] = useState<PhotoChoice>(state.photo);
  const [phone, setPhone] = useState(() => splitPhone(state.couple.whatsapp ?? ''));
  const [errors, setErrors] = useState<ReturnType<typeof validateOnboarding> & { phone?: string | undefined }>({});
  // Si los datos cambian desde otro dispositivo (el panel se pone al día solo) y acá no se tocó nada, el formulario muestra lo nuevo.
  // Si la persona ya estaba escribiendo, no se le pisa lo que escribió.
  const fromStore = { first: state.couple.first, firstLast: state.couple.firstLast ?? '', second: state.couple.second, secondLast: state.couple.secondLast ?? '', date: state.date ?? '', place: state.site.events[0]?.name ?? '', whatsapp: state.couple.whatsapp ?? '' };
  const shown = useRef(fromStore);
  const storeKey = JSON.stringify(fromStore);
  useEffect(() => {
    const prev = shown.current;
    const next = JSON.parse(storeKey) as typeof fromStore;
    const untouched = first === prev.first && firstLast === prev.firstLast && second === prev.second && secondLast === prev.secondLast && date === prev.date && place === prev.place
      && JSON.stringify(phone) === JSON.stringify(splitPhone(prev.whatsapp));
    shown.current = next;
    if (!untouched) return;
    setFirst(next.first); setFirstLast(next.firstLast); setSecond(next.second); setSecondLast(next.secondLast); setDate(next.date); setPlace(next.place); setPhone(splitPhone(next.whatsapp));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo reacciona a cambios de lo guardado, no a lo que se escribe
  }, [storeKey]);
  useEffect(() => { setPhoto(state.photo); }, [state.photo]);
  // La foto se guarda apenas se elige o se quita, sin esperar a «Guardar» (pedido de la dueña, 2026-11-23). El resto de los datos sigue con «Guardar».
  const choosePhoto = (p: PhotoChoice) => {
    setPhoto(p);
    update(s => ({ ...s, photo: p }));
    toast(p.kind === 'none' ? 'Quitamos la foto.' : 'Foto guardada.');
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    // Al editar, una fecha ya guardada que quedó en el pasado se respeta (solo se exige futura si cambió).
    const changed = date !== (state.date ?? '');
    // Fecha y lugar son opcionales: vacíos significan «todavía no los tenemos».
    const noDate = date === '';
    const found = validateOnboarding({ first, second, date, noDate }, changed ? todayIso() : '0000-01-01');
    // Sin el interruptor «Todavía no tenemos fecha», el aviso de fecha pasada no lo menciona.
    if (found.date) found.date = found.date.replace('marcá «Todavía no tenemos fecha»', 'dejala vacía');
    // ONB-06: el WhatsApp se puede cambiar; si ya había uno, no se puede dejar vacío. Las cuentas anteriores sin WhatsApp lo pueden dejar vacío.
    const hadPhone = !!state.couple.whatsapp;
    const phoneErr = phone.number.trim() || hadPhone ? validatePhone(phone.country, phone.number) : null;
    const all = { ...found, ...(phoneErr ? { phone: phoneErr } : {}) };
    setErrors(all);
    if (Object.keys(all).length) return;
    const whatsapp = phone.number.trim() ? normalizePhone(phone.country, phone.number) : null;
    const couple = { first: first.trim(), second: second.trim(), ...(firstLast.trim() ? { firstLast: firstLast.trim() } : {}), ...(secondLast.trim() ? { secondLast: secondLast.trim() } : {}), ...(whatsapp ? { whatsapp } : {}) };
    update(s => ({
      ...s, couple, date: noDate ? null : date, photo,
      site: { ...s.site, events: s.site.events.map((ev, i) => (i === 0 ? { ...ev, name: place.trim() } : ev)) },
    }));
    toast('Datos guardados.');
    onDone?.();
  };

  return (
    <form onSubmit={save} noValidate className="pn-form pn-couple">
      <div className="pn-couple-fields">
        <div className="pn-two">
          <Field label="Tu nombre" error={errors.first}>{a => <input type="text" id={a.id} autoComplete="given-name" value={first} onChange={e => setFirst(e.target.value)} aria-invalid={a.invalid} aria-describedby={a.describedBy} />}</Field>
          <Field label="Tu apellido">{a => <input type="text" id={a.id} autoComplete="family-name" value={firstLast} onChange={e => setFirstLast(e.target.value)} aria-describedby={a.describedBy} />}</Field>
        </div>
        <div className="pn-two">
          <Field label="Nombre de tu pareja" error={errors.second}>{a => <input type="text" id={a.id} autoComplete="off" value={second} onChange={e => setSecond(e.target.value)} aria-invalid={a.invalid} aria-describedby={a.describedBy} />}</Field>
          <Field label="Apellido de tu pareja">{a => <input type="text" id={a.id} autoComplete="off" value={secondLast} onChange={e => setSecondLast(e.target.value)} aria-describedby={a.describedBy} />}</Field>
        </div>
        <PhoneField id="pn-couple-phone" label="Tu WhatsApp" country={phone.country} number={phone.number} error={errors.phone}
          onChange={v => { setPhone(v); setErrors(x => ({ ...x, phone: undefined })); }} />
        <div className="pn-two pn-when-row">
          <div className="pn-when">
            <Field label="Fecha del casamiento" optional error={errors.date}>{a => <input type="date" id={a.id} value={date} onChange={e => setDate(e.target.value)} aria-invalid={a.invalid} aria-describedby={a.describedBy} />}</Field>
          </div>
          <div className="pn-when">
            <Field label="Lugar del casamiento" optional>{a => <input type="text" id={a.id} autoComplete="off" placeholder="Salón, jardín o ciudad" value={place} onChange={e => setPlace(e.target.value)} aria-describedby={a.describedBy} />}</Field>
          </div>
        </div>
      </div>
      <PhotoTile value={photo} onChange={choosePhoto} />
      <div className="pn-actions is-end">
        {onCancel && <button type="button" className="pn-btn is-ghost" onClick={onCancel}>Cancelar</button>}
        <button type="submit" className="pn-btn is-primary">Guardar</button>
      </div>
    </form>
  );
}

/** Diálogo con el formulario de datos del casamiento (se abre desde el inicio). */
export function CoupleDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="pn-dialog is-couple">
        <DialogTitle>Datos del casamiento</DialogTitle>
        <DialogDescription className="pn-couple-desc">Los cambios se ven al instante en la vista previa.</DialogDescription>
        <CoupleForm onDone={onClose} onCancel={onClose} />
      </DialogContent>
    </Dialog>
  );
}
