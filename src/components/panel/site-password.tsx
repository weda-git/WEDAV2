// SITE-09 · Contraseña del sitio (interruptor en el banner de «Tu sitio»): pedir contraseña para ver la invitación y la lista de regalos.
// La contraseña no se guarda en el borrador ni se vuelve a mostrar: va directo al servidor, que guarda solo el hash.
import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Field, useToast } from '@/components/panel/ui';
import { api, ApiFailure, useRemote } from '@/lib/weda/remote';

const MIN = 4, MAX = 64;

/** Centro y alto de lo que se ve de verdad, como variables CSS. En iPhone el teclado tapa la página sin achicarla:
 *  con `top: 50%` el cuadro quedaría en parte detrás. Sin `visualViewport`, el CSS usa el centro de la pantalla. */
function useVisibleArea(active: boolean): CSSProperties | undefined {
  const [area, setArea] = useState<{ center: number; height: number } | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return;
    const measure = () => setArea({ center: Math.round(vv.offsetTop + vv.height / 2), height: Math.round(vv.height) });
    measure();
    vv.addEventListener('resize', measure);
    vv.addEventListener('scroll', measure);
    return () => { vv.removeEventListener('resize', measure); vv.removeEventListener('scroll', measure); };
  }, [active]);
  return area ? { '--ed-pass-center': `${area.center}px`, '--ed-pass-height': `${area.height}px` } as CSSProperties : undefined;
}

/** Contraseña del sitio como un interruptor (2026-12-18, pedido de la dueña): va en el banner de «Tu sitio».
 *  Prender abre un cuadro para elegirla; apagar la quita; con la contraseña puesta, «Cambiar» abre el mismo cuadro. */
export function SitePasswordSwitch() {
  const remote = useRemote();
  const toast = useToast();
  const [on, setOn] = useState<boolean | null>(null);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const signedIn = !!remote.user;
  const visibleArea = useVisibleArea(editing);

  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    api<{ sitePassword: boolean }>('GET', '/api/wedding/site-password').then(r => { if (alive) setOn(r.sitePassword); }).catch(() => { if (alive) setOn(null); });
    return () => { alive = false; };
  }, [signedIn]);

  // Sin cuenta (sitio local) no hay servidor que cierre nada: no aparece.
  if (!signedIn || on === null) return null;

  const close = () => { setEditing(false); setValue(''); setError(''); };

  async function save(e: FormEvent) {
    e.preventDefault();
    const pw = value.trim();
    if ([...pw].length < MIN) { setError(`Usá al menos ${MIN} caracteres.`); return; }
    setBusy(true);
    setError('');
    try {
      await api('PUT', '/api/wedding/site-password', { password: pw });
      setOn(true); close();
      toast('Listo: tu sitio pide contraseña.', 'ok');
    } catch (err) {
      setError(err instanceof ApiFailure && err.code === 'not_allowed_as_admin' ? 'La contraseña la cambia solo la pareja.' : 'No pudimos guardar la contraseña. Probá de nuevo.');
    } finally { setBusy(false); }
  }

  async function removePassword() {
    setBusy(true);
    try {
      await api('PUT', '/api/wedding/site-password', { password: null });
      setOn(false);
      toast('Tu sitio ya no pide contraseña.', 'ok');
    } catch { toast('No pudimos quitar la contraseña. Probá de nuevo.', 'error'); }
    finally { setBusy(false); }
  }

  return (
    <>
      <div className="ed-pass">
        <Lock size={15} strokeWidth={1.8} aria-hidden="true" />
        <label className="ed-pass-label">
          <span>Contraseña</span>
          <span className="ed-switch">
            <input type="checkbox" role="switch" checked={on} disabled={busy} onChange={e => { if (e.target.checked) setEditing(true); else void removePassword(); }} aria-label="Pedir contraseña para ver tu sitio" />
            <span className="ed-switch-ui" aria-hidden="true" />
          </span>
        </label>
        {on && <button type="button" className="ed-pass-change" onClick={() => setEditing(true)} disabled={busy}>Cambiar</button>}
      </div>
      <Dialog open={editing} onOpenChange={o => { if (!o) close(); }}>
        <DialogContent className="pn-dialog ed-pass-dialog" style={visibleArea}>
          <DialogTitle className="ed-pass-title">{on ? 'Cambiar contraseña' : 'Poner contraseña'}</DialogTitle>
          <DialogDescription className="ed-pass-desc">Tus invitados deberán ingresarla para acceder a tu sitio.</DialogDescription>
          <form onSubmit={save} noValidate className="ed-pass-form">
            <Field label={on ? 'Contraseña nueva' : 'Elegí la contraseña'} error={error}>
              {a => <input type="text" id={a.id} value={value} onChange={e => setValue(e.target.value)} maxLength={MAX} autoComplete="off" spellCheck={false} autoFocus aria-invalid={a.invalid} aria-describedby={a.describedBy} />}
            </Field>
            <button type="submit" className="pn-btn" disabled={busy}>{busy ? 'Guardando…' : 'Guardar contraseña'}</button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
