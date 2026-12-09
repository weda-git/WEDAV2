// Piezas del flujo de publicar y pagar (rediseño 2026-12-09): la vista en miniatura de la página de la pareja con cada plan y la pantalla de
// «ya está publicado», que comparten el diálogo de publicar y la vuelta de Mercado Pago (/panel/pago).
import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight, Check, Copy, ExternalLink } from 'lucide-react';
import { formatPrice, planById } from '@/lib/weda/plans';
import { sitePath } from '@/lib/weda/logic';
import { useRemote } from '@/lib/weda/remote';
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
 * Lo que se ve apenas la página queda publicada (después de pagar o, sin cobro, después de publicar): el link grande para compartir, la página
 * misma al lado y los próximos pasos que de verdad tiene ese plan. `paid`: el importe que confirmó el servidor (solo si hubo cobro).
 */
export function Published({ planId, paid, onNavigate }: { planId: PlanId; paid?: number | undefined; onNavigate?: () => void }) {
  const s = useAppState();
  const { payout } = useRemote();
  const plan = planById(planId);
  const path = `${sitePath(s)}${planId === 'regalos' ? '/regalos' : ''}`;
  const url = fullUrl(path);
  const [copied, setCopied] = useState(false);
  const copy = () => { void navigator.clipboard?.writeText(url).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2500); }, () => undefined); };
  const names = [s.couple.first.trim(), s.couple.second.trim()].filter(Boolean).join(' y ');
  const share = `https://wa.me/?text=${encodeURIComponent(`${planId === 'regalos' ? '¡Nos casamos! Esta es nuestra lista de regalos' : '¡Nos casamos! Acá está nuestra invitación'}: ${url}`)}`;
  const noPayout = !payout?.version;
  const next: { to: string; search?: Record<string, string>; title: string; text: string }[] = [
    ...(noPayout ? [{ to: '/panel/regalos', search: { tab: 'cobro' }, title: 'Cargá tus datos de cobro', text: 'Así tus invitados saben adónde transferirte los regalos.' }] : []),
    ...(planId === 'regalos'
      ? [{ to: '/panel/regalos', search: { tab: 'aportes' }, title: 'Seguí los regalos que llegan', text: 'Cada aporte aparece con su comprobante.' }]
      : [
          { to: '/panel/invitados', title: 'Sumá a tus invitados', text: 'Y mirá quién confirma a medida que responden.' },
          { to: '/panel/invitados', search: { vista: 'mesas' }, title: 'Armá las mesas', text: 'Cuando tengas las confirmaciones.' },
        ]),
    { to: '/panel/sitio', title: 'Seguí editando cuando quieras', text: 'Los cambios se publican con «Actualizar mi sitio». El link no cambia.' },
  ].slice(0, 3);

  // Rediseño 2026-12-09 (estilo cajas): arriba el festejo, grande; debajo, en una caja blanca, el link para compartir y qué sigue.
  return (
    <section className={`pz-done is-${planId}`} aria-labelledby="pz-done-title">
      <div className="pz-done-main">
        <header className="pz-done-hero">
          <span className="pz-done-check" aria-hidden="true"><Check size={28} /></span>
          <p className="pz-done-mark">{paid ? 'Pago confirmado · ' : ''}{planId === 'regalos' ? 'Tu lista ya está publicada' : 'Tu casamiento ya está publicado'}</p>
          <h2 id="pz-done-title" className="pz-done-title">¡Felicitaciones{names ? `, ${names}` : ''}!</h2>
          <p className="pz-done-lead">Ya la puede abrir cualquiera que tenga el link. Compartilo con tus invitados.</p>
        </header>
        <div className="pz-done-card">
          <div className="pz-link">
            <span className="pz-link-url">{shownUrl(path)}</span>
            <button type="button" className="pz-link-copy" onClick={copy} aria-live="polite">{copied ? <><Check size={16} aria-hidden="true" /> Copiado</> : <><Copy size={16} aria-hidden="true" /> Copiar</>}</button>
          </div>
          <div className="pz-done-actions">
            <a className="pn-btn pz-wa" href={share} target="_blank" rel="noopener noreferrer">Compartir por WhatsApp<span className="pn-sr"> (se abre en otra pestaña)</span></a>
            <a className="pn-btn is-ghost" href={path} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" /> Ver mi página<span className="pn-sr"> (se abre en otra pestaña)</span></a>
          </div>
          <h3 className="pz-next-title">Qué sigue</h3>
          <ul className="pz-next">
            {next.map(n => (
              <li key={n.title}>
                <Link to={n.to as never} {...(n.search ? { search: n.search as never } : {})} onClick={onNavigate}>
                  <span><strong>{n.title}</strong><small>{n.text}</small></span>
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <p className="pz-receipt">Plan {plan?.name}{paid ? ` · pagaste ${formatPrice(paid)} una sola vez` : ''}</p>
      </div>
      <PlanShot planId={planId} className="pz-done-shot" />
    </section>
  );
}
