import { createFileRoute, Link } from '@tanstack/react-router';
import { pageMeta } from '@/lib/site';
import { Check, Clock, Mail } from 'lucide-react';
import { WedaLogo } from '@/components/weda-logo';

/* Botón de arrepentimiento (DP-03, PAY-06, CA-9). BORRADOR (2026-12-09): no fue revisado por un abogado (PA-4) y por eso la página no se indexa.
   Se pide sin iniciar sesión (PA-5), escribiendo a hola@weda.app. Desde 2026-12-09 (decisión de la dueña) no hay devolución automática desde el panel:
   la dueña revisa cada pedido, responde con un número de trámite dentro de las 24 horas y hace la devolución desde Mercado Pago. Este link tiene que
   seguir visible en el pie de todas las páginas (Res. 424/2020). */
export const Route = createFileRoute('/arrepentimiento')({
  head: () => {
    const { meta } = pageMeta({ title: 'Botón de arrepentimiento • Weda', description: 'Cómo arrepentirte de la compra de un plan de Weda.', path: '/arrepentimiento' });
    return { meta: [...meta, { name: 'robots', content: 'noindex, nofollow' }] };
  },
  component: Regret,
});

const MAILTO = 'mailto:hola@weda.app?subject=' + encodeURIComponent('Arrepentimiento de compra')
  + '&body=' + encodeURIComponent('Hola, quiero arrepentirme de la compra de mi plan de Weda.\n\nCorreo de mi cuenta: \nNombres de la pareja: \n');

function Regret() {
  return (
    <main className="legal-page arr" id="main">
      <p className="legal-brand"><Link to="/" className="seed-logo" aria-label="Weda, ir al inicio"><WedaLogo /></Link></p>

      <header className="arr-head">
        <h1>Botón de arrepentimiento</h1>
        <p className="arr-lead">Si compraste un plan de Weda, podés arrepentirte y recibir la devolución total, sin dar explicaciones.</p>
      </header>

      <section className="arr-term" aria-label="Plazo">
        <Clock size={20} aria-hidden="true" />
        <p><strong>10 días corridos</strong> desde que se confirmó el pago.</p>
      </section>

      <section className="arr-card" aria-labelledby="arr-how">
        <h2 id="arr-how">Cómo pedirlo</h2>
        <p>Escribinos a <a href={MAILTO}>hola@weda.app</a> con el asunto «Arrepentimiento de compra» e incluí:</p>
        <ul className="arr-checks">
          <li><Check size={16} aria-hidden="true" /><span>El correo con el que creaste tu cuenta en Weda.</span></li>
          <li><Check size={16} aria-hidden="true" /><span>Los nombres de la pareja, como aparecen en la página.</span></li>
        </ul>
        <p className="arr-note">No hace falta iniciar sesión ni explicar el motivo.</p>
        <a className="arr-btn" href={MAILTO}><Mail size={18} aria-hidden="true" />Escribir para arrepentirme</a>
      </section>

      <section className="arr-card" aria-labelledby="arr-next">
        <h2 id="arr-next">Qué pasa después</h2>
        <ol className="arr-steps">
          <li><span className="arr-num" aria-hidden="true">1</span><div><strong>Te respondemos en 24 horas</strong><p>Con un número de trámite para seguir tu pedido.</p></div></li>
          <li><span className="arr-num" aria-hidden="true">2</span><div><strong>Te devolvemos el total</strong><p>Al mismo medio con el que pagaste, a través de Mercado Pago. Los plazos de acreditación dependen de tu medio de pago.</p></div></li>
          <li><span className="arr-num" aria-hidden="true">3</span><div><strong>Tu página deja de estar publicada</strong><p>Todo lo que armaste queda guardado en tu cuenta.</p></div></li>
        </ol>
      </section>

      <p className="arr-foot">Pasados los 10 días, la compra no tiene devolución. Más detalles en los <Link to="/terminos">términos y condiciones</Link>.</p>
    </main>
  );
}
