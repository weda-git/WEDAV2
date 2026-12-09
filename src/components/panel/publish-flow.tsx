// Piezas del flujo de publicar y pagar (rediseño 2026-12-09): la vista en miniatura de la página de la pareja con cada plan y la pantalla de
// «ya está publicado», que comparten el diálogo de publicar y la vuelta de Mercado Pago (/panel/pago).
import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { sitePath } from '@/lib/weda/logic';
import { useAppState } from '@/lib/weda/store';
import type { PlanId } from '@/lib/weda/types';
import '@/panel-planes.css';

/** Cómo se ve la página de la pareja con ese plan: su propio borrador, achicado, sin poder tocarlo. Regalos muestra la lista; Celebración, la portada. */
export function PlanShot({ planId, className = '' }: { planId: PlanId; className?: string }) {
  const s = useAppState();
  const src = `${sitePath(s)}${planId === 'regalos' ? '/regalos' : ''}?borrador&plan=${planId}`;
  return (
    <div className={`pz-shot ${className}`} aria-hidden="true">
      <iframe src={src} title="" tabIndex={-1} loading="lazy" />
    </div>
  );
}

/** Link completo de la página, para mostrar y compartir. */
export const fullUrl = (path: string) => (typeof window === 'undefined' ? path : new URL(path, window.location.origin).toString());
const shownUrl = (path: string) => fullUrl(path).replace(/^https?:\/\//, '');

/**
 * Lo que se ve apenas la página queda publicada (después de pagar o, sin cobro, después de publicar). Decisión de la dueña (2026-12-09):
 * solo «Pago confirmado», «¡Felicitaciones!» y compartir; nada más. `paid`: el importe que confirmó el servidor (solo si hubo cobro).
 */
export function Published({ planId, paid }: { planId: PlanId; paid?: number | undefined; onNavigate?: () => void }) {
  const s = useAppState();
  const path = `${sitePath(s)}${planId === 'regalos' ? '/regalos' : ''}`;
  const url = fullUrl(path);
  const [copied, setCopied] = useState(false);
  const copy = () => { void navigator.clipboard?.writeText(url).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2500); }, () => undefined); };
  const share = `https://wa.me/?text=${encodeURIComponent(`${planId === 'regalos' ? '¡Nos casamos! Esta es nuestra lista de regalos' : '¡Nos casamos! Acá está nuestra invitación'}: ${url}`)}`;

  return (
    <section className={`pz-done is-${planId}`} aria-labelledby="pz-done-title">
      <div className="pz-done-card">
        <span className="pz-done-check" aria-hidden="true"><Check size={28} /></span>
        {paid ? <p className="pz-done-mark">Pago confirmado</p> : null}
        <h2 id="pz-done-title" className="pz-done-title">¡Felicitaciones!</h2>
        <p className="pz-done-lead">Ya pueden compartir su link.</p>
        <div className="pz-link">
          <span className="pz-link-url">{shownUrl(path)}</span>
          <button type="button" className="pz-link-copy" onClick={copy} aria-live="polite">{copied ? <><Check size={16} aria-hidden="true" /> Copiado</> : <><Copy size={16} aria-hidden="true" /> Copiar</>}</button>
        </div>
        <div className="pz-done-actions">
          <a className="pn-btn pz-wa" href={share} target="_blank" rel="noopener noreferrer">Compartir por WhatsApp<span className="pn-sr"> (se abre en otra pestaña)</span></a>
          <a className="pn-btn is-ghost" href={path} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" /> Ver mi página<span className="pn-sr"> (se abre en otra pestaña)</span></a>
        </div>
      </div>
    </section>
  );
}
