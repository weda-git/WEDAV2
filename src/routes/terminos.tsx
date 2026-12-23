import { createFileRoute, Link } from '@tanstack/react-router';
import { formatPrice, PLANS } from '@/lib/weda/plans';
import { CONTACT_EMAIL, CONTACT_HREF, LEGAL_UPDATED } from '@/lib/weda/contact';
import { pageMeta } from '@/lib/site';
import { WedaLogo } from '@/components/weda-logo';

/* Términos y condiciones (versión 2026-12-21). Decisión de la dueña: la identidad pública es solo el nombre comercial «Weda», sin nombre,
   razón social ni CUIT, y sin datos inventados. Ver los riesgos legales de esa decisión en auditoria-extrema/ronda-2/informe/12-legales.md.
   No fue revisado por un abogado: por eso la página todavía no se indexa. */
export const Route = createFileRoute('/terminos')({
  head: () => {
    const { meta } = pageMeta({ title: 'Términos y condiciones • Weda', description: 'Las condiciones para usar y contratar Weda.', path: '/terminos' });
    return { meta: [...meta, { name: 'robots', content: 'noindex, nofollow' }] };
  },
  component: Terms,
});

const Mail = () => <a href={CONTACT_HREF}>{CONTACT_EMAIL}</a>;

function Terms() {
  const prices = PLANS.map(p => `${p.name}: ${formatPrice(p.price)}`).join(' · ');
  return (
    <main className="legal-page" id="main">
      <p className="legal-brand"><Link to="/" className="seed-logo" aria-label="Weda, ir al inicio"><WedaLogo /></Link></p>
      <h1>Términos y condiciones</h1>
      <p className="legal-meta">Última actualización: {LEGAL_UPDATED}</p>
      <p>Estos términos explican cómo funciona Weda, qué contratás, qué hace cada parte y cómo resolvemos cualquier problema. Al crear una cuenta o contratar un plan, los aceptás. Si tenés una duda, escribinos a <Mail />.</p>

      <h2>1. Qué es Weda</h2>
      <p>Weda es una plataforma digital para armar y compartir la experiencia de un casamiento. «Weda» es el nombre comercial con el que prestamos el servicio, y en estos términos lo usamos para referirnos a nosotros.</p>
      <p>Con Weda, una pareja puede:</p>
      <ul>
        <li>armar una lista de regalos para que sus invitados le regalen por transferencia a su propia cuenta;</li>
        <li>armar la página de su casamiento, con su invitación;</li>
        <li>recibir la confirmación de asistencia de sus invitados y organizarlos en grupos y mesas;</li>
        <li>compartir todo con un link.</li>
      </ul>
      <p>Weda no organiza el casamiento ni participa de los pagos entre los invitados y la pareja.</p>

      <h2>2. Tu cuenta</h2>
      <p>Para guardar tu casamiento necesitás una cuenta con tu correo y una clave. Los datos que cargues tienen que ser verdaderos y estar al día. Cuidá tu clave: lo que se haga con tu cuenta se considera hecho por vos. Si la olvidás, podés <Link to="/clave">pedir un enlace para cambiarla</Link>.</p>

      <h2>3. Planes y precio</h2>
      <p>Armar tu casamiento en Weda es gratis, sin tarjeta y sin límite de tiempo. Para publicarlo y compartirlo, contratás un plan:</p>
      <ul>
        {PLANS.map(p => <li key={p.id}><strong>{p.name}</strong> ({formatPrice(p.price)}): {p.tagline}</li>)}
      </ul>
      <p>Es un pago único ({prices}). No hay cuotas mensuales, renovaciones ni cargos automáticos. El precio que ves antes de pagar es el que pagás. Por ahora, el plan no se puede cambiar después de contratarlo.</p>

      <h2>4. Cómo se contrata y se paga</h2>
      <ol>
        <li>Elegís el plan en tu panel. Antes de pagar ves el plan, qué incluye y el precio total.</li>
        <li>El pago se hace en Mercado Pago, con los medios que Mercado Pago ofrezca. Weda no ve ni guarda los datos de tu tarjeta ni de tu cuenta de Mercado Pago: solo recibe si el pago se confirmó y su importe.</li>
        <li>Cuando Mercado Pago confirma el pago, la contratación queda hecha y tu página se publica sola.</li>
      </ol>
      <p>Si el pago queda pendiente o se rechaza, no se publica nada y podés volver a intentarlo. Si ya pagaste un plan, Weda no te deja pagarlo de nuevo.</p>

      <h2>5. Publicación</h2>
      <p>Al confirmarse el pago, tu página queda publicada con las funciones de tu plan y su link queda disponible. La publicación no vence. Lo que cambies y guardes en tu panel se ve en tu página automáticamente. Si falta un dato obligatorio (por ejemplo, el lugar del casamiento), tus invitados siguen viendo la última versión completa hasta que lo completes.</p>
      <p>La página la puede abrir cualquiera que tenga el link. Si querés limitar quién la ve, podés ponerle una contraseña desde el panel.</p>

      <h2>6. Arrepentimiento y devoluciones</h2>
      <p><strong>Tenés 10 días corridos desde que se confirma el pago para arrepentirte</strong>, sin explicar el motivo y sin costo, como establecen la Ley de Defensa del Consumidor (Ley 24.240, art. 34) y el Código Civil y Comercial (art. 1110).</p>
      <ul>
        <li>Lo pedís desde el <Link to="/arrepentimiento">botón de arrepentimiento</Link>, que está en el pie de todas las páginas. No hace falta iniciar sesión.</li>
        <li>Te respondemos con un número de trámite dentro de las 24 horas.</li>
        <li>Te devolvemos el total, por el mismo medio con el que pagaste, a través de Mercado Pago. Cuándo se acredita depende de tu medio de pago.</li>
        <li>Al devolverse el pago, tu página deja de estar publicada. Lo que armaste queda guardado en tu cuenta.</li>
      </ul>
      <p>Pasado ese plazo, el pago no se devuelve por cambio de opinión. Esto no limita los derechos que te da la ley si el servicio no se presta como lo ofrecimos: en ese caso, escribinos y lo resolvemos.</p>
      <p>Si Mercado Pago devuelve el pago o lo anula por un contracargo, la página también deja de estar publicada.</p>

      <h2>7. La lista de regalos y el dinero</h2>
      <p>Los regalos se pagan por transferencia directa desde la cuenta del invitado a la cuenta que cargó la pareja. <strong>Weda no recibe, retiene ni mueve ese dinero</strong>, y no cobra comisión por los regalos.</p>
      <ul>
        <li>La pareja es responsable de que la cuenta de cobro que carga sea suya y esté bien escrita. Por seguridad, cambiarla pide tu clave.</li>
        <li>El invitado es responsable de transferir a la cuenta que muestra la página y de adjuntar el comprobante cuando se le pide.</li>
        <li>Weda no verifica que la transferencia se haya hecho: la pareja la confirma con su banco y el comprobante.</li>
        <li>Si hay un problema con una transferencia (un importe equivocado, una cuenta mal cargada, una devolución entre invitado y pareja), lo resuelven el invitado y la pareja, o sus bancos. Si necesitás ayuda para encontrar la información de un regalo, escribinos.</li>
      </ul>

      <h2>8. Qué hace cada parte</h2>
      <h3>Weda se compromete a</h3>
      <ul>
        <li>prestar el servicio que contrataste, con las funciones de tu plan;</li>
        <li>cuidar tus datos y los de tus invitados como explica la <Link to="/privacidad">política de privacidad</Link>;</li>
        <li>avisarte antes de cambios importantes en el servicio o en estos términos;</li>
        <li>responder tus consultas y reclamos, y gestionar tu arrepentimiento en los plazos de arriba.</li>
      </ul>
      <h3>La pareja se compromete a</h3>
      <ul>
        <li>cargar datos verdaderos y mantenerlos al día;</li>
        <li>tener derecho a usar las fotos, textos y música que sube (por ejemplo, el permiso de quien aparece o del fotógrafo);</li>
        <li>usar los datos de sus invitados solo para organizar su casamiento;</li>
        <li>decidir con cuidado a quién comparte el link.</li>
      </ul>
      <h3>Los invitados se comprometen a</h3>
      <ul>
        <li>dejar datos verdaderos al confirmar asistencia o regalar;</li>
        <li>no usar la página de otra pareja para fines distintos a su casamiento.</li>
      </ul>

      <h2>9. Si algo falla</h2>
      <p>Trabajamos para que Weda funcione siempre, pero puede haber interrupciones por mantenimiento o por fallas de proveedores (por ejemplo, de internet, de los bancos o de Mercado Pago). Si una falla nuestra te impide usar lo que contrataste, escribinos y lo resolvemos.</p>
      <p>Weda no responde por lo que suben o escriben las parejas y los invitados, ni por las transferencias entre invitados y parejas, que no pasan por Weda. Nada de lo que dice esta sección limita los derechos que te da la Ley de Defensa del Consumidor.</p>

      <h2>10. Tus fotos y textos</h2>
      <p>Lo que subís (fotos, nombres, textos) sigue siendo tuyo. Nos das permiso para guardarlo y mostrarlo en tu página, solo para prestarte el servicio. El diseño, el código y la marca Weda son nuestros.</p>

      <h2>11. Uso aceptable</h2>
      <p>No se puede usar Weda para engañar a otras personas, pedir dinero con un fin distinto a un casamiento, publicar contenido ilegal o que afecte derechos de otros, ni intentar entrar a cuentas ajenas. Si pasa, podemos quitar ese contenido o suspender la cuenta, y te lo avisamos por correo.</p>

      <h2>12. Cambios en estos términos</h2>
      <p>Si cambiamos estos términos, actualizamos la fecha de arriba y avisamos por correo a las cuentas activas.</p>

      <h2>13. Consultas y reclamos</h2>
      <p>Para cualquier consulta, problema o reclamo, escribinos a <Mail />. También podés hacer tu reclamo ante la autoridad de Defensa del Consumidor.</p>

      <h2>14. Ley aplicable</h2>
      <p>Estos términos se rigen por las leyes de la República Argentina. Si hay un conflicto, son competentes los tribunales del domicilio de quien contrata, como protege la ley de defensa del consumidor.</p>
    </main>
  );
}
