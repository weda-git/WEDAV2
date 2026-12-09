import { createFileRoute, Link } from '@tanstack/react-router';
import { pageMeta } from '@/lib/site';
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
    <main className="legal-page" id="main">
      <p className="legal-brand"><Link to="/" className="seed-logo" aria-label="Weda, ir al inicio"><WedaLogo /></Link></p>
      <h1>Botón de arrepentimiento</h1>
      <p>Si compraste un plan de Weda, tenés <strong>10 días corridos</strong> desde que se confirmó el pago para arrepentirte y recibir la devolución total, sin dar explicaciones.</p>

      <h2>Cómo pedirlo</h2>
      <p>Escribinos a <a href={MAILTO}>hola@weda.app</a> con el asunto «Arrepentimiento de compra». Contanos:</p>
      <ul>
        <li>el correo con el que creaste tu cuenta en Weda;</li>
        <li>los nombres de la pareja, como aparecen en la página.</li>
      </ul>
      <p>No hace falta iniciar sesión ni explicar por qué. Dentro de las 24 horas te respondemos con un <strong>número de trámite</strong>.</p>
      <p><a href={MAILTO}>Escribir para arrepentirme</a></p>

      <h2>Qué pasa después</h2>
      <p>Revisamos el pedido y te devolvemos el total al mismo medio con el que pagaste, a través de Mercado Pago. Tu página deja de estar publicada y todo lo que armaste queda guardado en tu cuenta. Los plazos de acreditación dependen de tu medio de pago.</p>
      <p>Pasados los 10 días, la compra no tiene devolución. Más detalles en los <Link to="/terminos">términos y condiciones</Link>.</p>
    </main>
  );
}
