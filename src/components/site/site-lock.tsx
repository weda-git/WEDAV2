// SITE-09 · Portada de un sitio con contraseña. Solo los nombres de la pareja (decisión de la dueña): nada de foto, fecha ni lugar.
// El servidor no manda nada más hasta que la contraseña es correcta; al acertar deja la cookie de entrada y se vuelve a cargar la página.
import { useId, useState, type FormEvent } from 'react';
import { useRouter } from '@tanstack/react-router';
import { unlockSite } from '@/lib/weda/public-api';
import '@/invitacion.css';

export function SiteLock({ slug, names }: { slug: string; names: string }) {
  const router = useRouter();
  const id = useId();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!password.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await unlockSite(slug, password);
      await router.invalidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos entrar. Probá de nuevo.');
      setBusy(false);
    }
  }

  return (
    <div className="dm-root">
      <main id="main" className="iv-lock">
        <p className="iv-lock-eyebrow">Nos casamos</p>
        <h1 className="iv-lock-names">{names}</h1>
        <form className="iv-lock-form" onSubmit={submit} noValidate>
          <label htmlFor={id} className="iv-lock-label">Contraseña</label>
          <input
            id={id}
            type="password"
            className="iv-lock-input"
            value={password}
            onChange={e => setPassword(e.target.value)}
            autoComplete="current-password"
            maxLength={64}
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}-help`}
            required
          />
          <p id={`${id}-help`} className="iv-lock-help" aria-live="polite">{error || 'La encontrás en el mensaje con el que te invitaron.'}</p>
          <button type="submit" className="iv-lock-btn" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
        </form>
      </main>
    </div>
  );
}
