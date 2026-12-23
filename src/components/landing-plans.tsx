import { Link } from '@tanstack/react-router';
import { ArrowRightIcon, LANDING_HIGHLIGHT_ICON, PlusIcon } from '@/components/weda-icons';
import { formatPriceWithSign, PLANS, planById, type Plan } from '@/lib/weda/plans';

/* Planes de la landing (2026-11-03): dos tarjetas, con todo lo que incluye cada una a la vista para no tener que abrir nada.
   Regalos es la lista de regalos; Celebración, el sitio completo con la invitación y la gestión. Las dos tarjetas son iguales: sin plan destacado
   ni cartel «Recomendado» (pedido de la dueña, 2026-12-04). Pago único, sin renovaciones (BR-65). Sin la bajada de los 14 días (pedido de la dueña, 2026-11-20).
   Todo sale de `src/lib/weda/plans.ts`: no se repite ningún precio ni función acá. */

function PlanCard({ plan }: { plan: Plan }) {
  const base = plan.inherits ? planById(plan.inherits) : undefined;
  return (
    <article className="pl-card" aria-labelledby={`plan-${plan.id}`}>
      <header className="pl-head">
        <h3 id={`plan-${plan.id}`}>{plan.name}</h3>
        <p className="pl-product">{plan.product}</p>
      </header>
      <ul className="pl-list">
        {base && <li className="pl-inherit"><PlusIcon size={18} strokeWidth={1.8} aria-hidden="true" /><span><strong>Todo lo de {base.name}</strong>, y además:</span></li>}
        {plan.highlights.map(h => {
          const Icon = LANDING_HIGHLIGHT_ICON[h.icon];
          return <li key={h.label}><Icon size={18} strokeWidth={1.5} aria-hidden="true" /><span>{h.label}</span></li>;
        })}
      </ul>
      <footer className="pl-foot">
        <div className="pl-price">
          <strong>{formatPriceWithSign(plan.price)}</strong>
          <span><b>Pago único</b> · sin renovaciones</span>
        </div>
        <Link to="/" search={{ cuenta: 'crear' }} resetScroll={false} className="pl-cta">Empezar<ArrowRightIcon size={16} aria-hidden="true" /></Link>
      </footer>
    </article>
  );
}

export function LandingPlans() {
  return (
    <section className="plans-section" id="planes">
      <div className="section-inner">
        <div className="plans-head">
          <h2><span className="plans-l1">Armá tu casamiento gratis.</span> <span className="plans-l2">Publicalo cuando estés listo.</span></h2>
        </div>
        <div className="pl-grid">{PLANS.map(p => <PlanCard key={p.id} plan={p} />)}</div>
        {/* R2-09 (auditoría, 2026-12-21): cómo se paga y qué pasa después, al lado del precio. Es la misma frase del diálogo de publicar
            (verificada en el flujo real); no promete nada que el producto no haga. */}
        <p className="pl-trust">El pago se hace en Mercado Pago. Cuando se confirma, tu página se publica sola. <Link to="/privacidad">Política de privacidad</Link></p>
      </div>
    </section>
  );
}
