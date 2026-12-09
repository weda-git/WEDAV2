// SITE-09 · Tarjeta «Privacidad» del editor del sitio: pedir contraseña para ver la invitación y la lista de regalos.
// La contraseña no se guarda en el borrador ni se vuelve a mostrar: va directo al servidor, que guarda solo el hash.
import { useEffect, useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { Field, useToast } from '@/components/panel/ui';
import { api, ApiFailure, useRemote } from '@/lib/weda/remote';

const MIN = 4, MAX = 64;

export function SitePasswordCard() {
  const remote = useRemote();
  const toast = useToast();
  const [on, setOn] = useState<boolean | null>(null);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const signedIn = !!remote.user;

  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    api<{ sitePassword: boolean }>('GET', '/api/wedding/site-password').then(r => { if (alive) setOn(r.sitePassword); }).catch(() => { if (alive) setOn(null); });
    return () => { alive = false; };
  }, [signedIn]);

  // Sin cuenta (sitio local) no hay servidor que cierre nada: la tarjeta no aparece.
  if (!signedIn || on === null) return null;

  async function save(e: FormEvent) {
    e.preventDefault();
    const pw = value.trim();
    if ([...pw].length < MIN) { setError(`Usá al menos ${MIN} caracteres.`); return; }
    setBusy(true);
    setError('');
    try {
      await api('PUT', '/api/wedding/site-password', { password: pw });
      setOn(true); setEditing(false); setValue('');
      toast('Listo: tu sitio pide contraseña.', 'ok');
    } catch (err) {
      setError(err instanceof ApiFailure && err.code === 'not_allowed_as_admin' ? 'La contraseña la cambia solo la pareja.' : 'No pudimos guardar la contraseña. Probá de nuevo.');
    } finally { setBusy(false); }
  }

  async function removePassword() {
    setBusy(true);
    try {
      await api('PUT', '/api/wedding/site-password', { password: null });
      setOn(false); setEditing(false); setValue('');
      toast('Tu sitio ya no pide contraseña.', 'ok');
    } catch { toast('No pudimos quitar la contraseña. Probá de nuevo.', 'error'); }
    finally { setBusy(false); }
  }

  return (
    <section className="ed-card ed-privacy" aria-labelledby="ed-privacy">
      <div className="ed-card-head">
        <div>
          <h2 id="ed-privacy"><Lock size={17} strokeWidth={1.6} aria-hidden="true" /> Privacidad</h2>
          <p className="ed-help">{on ? 'Tu sitio pide contraseña. Sin ella no se ve la invitación ni la lista de regalos.' : 'Cualquiera con el link puede ver tu sitio.'}</p>
        </div>
      </div>
      {editing || !on ? (
        editing ? (
          <form className="ed-privacy-form" onSubmit={save} noValidate>
            <Field label={on ? 'Contraseña nueva' : 'Contraseña'} error={error} hint="Compartila con tus invitados junto con el link. Si la cambiás, van a tener que volver a escribirla.">
              {a => <input type="text" id={a.id} value={value} onChange={e => setValue(e.target.value)} maxLength={MAX} autoComplete="off" spellCheck={false} aria-invalid={a.invalid} aria-describedby={a.describedBy} />}
            </Field>
            <div className="pn-actions">
              <button type="submit" className="pn-btn" disabled={busy}>{busy ? 'Guardando…' : 'Guardar contraseña'}</button>
              <button type="button" className="pn-btn is-ghost" onClick={() => { setEditing(false); setValue(''); setError(''); }} disabled={busy}>Cancelar</button>
            </div>
          </form>
        ) : (
          <div className="pn-actions"><button type="button" className="pn-btn is-ghost" onClick={() => setEditing(true)}>Pedir contraseña</button></div>
        )
      ) : (
        <div className="pn-actions">
          <button type="button" className="pn-btn is-ghost" onClick={() => setEditing(true)} disabled={busy}>Cambiar contraseña</button>
          <button type="button" className="pn-btn is-ghost" onClick={() => void removePassword()} disabled={busy}>Quitar contraseña</button>
        </div>
      )}
    </section>
  );
}
