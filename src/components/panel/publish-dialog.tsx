import { track } from '@/lib/analytics';
// Publicar: elegir el producto → revisar → publicar → página publicada. Con una publicación hecha, el mismo botón abre «Tu publicación»:
// ver el link, mejorar de plan o bajar la página.
// Publicar exige cuenta: el servidor es el que publica (la página se abre para cualquiera con el link). Sin cuenta, el diálogo pide crearla
// (lo armado pasa a la cuenta) y no muestra nada como publicado. Si el servidor falla, no se marca nada como publicado.
// COBRO (docs/auditoria-ux-conversion/payment-integration.md): con un proveedor configurado, si el plan no está pagado el botón lleva al checkout
// («Ir a pagar»); el pago lo confirma el servidor (webhook) y recién ahí se puede publicar (/panel/pago). Esta pantalla NUNCA dice que se pagó por su
// cuenta: nada de «Pagaste» ni «Total pagado» sin una orden pagada en el servidor. Sin proveedor, publicar no cobra.
import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { BadgeCheck, CalendarClock, Check, ChevronDown, ExternalLink, Loader2, Plus } from 'lucide-react';
import { HIGHLIGHT_ICON, PLAN_ICON } from '@/components/plan-icons';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { dateLabel, draftsFor, sitePath } from '@/lib/weda/logic';
import { isLive, publishPaid, republish, takeDown } from '@/lib/weda/payments';
import { publishedPagesText, publishSummary } from '@/lib/weda/publish';
import { formatPrice, normalizePlanId, PLANS, planById, PRICE_UNIT, type HighlightIcon } from '@/lib/weda/plans';
import { errorText, publishRemote, startCheckout, unpublishRemote, useRemote } from '@/lib/weda/remote';
import { getState, update, useAppState } from '@/lib/weda/store';
import type { PlanId } from '@/lib/weda/types';

type Step = 'choose' | 'review' | 'paying' | 'done' | 'manage';

export function PublishDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const state = useAppState();
  const remoteState = useRemote();
  const online = !!remoteState.user;
  // Con proveedor de pagos, publicar un plan exige que el servidor lo tenga pagado (confirmado por el proveedor, nunca por esta pantalla).
  const charging = !!remoteState.payments?.enabled;
  const paidPlan = remoteState.payments?.paidPlan ? normalizePlanId(remoteState.payments.paidPlan as PlanId) : null;
  const [error, setError] = useState<string | null>(null);
  // Sin cuenta no hay publicación real: una guardada en este navegador (de antes) no se muestra como publicada.
  const pub = online ? state.publication : null;
  const [step, setStep] = useState<Step>(pub ? 'manage' : 'choose');
  const [picked, setPicked] = useState<PlanId | null>(null);
  const [confirmDown, setConfirmDown] = useState(false);
  const [copied, setCopied] = useState(false);
  // «Actualizar mi página»: la página pública es una copia del momento de publicar; esto la actualiza con lo que se editó después.
  const [refresh, setRefresh] = useState<'idle' | 'busy' | 'done'>('idle');

  const plan = planById(picked);
  // Con un plan ya pagado se publica ese, sin otro cobro; otro plan no se puede contratar mientras DP-23 siga pendiente (D-05).
  const mustPay = charging && !!plan && paidPlan === null;
  const otherPaid = !!plan && paidPlan !== null && paidPlan !== plan.id;
  // Ir al checkout: el servidor crea (o reusa) la orden con el monto que corresponde y devuelve adónde ir. Nada se marca como pagado acá.
  const goPay = () => {
    if (!picked || step === 'paying') return;
    setStep('paying'); setError(null);
    track('checkout_started', { plan_id: picked, is_upgrade: false });
    void startCheckout(picked).then(r => {
      if (r.ok) { window.location.assign(r.url); return; }
      setError(errorText(r.code)); setStep('review');
    });
  };
  const summary = picked ? publishSummary(state, picked) : null;
  const blocked = (summary?.blockers.length ?? 0) > 0;
  const live = !!pub && isLive(state);
  // Lo calcula el servidor al guardar: true = la página pública muestra una versión anterior; false = está al día; undefined = todavía no se sabe.
  const pending = remoteState.publication?.pendingChanges;
  const upToDate = pending === false && remoteState.save !== 'saving';
  const amount = plan?.price ?? 0;
  const path = sitePath(state);
  const close = () => { if (step !== 'paying') onClose(); };
  const choose = (id: PlanId) => { track('plan_selected', { plan_id: id }); setPicked(id); setStep('review'); };
  // Publica en el servidor (con cuenta). Si falla, se deshace y no se muestra como publicada. Sin cuenta no se llama: el botón lleva a crearla.
  const pay = () => {
    if (!picked || !online || step === 'paying') return;
    const id = picked;
    setStep('paying'); setError(null);
    const before = getState();
    update(s => publishPaid(s, id));
    void publishRemote().then(r => {
      if (r.ok) { setStep('done'); return; }
      update(s => ({ ...s, publication: before.publication, planId: before.planId }));
      setError(errorText(r.code)); setStep('review');
    });
  };
  const runRemote = (job: () => Promise<{ ok: boolean; code?: string }>, apply: () => void) => {
    setError(null);
    void job().then(r => { if (r.ok) apply(); else setError(errorText(r.code ?? null)); });
  };
  const copyLink = () => {
    const url = new URL(path, window.location.origin).toString();
    void navigator.clipboard?.writeText(url).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2500); }, () => undefined);
  };
  const since = pub ? dateLabel(pub.publishedAt.slice(0, 10)) : '';

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) close(); }}>
      <DialogContent className={`pn-dialog pn-plans-dialog${step === 'choose' ? ' is-products' : ''}`} onInteractOutside={e => { if (step === 'paying') e.preventDefault(); }} onEscapeKeyDown={e => { if (step === 'paying') e.preventDefault(); }}>
        {step === 'choose' && (
          <>
            <DialogTitle>¿Qué querés publicar?</DialogTitle>
            <DialogDescription>Elegí una opción. Cambiarla no borra nada de lo que armaste.</DialogDescription>
            <div className="pn-prods">
              {PLANS.map(p => {
                const base = p.inherits ? planById(p.inherits) : undefined;
                const Head = PLAN_ICON[p.id];
                const drafts = draftsFor(state, p.id);
                // «Ver link»: la página pública real, armada como se vería con este producto (no cambia el plan guardado).
                const link = `${sitePath(state)}${p.id === 'regalos' ? '/regalos' : ''}?plan=${p.id}`;
                return (
                  <article key={p.id} className={`pn-prod${normalizePlanId(state.planId) === p.id ? ' is-current' : ''}`} aria-labelledby={`pn-prod-${p.id}`}>
                    <header className="pn-prod-head">
                      <span className="pn-prod-ico" aria-hidden="true"><Head size={22} strokeWidth={1.5} /></span>
                      <div>
                        <h3 id={`pn-prod-${p.id}`}>{p.name}</h3>
                        <p className="pn-prod-what">{p.product}</p>
                      </div>
                    </header>
                    {normalizePlanId(state.planId) === p.id ? <span className="pn-prod-tag">Tu elección actual</span> : p.id === 'invitacion' && <span className="pn-prod-tag is-recommended">Recomendado</span>}
                    <p className="pn-prod-price"><strong>{formatPrice(p.price)}</strong></p>
                    <ul className="pn-prod-facts">
                      <li><BadgeCheck size={16} strokeWidth={1.6} aria-hidden="true" /> {PRICE_UNIT.charAt(0).toUpperCase() + PRICE_UNIT.slice(1)}</li>
                      <li><CalendarClock size={16} strokeWidth={1.6} aria-hidden="true" /> Sin renovaciones</li>
                    </ul>
                    <ul className="pn-feats">
                      {base && <li className="is-base"><Plus size={18} strokeWidth={1.6} aria-hidden="true" /><span>Todo lo de {base.name}</span></li>}
                      {p.highlights.map(h => {
                        const Icon = HIGHLIGHT_ICON[h.icon];
                        return <li key={h.label}><Icon size={18} strokeWidth={1.5} aria-hidden="true" /><span>{h.label}</span></li>;
                      })}
                    </ul>
                    <details className="pn-prod-more">
                      <summary>Ver más <ChevronDown size={16} aria-hidden="true" /></summary>
                      <ul className="pn-plan-items is-plain">{p.items.map(it => <li key={it}><Check size={16} strokeWidth={1.6} aria-hidden="true" /><span>{it}</span></li>)}</ul>
                      {drafts.length > 0 && <p className="pn-note">No se publica: {drafts.map(d => d.label.toLowerCase()).join(', ')}. Lo que cargaste queda como borrador.</p>}
                    </details>
                    <div className="pn-prod-actions">
                      <a className="pn-btn is-ghost" href={link} target="_blank" rel="noopener noreferrer" aria-label={`Ver cómo queda con ${p.name} (se abre en otra pestaña)`}>
                        <ExternalLink size={16} aria-hidden="true" /> Ver cómo queda
                      </a>
                      <button type="button" className="pn-btn" aria-label={`Publicar ${p.name}`} onClick={() => choose(p.id)}>Publicar</button>
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="pn-actions is-end">
              <button type="button" className="pn-btn is-ghost" onClick={close}>Ahora no</button>
            </div>
          </>
        )}
        {(step === 'review' || step === 'paying') && plan && (
          <>
            <DialogTitle>Publicar · {plan.name}</DialogTitle>
            <DialogDescription>{`${formatPrice(plan.price)} ${PRICE_UNIT}, sin renovaciones. Al confirmarse el pago, tu sitio se publica. Esto es lo que se publica.`}</DialogDescription>
            {summary && (
              <div className="pn-publish">
                {summary.published.length > 0 && (<><p className="pn-group-label">Se publica</p><ul className="pn-plan-items">{summary.published.map(i => <li key={i.feature}><Check size={16} strokeWidth={1.6} aria-hidden="true" /><span><strong>{i.label}</strong> · {i.detail}</span></li>)}</ul></>)}
                {summary.empty.length > 0 && (<><p className="pn-group-label">Incluido, pero vacío</p><ul className="pn-plan-items is-plain">{summary.empty.map(i => <li key={i.feature}><span><strong>{i.label}</strong> · {i.detail}</span></li>)}</ul></>)}
                {summary.drafts.length > 0 && (<><p className="pn-group-label">Queda como borrador</p><ul className="pn-plan-items is-plain">{summary.drafts.map(i => <li key={i.feature}><span><strong>{i.label}</strong> · {i.detail} Se publica desde el plan {i.plan}.</span></li>)}</ul></>)}
                {summary.blockers.length > 0 && (<>
                  <p className="pn-group-label">Para publicar, falta</p>
                  <ul className="pn-plan-items is-plain pn-todo is-block">{summary.blockers.map(t => <li key={t.text}><span>{t.text}</span><Link to={t.to as never} {...(t.search ? { search: t.search as never } : {})} className="pn-link" onClick={close}>{t.cta}</Link></li>)}</ul>
                  <p className="pn-hint">Tus invitados necesitan saber a qué cuenta transferir: sin esto no se puede publicar.</p>
                </>)}
                {!(summary.todo.length === 0 && summary.blockers.length > 0) && <p className="pn-group-label">Antes de publicar</p>}
                {summary.todo.length === 0 && summary.blockers.length > 0 ? null : summary.todo.length === 0
                  ? <p className="pn-note">No te falta nada de lo que Weda puede verificar. Los detalles de estilo (fotos, galería, mensaje) son opcionales.</p>
                  : <ul className="pn-plan-items is-plain pn-todo">{summary.todo.map(t => <li key={t.text}><span>{t.text}</span><Link to={t.to as never} {...(t.search ? { search: t.search as never } : {})} className="pn-link" onClick={close}>{t.cta}</Link></li>)}</ul>}
                {summary.todo.length > 0 && <p className="pn-hint">Son recomendaciones: hoy ninguna impide publicar y podés resolverlas cuando quieras.</p>}
              </div>
            )}
            <dl className="pn-pay">
              <div><dt>Plan</dt><dd>{plan.name}</dd></div>
              <div><dt>Se publica</dt><dd>{publishedPagesText(plan.id)}</dd></div>
              <div><dt>Publicación</dt><dd>Al confirmarse el pago, sin vencimiento</dd></div>
              <div><dt>Se encuentra</dt><dd>Con el link y buscando sus nombres en Weda</dd></div>
              <div className="is-total"><dt>Precio</dt><dd>{formatPrice(amount)} · {PRICE_UNIT}</dd></div>
            </dl>
            {error && <p className="pn-banner" role="alert">No se pudo publicar: {error}</p>}
            {!online
              ? <p className="pn-note" role="status">Para publicar necesitás una cuenta: ahí queda guardado todo lo que armaste y tu sitio se puede abrir desde cualquier lugar.</p>
              : otherPaid
                ? <p className="pn-note" role="status">Ya contrataste {planById(paidPlan)?.name}. Por ahora el plan no se puede cambiar después de contratarlo: publicá con {planById(paidPlan)?.name}.</p>
                : mustPay
                ? <p className="pn-note" role="status">Vas a pagar en una página segura. Cuando el pago se confirma, tu sitio se publica en ese momento.</p>
                : <p className="pn-note" role="status">Al publicar, tu sitio se puede abrir con el link y también se encuentra en Weda buscando sus nombres.</p>}
            <div className="pn-actions is-end">
              <button type="button" className="pn-btn is-ghost" disabled={step === 'paying'} onClick={() => setStep(pub ? 'manage' : 'choose')}>Volver</button>
              {!online
                ? <Link to="/crear/cuenta" className="pn-btn" onClick={onClose}>Crear cuenta para publicar</Link>
                : otherPaid
                  ? <button type="button" className="pn-btn" disabled={blocked} onClick={() => paidPlan && choose(paidPlan)}>Publicar {planById(paidPlan)?.name}</button>
                  : mustPay
                  ? <button type="button" className="pn-btn" disabled={step === 'paying' || blocked} aria-busy={step === 'paying'} onClick={goPay}>
                      {step === 'paying' ? <><Loader2 size={16} className="pn-spin" aria-hidden="true" /> Un momento…</> : `Ir a pagar ${formatPrice(amount)}`}
                    </button>
                  : <button type="button" className="pn-btn" disabled={step === 'paying' || blocked} aria-busy={step === 'paying'} onClick={pay}>
                      {step === 'paying' ? <><Loader2 size={16} className="pn-spin" aria-hidden="true" /> Publicando…</> : 'Publicar'}
                    </button>}
            </div>
          </>
        )}
        {step === 'done' && pub && plan && (
          <>
            <DialogTitle>¡Tu sitio está publicado!</DialogTitle>
            <DialogDescription>Ya lo puede abrir cualquiera que tenga el link.</DialogDescription>
            <dl className="pn-pay">
              <div><dt>Plan</dt><dd>{plan.name}</dd></div>
              <div><dt>Tu link</dt><dd><code>{path}</code></dd></div>
            </dl>
            <div className="pn-actions">
              <a className="pn-btn" href={path} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" /> Ver mi sitio<span className="pn-sr"> (se abre en otra pestaña)</span></a>
              <button type="button" className="pn-btn is-ghost" onClick={copyLink}>{copied ? 'Link copiado' : 'Copiar link'}</button>
            </div>
            <p className="pn-note">Tu sitio está publicado: cualquiera con el link lo puede abrir. Desde «Publicado», arriba a la derecha, lo podés actualizar o bajar cuando quieras.</p>
            <div className="pn-actions is-end"><button type="button" className="pn-btn is-ghost" onClick={onClose}>Listo</button></div>
          </>
        )}
        {step === 'manage' && pub && (
          <>
            <DialogTitle>Tu publicación</DialogTitle>
            <DialogDescription>{live ? `Tu sitio está publicado con el plan ${planById(pub.planId)?.name}.` : `Diste de baja tu sitio. Tu plan ${planById(pub.planId)?.name} sigue contratado: podés volver a publicarlo cuando quieras.`}</DialogDescription>
            <dl className="pn-pay">
              <div><dt>Estado</dt><dd>{live ? (pending ? 'Publicado, con cambios para actualizar' : 'Publicado') : 'Dado de baja'}</dd></div>
              <div><dt>Plan</dt><dd>{planById(pub.planId)?.name}</dd></div>
              <div><dt>Publicado desde</dt><dd>{since}</dd></div>
              {live && <div><dt>Tu link</dt><dd><code>{path}</code></dd></div>}
            </dl>
            {live && (
              <>
                <div className="pn-actions">
                  <a className="pn-btn" href={path} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" /> Ver mi sitio<span className="pn-sr"> (se abre en otra pestaña)</span></a>
                  <button type="button" className="pn-btn is-ghost" onClick={copyLink}>{copied ? 'Link copiado' : 'Copiar link'}</button>
                </div>
                <div className="pn-refresh">
                  {refresh === 'done' && upToDate
                    ? <p className="pn-note" role="status"><Check size={16} aria-hidden="true" /> Listo: tu sitio ya muestra los cambios.</p>
                    : upToDate
                      ? <p className="pn-hint">Tu sitio ya muestra todo lo que guardaste. Si cambiás algo en el panel, te avisamos acá para que lo publiques.</p>
                      : <>
                          {pending
                            ? <p className="pn-note" role="status">Tenés cambios que tus invitados todavía no ven. Actualizá tu sitio para mostrarlos. El link no cambia.</p>
                            : <p className="pn-hint">Lo que cambies en el panel se ve en tu sitio cuando tocás «Actualizar mi sitio». El link no cambia.</p>}
                          <button type="button" className={`pn-btn${pending ? ' pn-update-btn' : ' is-ghost'}`} disabled={refresh === 'busy'} aria-busy={refresh === 'busy'}
                            onClick={() => { setRefresh('busy'); setError(null); void publishRemote().then(r => { if (r.ok) setRefresh('done'); else { setRefresh('idle'); setError(errorText(r.code)); } }); }}>
                            {refresh === 'busy' ? <><Loader2 size={16} className="pn-spin" aria-hidden="true" /> Actualizando…</> : 'Actualizar mi sitio'}
                          </button>
                        </>}
                </div>
              </>
            )}
            <p className="pn-hint">Por ahora el plan no se puede cambiar después de contratarlo.</p>
            {confirmDown ? (
              <div className="pn-note" role="alertdialog" aria-label="Confirmar bajar el sitio">
                <p><strong>¿Bajar tu sitio?</strong> Deja de estar publicado. Tu plan sigue contratado: podés volver a publicarlo cuando quieras.</p>
                <div className="pn-actions is-end">
                  <button type="button" className="pn-btn is-ghost" onClick={() => setConfirmDown(false)}>Cancelar</button>
                  <button type="button" className="pn-btn is-danger" onClick={() => { const apply = () => { update(takeDown); setConfirmDown(false); }; if (online) runRemote(unpublishRemote, apply); else apply(); }}>Sí, bajar el sitio</button>
                </div>
              </div>
            ) : (
              <div className="pn-actions is-end">
                {live
                  ? <button type="button" className="pn-btn is-ghost" onClick={() => setConfirmDown(true)}>Bajar la página</button>
                  : <button type="button" className="pn-btn" onClick={() => { const apply = () => update(republish); if (online) runRemote(publishRemote, apply); else apply(); }}>Volver a publicar</button>}
                <button type="button" className="pn-btn is-ghost" onClick={onClose}>Cerrar</button>
              </div>
            )}
            {error && <p className="pn-banner" role="alert">{error}</p>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
