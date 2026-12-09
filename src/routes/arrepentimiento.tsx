import { createFileRoute, Link } from '@tanstack/react-router';
import { pageMeta } from '@/lib/site';
import { WedaLogo } from '@/components/weda-logo';

/* Botón de arrepentimiento (DP-03, PAY-06, CA-9). BORRADOR (2026-12-09): no fue revisado por un abogado (PA-4) y por eso la página no se indexa.
   Se puede pedir sin iniciar sesión (PA-5): por correo a hola@weda.app; con sesión, también desde el panel, en Perfil. */
export const Route = createFileRoute('/arrepentimiento')({
  head: () => {
    const { meta } = pageMeta({ title: 'Botón de arrepentimiento • Weda', description: 'Cómo arrepentirte de la compra de un plan de Weda.', path: '/arrepentimiento' });
    return { meta: [...meta, { name: 'robots', content: 'noindex, nofollow' }] };
  },
  component: Regret,
});

function Regret() {
  return (
    <main className="legal-page" id="main">
      <p className="legal-brand"><Link to="/" className="seed-logo" aria-label="Weda, ir al inicio"><WedaLogo /></Link></p>
      <h1>Botón de arrepentimiento</h1>
      <p>Si compraste un plan de Weda, tenés <strong>10 días corridos</strong> desde que se confirmó el pago para arrepentirte y recibir la devolución total, sin dar explicaciones.</p>

      <h2>Cómo pedirlo</h2>
      <ul>
        <li><strong>Desde tu cuenta:</strong> en el panel, entrá a <Link to="/panel/perfil">Perfil</Link> y tocá «Arrepentirme de la compra».</li>
        <li><strong>Sin iniciar sesión:</strong> escribinos a <a href="mailto:hola@weda.app?subject=Arrepentimiento%20de%20compra">hola@weda.app</a> con el asunto «Arrepentimiento de compra» y el correo con el que creaste tu cuenta.</li>
      </ul>

      <h2>Qué pasa después</h2>
      <p>Te devolvemos el total al mismo medio con el que pagaste, a través de Mercado Pago. Tu página deja de estar publicada y todo lo que armaste queda guardado en tu cuenta. Los plazos de acreditación dependen de tu medio de pago.</p>
      <p>Pasados los 10 días, la compra no tiene devolución. Más detalles en los <Link to="/terminos">términos y condiciones</Link>.</p>
    </main>
  );
}
