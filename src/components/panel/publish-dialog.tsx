import { track } from '@/lib/analytics';
// Publicar: elegir el producto → revisar → publicar → página publicada. Con una publicación hecha, el mismo botón abre «Tu publicación»:
// ver el link, mejorar de plan o bajar la página.
// Publicar exige cuenta: el servidor es el que publica (la página se abre para cualquiera con el link). Sin cuenta, el diálogo pide crearla
// (lo armado pasa a la cuenta) y no muestra nada como publicado. Si el servidor falla, no se marca nada como publicado.
// COBRO (docs/auditoria-ux-conversion/payment-integration.md): con un proveedor configurado, si el plan no está pagado el botón lleva al checkout
// («Ir a pagar»); el pago lo confirma el servidor (webhook) y recién ahí se puede publicar (/panel/pago). Esta pantalla NUNCA dice que se pagó por su
// cuenta: nada de «Pagaste» ni «Total pagado» sin una orden pagada en el servidor. Sin proveedor, publicar no cobra.
import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Check, CircleAlert, ChevronDown, ChevronLeft, ChevronRight, ExternalLink, Loader2 } from 'lucide-react';
import { fullUrl, Published } from '@/components/panel/publish-flow';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { dateLabel, draftsFor, sitePath } from '@/lib/weda/logic';
import { isLive, publishPaid, republish, takeDown } from '@/lib/weda/payments';
import { publishSummary } from '@/lib/weda/publish';
import { formatPrice, formatPriceWithSign, normalizePlanId, PLANS, planById, type Plan } from '@/lib/weda/plans';
import { errorText, publishRemote, startCheckout, unpublishRemote, useRemote } from '@/lib/weda/remote';
import { getState, update, useAppState } from '@/lib/weda/store';
import type { PlanId } from '@/lib/weda/types';
import '@/panel-planes.css';

type Step = 'choose' | 'review' | 'paying' | 'done' | 'manage';

/** Lo que se muestra de cada plan al elegir: cuatro tildes en los dos (decisión de la dueña, 2026-12-09).
 *  El plan que incluye a otro arranca por lo principal de ese otro («Lista de regalos») y suma sus tres primeros. */
function chooseHighlights(p: Plan, base?: Plan): string[] {
  const own = p.highlights.map(h => h.label);
  const first = base?.highlights[0]?.label;
  return first ? [first, ...own.slice(0, 3)] : own;
}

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
  const [detail, setDetail] = useState<PlanId | null>(null);
  const [confirmDown, setConfirmDown] = useState(false);
  const [copied, setCopied] = useState(false);
  // «Actualizar mi página»: la página pública es una copia del momento de publicar; esto la actualiza con lo que se editó después.
  const [refresh, setRefresh] = useState<'idle' | 'busy' | 'done'>('idle');

  // Cada paso empieza arriba de todo (en el celu la hoja quedaba en la mitad del paso anterior).
  useEffect(() => { document.querySelector('.pn-dialog.pz')?.scrollTo({ top: 0 }); }, [step]);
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
      <DialogContent className={`pn-dialog pz${step === 'choose' ? ' is-choose' : step === 'done' ? ' is-done' : (step === 'review' || step === 'paying') && plan ? ` is-review is-${plan.id}` : ''}`} onInteractOutside={e => { if (step === 'paying') e.preventDefault(); }} onEscapeKeyDown={e => { if (step === 'paying') e.preventDefault(); }}>
        {step === 'choose' && (
          <>
            <header className="pz-head">
              <DialogTitle className="pz-title">¿Cómo querés publicar?</DialogTitle>
              <DialogDescription className="pn-sr">Pagás una sola vez y tu página queda en línea, sin vencimiento. Cambiar de opción acá no borra nada de lo que armaste.</DialogDescription>
            </header>
            {/* Rediseño 2026-12-09: cada plan se muestra con la página de la pareja tal como quedaría, el precio grande y lo que incluye. */}
            <div className="pz-plans">
              {PLANS.map(p => {
                const base = p.inherits ? planById(p.inherits) : undefined;
                const drafts = draftsFor(state, p.id);
                const link = `${sitePath(state)}${p.id === 'regalos' ? '/regalos' : ''}?plan=${p.id}`;
                const mine = paidPlan === p.id;
                const locked = paidPlan !== null && !mine;
                return (
                  <article key={p.id} className={`pz-plan is-${p.id}${locked ? ' is-locked' : ''}`} aria-labelledby={`pz-${p.id}`}>
                    {/* Cabecera de color en lugar de la foto: verde claro el plan más barato, verde oscuro el más completo. */}
                    <div className="pz-stage">
                      <h3 id={`pz-${p.id}`} className="pz-plan-name">{p.name}</h3>
                      <p className="pz-plan-what">{p.product}</p>
                      <p className="pz-price"><span className="pz-price-n">{formatPriceWithSign(p.price).replace(/^ARS /, '')}</span><span className="pz-price-u">ARS · pago único</span></p>
                    </div>
                    <div className="pz-plan-body">
                      <ul className="pz-feats">
                        {chooseHighlights(p, base).map(label => <li key={label}><Check size={16} aria-hidden="true" /><span>{label}</span></li>)}
                      </ul>
                      <button type="button" className="pz-more-btn" onClick={() => setDetail(p.id)} aria-haspopup="dialog">Ver todo lo que incluye<ChevronRight size={16} aria-hidden="true" /><span className="pn-sr"> en {p.name}</span></button>
                      <div className="pz-plan-actions">
                        {locked
                          ? <p className="pz-note">Ya contrataste {planById(paidPlan)?.name}: por ahora el plan no se puede cambiar.</p>
                          : <button type="button" className="pn-btn pz-cta" onClick={() => choose(p.id)}>{mine ? `Publicar ${p.name}` : `Elegir ${p.name}`}</button>}
                        <a className="pz-peek" href={link} target="_blank" rel="noopener noreferrer">Ver cómo queda<ExternalLink size={14} aria-hidden="true" /><span className="pn-sr"> con {p.name} (se abre en otra pestaña)</span></a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            {detail && (() => {
              const d = planById(detail);
              if (!d) return null;
              const dBase = d.inherits ? planById(d.inherits) : undefined;
              const dLocked = paidPlan !== null && paidPlan !== d.id;
              return (
                <Dialog open onOpenChange={o => { if (!o) setDetail(null); }}>
                  <DialogContent className={`pn-dialog pz-detail is-${d.id}`}>
                    <div className="pz-stage">
                      <DialogTitle className="pz-plan-name">{d.name}</DialogTitle>
                      <DialogDescription className="pz-plan-what">{d.product}</DialogDescription>
                      <p className="pz-price"><span className="pz-price-n">{formatPriceWithSign(d.price).replace(/^ARS /, '')}</span><span className="pz-price-u">ARS · pago único</span></p>
                    </div>
                    <div className="pz-detail-body">
                      {dBase && <p className="pz-detail-base"><Check size={14} aria-hidden="true" />Todo lo de {dBase.name}</p>}
                      <ul className="pz-detail-list">{d.items.map(it => <li key={it}><Check size={14} aria-hidden="true" /><span>{it}</span></li>)}</ul>
                    </div>
                    {!dLocked && <button type="button" className="pn-btn pz-cta" onClick={() => { setDetail(null); choose(d.id); }}>{paidPlan === d.id ? `Publicar ${d.name}` : `Elegir ${d.name}`}</button>}
                  </DialogContent>
                </Dialog>
              );
            })()}
          </>
        )}
        {(step === 'review' || step === 'paying') && plan && (
          <>
            {/* Confirmar (rediseño 2026-12-09, estilo cajas): volver a los planes arriba; la cabecera verde del plan con el precio;
                debajo, en una caja blanca, el link, lo que se publica y el botón. */}
            <button type="button" className="pz-back" disabled={step === 'paying'} onClick={() => setStep(pub ? 'manage' : 'choose')}><ChevronLeft size={16} aria-hidden="true" /> Planes</button>
            <header className="pz-stage pz-review-stage">
              <DialogTitle className="pz-title">Publicar {plan.name}</DialogTitle>
              <DialogDescription className="pz-price is-review"><span className="pz-price-n">{formatPriceWithSign(amount).replace(/^ARS /, '')}</span><span className="pz-price-u">ARS · pago único</span></DialogDescription>
            </header>
            <div className="pz-review-card">
            <div className="pz-url"><span>Tu link</span><strong>{fullUrl(`${path}${plan.id === 'regalos' ? '/regalos' : ''}`).replace(/^https?:\/\//, '')}</strong></div>
            {summary && summary.blockers.length > 0 && (
              <div className="pz-block" role="group" aria-label="Antes de publicar">
                <p><strong>Antes de publicar, falta:</strong></p>
                <ul>
                  {summary.blockers.map(t => <li key={t.text}><CircleAlert size={18} aria-hidden="true" /><span>{t.text}</span><Link to={t.to as never} {...(t.search ? { search: t.search as never } : {})} className="pn-link" onClick={close}>{t.cta}</Link></li>)}
                </ul>
              </div>
            )}
            {summary && (
              <>
                <h3 className="pz-list-title">Se publica</h3>
                {/* Solo lo principal (decisión de la dueña, 2026-12-09): la lista y la página. */}
                <ul className="pz-feats is-cols" aria-label="Se publica">
                  {summary.published.filter(i => i.feature === 'gifts' || i.feature === 'site').map(i => <li key={i.feature}><Check size={16} aria-hidden="true" /><span>{i.label}</span></li>)}
                </ul>
                {summary.todo.length > 0 && (
                  <details className="pz-more">
                    <summary>{summary.todo.length} {summary.todo.length === 1 ? 'detalle opcional' : 'detalles opcionales'} para completar <ChevronDown size={16} aria-hidden="true" /></summary>
                    <ul className="pz-todo">{summary.todo.map(t => <li key={t.text}><span>{t.text}</span><Link to={t.to as never} {...(t.search ? { search: t.search as never } : {})} className="pn-link" onClick={close}>{t.cta}</Link></li>)}</ul>
                  </details>
                )}
              </>
            )}
            {error && <p className="pn-banner" role="alert">No se pudo publicar: {error}</p>}
            <div className="pz-pay">
              {!online
                ? <>
                    <Link to="/crear/cuenta" className="pn-btn pz-cta" onClick={onClose}>Crear cuenta para publicar</Link>
                    <p className="pz-pay-note">Para publicar necesitás una cuenta. Lo que armaste pasa a tu cuenta.</p>
                  </>
                : otherPaid
                  ? <button type="button" className="pn-btn pz-cta" disabled={blocked} onClick={() => paidPlan && choose(paidPlan)}>Publicar {planById(paidPlan)?.name}</button>
                  : mustPay
                    ? <>
                        <button type="button" className="pn-btn pz-cta" disabled={step === 'paying' || blocked} aria-busy={step === 'paying'} onClick={goPay}>
                          {step === 'paying' ? <><Loader2 size={18} className="pn-spin" aria-hidden="true" /> Te llevamos a Mercado Pago…</> : `Pagar ${formatPriceWithSign(amount).replace(/^ARS /, '')}`}
                        </button>
                        <p className="pz-pay-note">El pago se hace en Mercado Pago. Cuando se confirma, tu página se publica sola.</p>
                      </>
                    : <button type="button" className="pn-btn pz-cta" disabled={step === 'paying' || blocked} aria-busy={step === 'paying'} onClick={pay}>
                        {step === 'paying' ? <><Loader2 size={18} className="pn-spin" aria-hidden="true" /> Publicando…</> : `Publicar ${plan.name}`}
                      </button>}
            </div>
            </div>
          </>
        )}
        {step === 'done' && pub && plan && (
          <>
            <DialogTitle className="pn-sr">Tu página está publicada</DialogTitle>
            <DialogDescription className="pn-sr">Ya la puede abrir cualquiera que tenga el link.</DialogDescription>
            <Published planId={plan.id} onNavigate={onClose} />
            <div className="pz-close"><button type="button" className="pn-btn is-ghost" onClick={onClose}>Listo</button></div>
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
