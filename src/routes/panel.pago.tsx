import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { Loader2 } from 'lucide-react';
import { Published } from '@/components/panel/publish-flow';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { usePlans } from '@/components/panel/ui';
import { formatPriceWithSign, planById } from '@/lib/weda/plans';
import { publishPaid } from '@/lib/weda/payments';
import { errorText, getOrder, publishRemote, refreshPayments, refreshPublication, useRemote, type OrderStatus } from '@/lib/weda/remote';
import { update } from '@/lib/weda/store';
import type { PlanId } from '@/lib/weda/types';

/* Vuelta del checkout. La URL trae el id de la orden, pero llegar acá NO prueba nada: se pregunta al servidor, que solo marca «pagada» con una
   notificación verificada del proveedor. Mientras está pendiente, se vuelve a preguntar unas veces. Pagada, el servidor ya publicó en el mismo momento
   (BR-01, PAY-07): se muestra la página. Si la publicación falló, «Publicar mi sitio» la reintenta con el mismo pago (DP-25). */
export const Route = createFileRoute('/panel/pago')({
  validateSearch: (q: Record<string, unknown>): { orden?: string; vista?: string } => ({
    ...(typeof q['orden'] === 'string' ? { orden: q['orden'] } : {}),
    ...(typeof q['vista'] === 'string' ? { vista: q['vista'] } : {}),
  }),
  component: PaymentReturn,
});

const POLL_MS = 3000, POLL_MAX = 20;

function PaymentReturn() {
  const { orden, vista } = Route.useSearch();
  const navigate = useNavigate();
  const toHome = () => void navigate({ to: '/panel' });
  const { user, settled } = useRemote();
  const plans = usePlans();
  const [order, setOrder] = useState<OrderStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [polls, setPolls] = useState(0);
  const [pub, setPub] = useState<'checking' | 'idle' | 'busy' | 'done'>('checking');
  const timer = useRef<number | undefined>(undefined);

  const check = useCallback(async () => {
    if (!orden) return;
    const r = await getOrder(orden);
    if (!r.ok) { setError(errorText(r.code)); return; }
    setError(null); setOrder(r.order);
    if (r.order.status === 'paid') {
      void refreshPayments();
      void refreshPublication().then(x => setPub(p => (p === 'busy' ? p : x.published ? 'done' : 'idle')));
    }
    if (r.order.status === 'pending') setPolls(n => n + 1);
  }, [orden]);

  useEffect(() => { if (settled && user) void check(); }, [settled, user, check]);
  useEffect(() => {
    window.clearTimeout(timer.current);
    if (order?.status === 'pending' && polls < POLL_MAX) timer.current = window.setTimeout(() => void check(), POLL_MS);
    return () => window.clearTimeout(timer.current);
  }, [order, polls, check]);

  const publish = () => {
    if (!order || pub === 'busy') return;
    setPub('busy'); setError(null);
    void publishRemote().then(r => {
      if (r.ok) { update(x => (x.publication ? x : publishPaid(x, order.planId as PlanId))); setPub('done'); return; }
      setPub('idle'); setError(errorText(r.code));
    });
  };

  const plan = order ? planById(order.planId as PlanId) : null;
  const price = order ? formatPriceWithSign(order.amount).replace(/^ARS /, '') : '';
  // Rediseño 2026-12-09: una sola cosa por pantalla, grande y en el centro; al publicarse, la pantalla de «ya está en línea».
  // Solo en desarrollo: /panel/pago?vista=publicado|regalos muestra la pantalla de «publicado» sin pagar, para diseñarla.
  if (import.meta.env.DEV && (vista === 'publicado' || vista === 'regalos')) {
    return <div className="pn-page pz-page"><h1 className="pn-sr">Tu pago</h1><Done planId={vista === 'regalos' ? 'regalos' : 'invitacion'} paid={vista === 'regalos' ? 120000 : 140000} onClose={toHome} /></div>;
  }
  return (
    <div className="pn-page pz-page">
      <h1 className="pn-sr">Tu pago</h1>
      {pub === 'done' && order ? <Done planId={order.planId as PlanId} paid={order.amount} onClose={toHome} /> : (
        <section className="pz-state" aria-live="polite">
          {!orden && <Msg title="No encontramos el pago" text="Si empezaste a pagar, volvé a «Publicar» para retomarlo." action={<button type="button" className="pn-btn pz-cta" onClick={plans.open}>Ir a publicar</button>} />}
          {orden && settled && !user && <Msg title="Ingresá para ver tu pago" text="El estado del pago se ve desde tu cuenta." action={<Link to="/crear/cuenta" search={{ modo: 'ingresar' }} className="pn-btn pz-cta">Ingresar</Link>} />}
          {error && <p className="pn-banner" role="alert">{error}</p>}
          {orden && user && !order && !error && <Wait text="Consultando tu pago…" />}
          {order?.status === 'pending' && (
            <Msg title="Esperando la confirmación de Mercado Pago" text={`Si ya pagaste ${price}, puede tardar unos minutos: tu página se publica sola cuando llega. No vuelvas a pagar.`}
              action={<button type="button" className="pn-btn is-ghost" onClick={() => { setPolls(0); void check(); }}>Revisar de nuevo</button>} wait={polls < POLL_MAX} />
          )}
          {order?.status === 'paid' && pub === 'checking' && <Wait text="Pago confirmado. Publicando tu página…" />}
          {order?.status === 'paid' && (pub === 'idle' || pub === 'busy') && (
            <Msg title="Tu pago está confirmado" text="Todavía no pudimos publicar tu página. Probá de nuevo: no se vuelve a cobrar y el link no cambia."
              action={<button type="button" className="pn-btn pz-cta" disabled={pub === 'busy'} aria-busy={pub === 'busy'} onClick={publish}>{pub === 'busy' ? <><Loader2 size={18} className="pn-spin" aria-hidden="true" /> Publicando…</> : 'Publicar mi página'}</button>} />
          )}
          {(order?.status === 'failed' || order?.status === 'cancelled') && (
            <Msg title={order.status === 'failed' ? 'El pago no se aprobó' : 'El pago no se completó'} text={`No se hizo ningún cobro y tu página sigue guardada como borrador${plan ? ` para publicar con ${plan.name}` : ''}.`}
              action={<><button type="button" className="pn-btn pz-cta" onClick={plans.open}>Volver a intentar</button><Link to="/panel" className="pn-btn is-ghost">Volver al panel</Link></>} />
          )}
        </section>
      )}
    </div>
  );
}

/** «¡Felicitaciones!» como un aviso que aparece encima: al cerrarlo (cruz, Escape o tocando afuera) quedás en el Inicio. */
function Done({ planId, paid, onClose }: { planId: PlanId; paid: number; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="pn-dialog pz is-done">
        <DialogTitle className="pn-sr">Tu página está publicada</DialogTitle>
        <DialogDescription className="pn-sr">Pago confirmado. Ya pueden compartir su link.</DialogDescription>
        <Published planId={planId} paid={paid} />
      </DialogContent>
    </Dialog>
  );
}

function Wait({ text }: { text: string }) {
  return <div className="pz-wait" role="status"><Loader2 size={28} className="pn-spin" aria-hidden="true" /><p>{text}</p></div>;
}

function Msg({ title, text, action, wait }: { title: string; text: string; action: ReactNode; wait?: boolean }) {
  return (
    <div className="pz-msg">
      {wait && <Loader2 size={28} className="pn-spin" aria-hidden="true" />}
      <h2 className="pz-title">{title}</h2>
      <p className="pz-sub">{text}</p>
      <div className="pz-msg-actions">{action}</div>
    </div>
  );
}
