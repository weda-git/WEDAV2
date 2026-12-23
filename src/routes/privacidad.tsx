import { createFileRoute, Link } from '@tanstack/react-router';
import { CONTACT_EMAIL, CONTACT_HREF, LEGAL_UPDATED } from '@/lib/weda/contact';
import { pageMeta } from '@/lib/site';
import { WedaLogo } from '@/components/weda-logo';

/* Política de privacidad (versión 2026-12-21). Decisión de la dueña: la identidad pública es solo el nombre comercial «Weda», sin nombre,
   razón social, CUIT ni domicilio, y sin datos inventados. La Ley 25.326 pide identificar al responsable y registrar la base: ver los riesgos
   en auditoria-extrema/ronda-2/informe/12-legales.md. No fue revisada por un abogado: por eso la página todavía no se indexa. */
export const Route = createFileRoute('/privacidad')({
  head: () => {
    const { meta } = pageMeta({ title: 'Política de privacidad • Weda', description: 'Qué datos personales trata Weda, para qué, cómo los cuida y cómo ejercer tus derechos.', path: '/privacidad' });
    return { meta: [...meta, { name: 'robots', content: 'noindex, nofollow' }] };
  },
  component: Privacy,
});

const Mail = () => <a href={CONTACT_HREF}>{CONTACT_EMAIL}</a>;

function Privacy() {
  return (
    <main className="legal-page" id="main">
      <p className="legal-brand"><Link to="/" className="seed-logo" aria-label="Weda, ir al inicio"><WedaLogo /></Link></p>
      <h1>Política de privacidad</h1>
      <p className="legal-meta">Última actualización: {LEGAL_UPDATED}</p>
      <p>Esta política explica qué datos personales trata Weda, para qué los usa, con quién los comparte, cómo los cuida y cómo podés ejercer tus derechos, según la Ley 25.326 de Protección de los Datos Personales.</p>

      <h2>Quién trata tus datos</h2>
      <p>Weda, la plataforma que presta este servicio, es responsable de las bases de datos que se describen acá. Para cualquier consulta sobre tus datos, escribinos a <Mail />.</p>

      <h2>Qué datos tratamos y para qué</h2>
      <h3>Si armás tu casamiento en Weda</h3>
      <ul>
        <li><strong>Datos de tu cuenta:</strong> correo, clave y WhatsApp. Los usamos para que entres a tu cuenta, para escribirte sobre ella y para darte soporte. Tu WhatsApp no se publica.</li>
        <li><strong>Datos de tu casamiento:</strong> los nombres de la pareja, la fecha, los lugares, las fotos, los textos, la lista de regalos y la lista de invitados. Los usamos para armar y mostrar tu página.</li>
        <li><strong>Datos de cobro de los regalos:</strong> el alias o la cuenta donde querés recibir los regalos. Los mostramos en tu página para que tus invitados te transfieran.</li>
        <li><strong>Datos del pago de tu plan:</strong> qué plan contrataste, el importe, si el pago se confirmó y su número de operación en Mercado Pago. Los usamos para publicar tu página, gestionar un arrepentimiento y cumplir obligaciones legales. Los datos de tu tarjeta o de tu cuenta de Mercado Pago los trata Mercado Pago; Weda no los ve.</li>
      </ul>
      <h3>Si sos invitado</h3>
      <ul>
        <li><strong>Al confirmar asistencia:</strong> nombre, apellido, correo, si asistís y el menú que elegís. Los ve la pareja para organizar su casamiento.</li>
        <li><strong>Al regalar:</strong> nombre, apellido, correo, WhatsApp, tu mensaje, los regalos que elegiste, el importe y el comprobante de la transferencia. Los usamos para avisarle a la pareja, enviarte la constancia y, si falta, pedirte el comprobante. Los ve la pareja, que puede escribirte por WhatsApp para agradecerte. Weda no te escribe por WhatsApp.</li>
      </ul>
      <h3>Novedades de Weda</h3>
      <p>Solo si tildás la casilla «Quiero recibir novedades y promociones de Weda por correo», usamos tu correo para enviarte novedades y promociones. No hace falta para usar Weda, regalar ni confirmar asistencia. Guardamos la fecha y el texto que aceptaste, y podés darte de baja desde cualquier correo.</p>
      <h3>Uso del servicio</h3>
      <p>Guardamos registros de lo que pasa en tu cuenta (por ejemplo, cuándo publicás, pagás o cambiás tu cuenta de cobro) para que el servicio funcione, para cuidar tu seguridad y para resolver problemas. Usamos una cookie para mantener tu sesión iniciada; no usamos cookies de publicidad.</p>

      <h2>Con quién se comparten</h2>
      <p>Los datos de cada casamiento los ve la pareja que lo creó. Para prestar el servicio usamos proveedores que tratan los datos solo para eso:</p>
      <ul>
        <li><strong>Supabase:</strong> guarda la base de datos, las cuentas, las fotos y los comprobantes, en servidores de São Paulo, Brasil.</li>
        <li><strong>Vercel:</strong> aloja el sitio.</li>
        <li><strong>Resend:</strong> envía los correos.</li>
        <li><strong>Mercado Pago:</strong> procesa el pago de los planes y sus devoluciones.</li>
      </ul>
      <p>Algunos de estos proveedores procesan datos fuera de la Argentina. No vendemos tus datos ni los compartimos con fines publicitarios. Solo los entregamos a una autoridad si la ley nos obliga.</p>

      <h2>Qué es público</h2>
      <p>Cuando una pareja publica su página, la puede abrir cualquiera que tenga el link, salvo que la pareja le ponga contraseña. Además, aparece en el buscador de Weda (<Link to="/encontrar">Encontrá un casamiento</Link>) al buscar los nombres de la pareja: el buscador muestra solo los nombres, la fecha y el link, nunca correos, invitados ni regalos. Las páginas de los casamientos no se ofrecen a buscadores como Google.</p>

      <h2>Cómo los cuidamos</h2>
      <ul>
        <li>La comunicación con Weda va cifrada (HTTPS).</li>
        <li>Las claves se guardan cifradas: nadie en Weda puede verlas.</li>
        <li>Los comprobantes de los regalos son privados: solo los ve la pareja de ese casamiento.</li>
        <li>Cambiar la cuenta donde se reciben los regalos pide tu clave.</li>
        <li>Solo las personas de Weda que dan soporte pueden ver los datos de una cuenta, y cada acceso queda registrado.</li>
      </ul>

      <h2>Cuánto tiempo los guardamos</h2>
      <ul>
        <li>Los datos de tu cuenta y de tu casamiento, mientras tu cuenta exista. La página publicada no vence.</li>
        <li>Los datos de los pagos, el tiempo que exigen las leyes impositivas y de defensa del consumidor.</li>
        <li>Los datos de novedades, hasta que te des de baja. Guardamos la baja como constancia.</li>
      </ul>
      <p>Si querés que borremos tu cuenta y tus datos, escribinos. Por ahora no borramos automáticamente los casamientos que no se publicaron.</p>

      <h2>Tus derechos</h2>
      <p>Podés pedir, sin costo, acceder a tus datos, corregirlos, actualizarlos o suprimirlos, escribiendo a <Mail /> desde el correo de tu cuenta. Respondemos el pedido de acceso dentro de los 10 días corridos y el de corrección o supresión dentro de los 5 días hábiles, como indica la Ley 25.326. Si sos invitado y querés que se borren tus datos de un casamiento, también podés pedírselo a la pareja.</p>
      <p>La Agencia de Acceso a la Información Pública, en su carácter de órgano de control de la Ley 25.326, tiene la atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.</p>

      <h2>Cambios en esta política</h2>
      <p>Si cambiamos esta política, actualizamos la fecha de arriba y avisamos por correo a las cuentas activas.</p>

      <h2>Contacto</h2>
      <p>Para cualquier consulta sobre tus datos o sobre Weda, escribinos a <Mail />. Las condiciones de uso están en los <Link to="/terminos">términos y condiciones</Link>.</p>
    </main>
  );
}
