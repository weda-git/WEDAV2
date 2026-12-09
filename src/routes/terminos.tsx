import { createFileRoute, Link } from '@tanstack/react-router';
import { formatPrice, PLANS, TRIAL_DAYS } from '@/lib/weda/plans';
import { pageMeta } from '@/lib/site';
import { WedaLogo } from '@/components/weda-logo';

/* Términos de uso — BORRADOR (2026-10-29). No fue revisado por un abogado. Antes del lanzamiento: completar lo marcado «a completar», cerrar las
   decisiones comerciales marcadas «decisión pendiente» y hacerlo revisar. Hasta entonces la página no se indexa. Ver docs/auditoria-ux-conversion/production-readiness.md. */
export const Route = createFileRoute('/terminos')({
  head: () => {
    const { meta } = pageMeta({ title: 'Términos de uso • Weda', description: 'Las condiciones para usar Weda.', path: '/terminos' });
    return { meta: [...meta, { name: 'robots', content: 'noindex, nofollow' }] };
  },
  component: Terms,
});

const Todo = ({ children }: { children: string }) => <mark className="legal-todo">[{children} — a completar]</mark>;
const Decide = ({ children }: { children: string }) => <mark className="legal-todo">[decisión pendiente: {children}]</mark>;

function Terms() {
  return (
    <main className="legal-page" id="main">
      <p className="legal-brand"><Link to="/" className="seed-logo" aria-label="Weda, ir al inicio"><WedaLogo /></Link></p>
      <h1>Términos de uso</h1>
      <p className="legal-meta">Última actualización: <Todo>fecha de publicación</Todo></p>

      <h2>1. Qué es Weda</h2>
      <p>Weda, de <Todo>razón social</Todo> (CUIT <Todo>CUIT</Todo>), es una herramienta para que una pareja arme la página de su casamiento, su lista de regalos y la confirmación de asistencia de sus invitados, y la comparta con un link. Weda no organiza el casamiento ni participa de los pagos entre invitados y la pareja.</p>

      <h2>2. Cuenta</h2>
      <p>Para guardar y publicar tu casamiento necesitás una cuenta con correo y clave. Sos responsable de los datos que cargás y de mantener tu clave en reserva. Si la olvidás, podés <Link to="/clave">pedir un enlace para cambiarla</Link>.</p>

      <h2>3. Planes, precio y pago</h2>
      <p>Al crear tu casamiento tenés {TRIAL_DAYS} días para armarlo gratis, sin tarjeta. Si en ese plazo no contratás un plan, tu proyecto queda en pausa: se conserva y lo podés ver, pero no editar ni publicar hasta que contrates. Pagás una sola vez, al contratar, según el plan que elijas: {PLANS.map(p => `${p.name} ${formatPrice(p.price)}`).join(', ')}. Los precios incluyen <Decide>impuestos incluidos o no</Decide>. Por ahora el plan no se puede cambiar después de contratarlo.</p>
      <p>Arrepentimiento y reembolsos: tenés 10 días corridos desde que se confirmó el pago para arrepentirte y recibir la devolución total. Se pide con el <Link to="/arrepentimiento">botón de arrepentimiento</Link>, escribiéndonos; te respondemos con un número de trámite dentro de las 24 horas. Al devolverse, la página deja de estar publicada y lo que armaste queda guardado. Pasado ese plazo no hay devolución, y bajar la página tampoco la genera. Los pagos se procesan con Mercado Pago.</p>

      <h2>4. Publicación</h2>
      <p>Al confirmarse el pago, tu página se publica con el plan contratado y su link queda disponible. No tiene vencimiento ni renovaciones: la podés seguir editando y usando con las funciones de tu plan. Podés bajarla cuando quieras y volver a publicarla con el mismo link. Lo que cambies en el panel se ve en tu página cuando tocás «Publicar los cambios». Cuánto se conserva un proyecto en pausa que nunca se contrató: <Decide>plazo de conservación de proyectos en pausa (DP-31)</Decide>.</p>

      <h2>5. Tus fotos y textos</h2>
      <p>Lo que subís (fotos, nombres, textos) sigue siendo tuyo. Nos das permiso para guardarlo y mostrarlo en tu página, solo para prestarte el servicio. Tenés que tener derecho a usar las fotos que subís (por ejemplo, el permiso de quien aparece o del fotógrafo). Podemos quitar contenido ilegal o que afecte derechos de terceros.</p>

      <h2>6. Regalos</h2>
      <p>Los invitados transfieren directo a la cuenta que cargó la pareja y adjuntan el comprobante. Weda no recibe, retiene ni mueve ese dinero y no cobra comisión. Weda no verifica que la transferencia se haya hecho: la pareja la confirma con su banco y el comprobante.</p>

      <h2>7. Invitados y sus datos</h2>
      <p>La pareja decide a quién comparte el link. Los datos que dejan los invitados al confirmar o regalar los ve la pareja de ese casamiento. Cómo los tratamos está en la <Link to="/privacidad">política de privacidad</Link>.</p>

      <h2>8. Uso aceptable</h2>
      <p>No se puede usar Weda para engañar a terceros, pedir dinero con fines distintos a un casamiento, publicar contenido ilegal ni intentar acceder a cuentas ajenas.</p>

      <h2>9. Responsabilidad</h2>
      <p><Todo>alcance y límites de responsabilidad (revisión legal)</Todo>. Hacemos lo posible para que el servicio funcione siempre, pero puede haber interrupciones.</p>

      <h2>10. Cambios y contacto</h2>
      <p>Si cambiamos estos términos, avisamos por correo a las cuentas activas. Consultas: <a href="mailto:hola@weda.app">hola@weda.app</a>. Ley aplicable y jurisdicción: <Todo>ley y tribunales</Todo>.</p>
    </main>
  );
}
