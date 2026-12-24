# R2-10 · Términos y Privacidad con identidad «Weda» (2026-12-21)

Decisión de la dueña (2026-12-21): la identidad pública y comercial es solo «Weda». No se publican nombre, razón social, CUIT ni domicilio, ni se inventan datos. Hay un canal de contacto directo (`src/lib/weda/contact.ts`, hoy `hola@weda.app`).

Esto **no es asesoramiento legal**. Son los puntos donde la decisión puede chocar con normas vigentes, para llevar a un abogado.

## Conflictos con la decisión

| # | Norma | Qué pide | Riesgo de no cumplirlo |
|---|---|---|---|
| L-1 | Res. SCI 270/2020 (Res. GMC Mercosur 37/2019), vigente desde 2021 | En el sitio, antes de contratar y en lugar visible: nombre comercial **y social**, dirección física y electrónica, correo de atención y **CUIT** del proveedor. | Multas de la Ley 24.240. Es la contradicción más directa con la decisión. |
| L-2 | Ley 25.326, art. 3 y 21 | Las bases de datos personales privadas se **inscriben** en el Registro Nacional de Bases de Datos (AAIP). Se tramita por TAD con clave fiscal: la inscripción queda a nombre de una persona o una sociedad, aunque no se publique. Una base no inscripta se considera ilícita. | Sanciones de la AAIP. No obliga a publicar el nombre, pero sí a inscribirse. |
| L-3 | Ley 25.326, art. 6 | Informar al titular la identidad y el domicilio del responsable de la base. | Hoy la política dice «Weda» y un correo, sin domicilio. |
| L-4 | Normas de ARCA (ex AFIP) | Los sitios que venden suelen mostrar el «Data Fiscal». | Verificar con el contador. |
| L-5 | Facturación | Cobrar los planes requiere emitir comprobantes a nombre de quien cobra. | No es un texto del sitio, pero el CUIT aparece en la factura igual. |

## Otros puntos para el abogado
- **Excepción del art. 1116 CCyC** (productos «claramente personalizados»): podría discutirse si aplica a un sitio armado por la pareja. Los Términos dan igual los 10 días con devolución total, que es lo que ya decidiste (DP-03) y lo más protector.
- **Transferencia internacional:** Supabase (Brasil), Vercel y Resend procesan datos fuera de la Argentina. La política lo dice, pero no afirma garantías que no están verificadas.
- **Plazo de conservación** de proyectos sin publicar (DP-31): sigue pendiente; la política dice que por ahora no se borran.

## Qué quedó en los textos
- Sin `[a completar]`: no hay ningún dato inventado ni marcado.
- Términos: qué es Weda, planes, contratación y pago, publicación, arrepentimiento y devoluciones, la lista de regalos y el dinero, qué hace cada parte, fallas, contenido, uso aceptable, cambios, reclamos y ley aplicable.
- Privacidad: datos por tipo de persona, finalidad, proveedores, qué es público, seguridad, conservación, derechos con los plazos de la ley y el texto obligatorio de la AAIP.
- Las dos páginas siguen sin indexarse hasta la revisión legal.

Fuentes: [Resolución 270/2020](https://www.argentina.gob.ar/normativa/nacional/norma-341933/texto), [Resolución 424/2020](https://www.argentina.gob.ar/normativa/nacional/norma-342869/texto), [obligaciones de los responsables de bases de datos (AAIP)](https://www.argentina.gob.ar/node/53779), [CCyC art. 1116](https://leyes-ar.com/codigo_civil_y_comercial/1116.htm).
