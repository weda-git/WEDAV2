# Weda · Inventario de funcionalidades (anexo 01)

Anexo del [Product Blueprint](00-product-blueprint.md). Fecha de la auditoría: 2026-10-31. Complementos: [reglas de negocio](02-business-rules-catalog.md) · [decisiones y riesgos](03-open-decisions-and-risks.md) · [preparación comercial](04-mvp-readiness.md) · [roadmap](05-implementation-roadmap.md).

## 0. Cómo leer este inventario

**Evidencia usada.** Se leyó el código (`src/server/`, `src/lib/weda/`, `src/routes/`, `src/components/`, `src/test/`, `e2e/`) y la documentación. El 2026-10-31 se ejecutaron:

| Comprobación | Resultado |
|---|---|
| `npx tsc --noEmit` | **0 errores** |
| `npx vitest run` | **18 archivos, 195 pruebas, todas pasan** (10 archivos de interfaz y lógica: 127 pruebas; 8 archivos de servidor sobre una base SQLite real temporal: 68) |
| Pruebas E2E de navegador (`e2e/`, Playwright) | **No se ejecutaron en esta auditoría** (requieren Chromium y un servidor, y crearían cuentas). Existen ~105 pruebas escritas. Su resultado es **NO VERIFICADO** hoy; los documentos antiguos citan corridas de octubre |
| Pruebas con personas, carga, base corrupta, proveedor de pagos o correo reales | **No existen / no se hicieron** |

**Estados de código.** *Implementada y probada* (existe y una prueba automática que pasó hoy ejerce el comportamiento) · *Implementada parcialmente* · *Implementada sin pruebas suficientes* · *Diseñada, no implementada* (hay decisión o diseño, no hay código) · *No diseñada* · *No verificada*.

**Estado documental.** DECIDIDO · DOCUMENTADO (figura en documentos, sin aprobación confirmada) · PENDIENTE (falta una decisión). Una **entidad** del modelo conceptual no es una funcionalidad: las 86 entidades de `docs/data-architecture/` son diseño; la base real tiene 16 tablas.

**Tests.** «U» = prueba unitaria o de integración que pasó hoy (archivo entre paréntesis); «E2E» = existe una prueba de navegador que no se ejecutó hoy; «—» = sin prueba.

---

## 1. Landing y adquisición (LAN)

| ID | Funcionalidad | Estado documental | Estado en código | Tests | Observaciones |
|---|---|---|---|---|---|
| LAN-01 | Landing comercial con hero, funciones, planes con precio y CTA a `/crear/cuenta` | DOCUMENTADO (`ux-flows` §1) | **Implementada** (`src/routes/index.tsx`, `landing-plans.tsx`): dos tarjetas, Regalos y Celebración (D-01) | U (`landing-plans`) · E2E | *Actualizado 2026-11-03:* muestra «Pago único · Publicada 1 año» (`PUBLICATION_TERM`); el inicio de la vigencia sigue abierto (IC-16). Regalos todavía menciona «tarjeta» (IC-07) |
| LAN-02 | Testimonios (4) o «Por qué Weda» si la lista queda vacía | DECIDIDO por la dueña (2026-10-29) | **Implementada** (`src/lib/testimonials.ts`) | U (landing) | La dueña responde por su autenticidad; `PRODUCT.md` los llama ficticios y el hallazgo F-10 sigue «pendiente» (IC-19) |
| LAN-03 | Sitio de ejemplo `/ejemplo`, `/ejemplo/regalos` | DOCUMENTADO | **Implementada** (datos de muestra) | U (`demo-lib`) | Pareja ficticia; es un ejemplo, no un evento real |
| LAN-04 | Buscador de invitaciones por enlace `/encontrar` | DOCUMENTADO (F-04) | **Implementada** | E2E | Pide pegar el enlace; no hay directorio público (decisión de privacidad pendiente) |
| LAN-08 | Buscar un casamiento por el nombre de los novios en `/encontrar` (todos los publicados, D-08) | DECIDIDO (D-08) | **Implementada** ([spec](../../specs/LAN-08-busqueda-por-nombre/spec.md)) | U (`search`) · E2E (`search-by-name`) | La revisión legal del aviso en `/privacidad` está pendiente |
| LAN-05 | SEO: canonical, Open Graph, sitemap con `VITE_SITE_URL`; datos estructurados (JSON-LD `Organization` y `WebSite`) en la home, con URLs absolutas solo si hay dominio; invitaciones `noindex` | DOCUMENTADO | **Implementada** | U (`site-seo`: 7) | Indexar invitaciones: decisión pendiente |
| LAN-06 | Analítica del navegador (8 eventos) | DECIDIDO: apagada hasta política y consentimiento (P14) | **Implementada y apagada** por defecto (`VITE_ANALYTICS=on` la enciende) | U parcial (`funnel`) | Coherente con la decisión |
| LAN-07 | Páginas legales `/terminos`, `/privacidad` | DOCUMENTADO como **borrador sin revisión legal** | **Implementada como borrador** | — | Marcadas «a completar»; dicen «6 meses» y retención «mientras la cuenta esté activa» (IC-14) |

## 2. Registro, ingreso y cuenta (AUTH)

| ID | Funcionalidad | Estado documental | Estado en código | Tests | Observaciones |
|---|---|---|---|---|---|
| AUTH-01 | Registro e ingreso con correo y clave | DECIDIDO | **Implementada y probada** (`service.ts`, scrypt, cookie `HttpOnly`, sesión 30 días) | U (`auth-isolation`: 11, `hardening`) | Límite de 8 intentos por correo+IP en memoria |
| AUTH-02 | Recuperar la clave por correo (token de un uso, 1 hora, cierra sesiones) | DOCUMENTADO | **Implementada y probada** | U (`password-reset`: 5) | El correo real (Resend) **nunca se probó**: sin él, quien olvida la clave no entra |
| AUTH-03 | Ingreso con Google | DECIDIDO agregar (Apple descartado) | **No implementada**: el botón muestra «todavía no está habilitado» | E2E (`account-flow`) | No hay OAuth |
| AUTH-04 | Verificación del correo al registrarse | DOCUMENTADO como pendiente | **No implementada** | — | `users` no tiene marca de verificación |
| AUTH-05 | Cambiar el correo; cambiar la clave desde el perfil | DOCUMENTADO como pendiente | **Parcial**: la clave se cambia con el enlace por correo o desde «Tu cuenta» en `/panel/perfil`, con la clave actual (`POST /api/auth/password`; 2026-10-31); el correo no se puede cambiar | U (reset, `password-change`: 4, `password-form`: 7) | |
| AUTH-06 | Cierre de sesión; lista o cierre remoto de sesiones | — | **Parcial**: cierra la sesión actual; «Sesiones» en `/panel/perfil` muestra cuántas hay abiertas en otros lugares y las cierra (`GET /api/auth/sessions`, `POST /api/auth/sessions/close-others`; 2026-10-31); cambiar la clave también las cierra. No hay lista por dispositivo: `sessions` no guarda navegador ni lugar | U (`auth-isolation`, `password-change`, `sessions`: 4, `sessions-row`: 3) | Ver detalle por dispositivo requiere columnas nuevas (cambio de esquema) |
| AUTH-07 | Segundo factor (MFA) | DECIDIDO obligatorio para personal y ofrecido al propietario (P5 abierta) | **No implementada** | — | Depende de P5 |

## 3. Onboarding (ONB)

| ID | Funcionalidad | Estado documental | Estado en código | Tests | Observaciones |
|---|---|---|---|---|---|
| ONB-01 | Alta en pasos: cuenta → nombres y WhatsApp → fecha → foto (opcional) → panel | DOCUMENTADO; **ajustado por ONB-06** (2026-11-23) | **Implementada** (`crear.*`): el WhatsApp de la pareja es obligatorio y la fecha también, salvo «Todavía no la sabemos» ([spec GIFT-15](../../specs/GIFT-15-whatsapp-y-agradecer/spec.md)) | E (`whatsapp.spec.ts`, `helpers.ts`) | |
| ONB-02 | Prueba gratuita: se ve y se arma todo sin plan; el plan se elige al publicar | DECIDIDO (D-01, D-02, 2026-11-03) | **Implementada** (2026-11-04, PAY-01): se ve y se edita todo; operar invitados y mesas exige Celebración publicada | U (planes) | PAY-01 | Dos planes acumulativos de pago único: **Regalos ARS 120.000** · **Celebración ARS 140.000** (BR-13, D-09) | DECIDIDO (dueña, 2026-11-03, D-01) | **Implementada** (`plans.ts`; `completo` se lee como Celebración) | U (`weda-logic` planes, `landing-plans`, `payments`) | Impuestos sin decidir (DP-17). *Antes: tres planes con Celebración Plus 150.000* |
| ONB-03 | Banner «Primeros pasos» y progreso por etapas | DOCUMENTADO | **Implementada** (`journey.ts`) | U (`weda-logic` journey) | |
| ONB-04 | Panel sin cuenta (borrador local) | DOCUMENTADO | **Implementada**: sin cuenta se guarda en `localStorage`; publicar exige cuenta | U (`store-performance`, `app-routing`) | Alineado con lo auditado (F-02) |
| ONB-05 | **Eliminado el 2026-12-09 (dueña): sin trial ni pausa.** Antes: **Trial de 14 días** desde que se crea la celebración y **pausa** en solo lectura al vencer sin contratar (BR-63, BR-64) | **DECIDIDO** (D-06, 2026-11-04) | **Implementada** (2026-11-04, PAY-07): `weddings.trial_started_at`; banner con los días y aviso de pausa en el panel | U (`trial-lifecycle`, `migration-8`) · E2E (`desktop/journeys`) | Correos del trial: DP-30. Conservación de pausados: DP-31 |

## 4. Contratación, planes y pago (PAY)

| ID | Funcionalidad | Estado documental | Estado en código | Tests | Observaciones |
|---|---|---|---|---|---|
| PAY-01 | Dos planes acumulativos de pago único: **Regalos ARS 120.000** · **Celebración ARS 140.000** (BR-13, D-09) | DECIDIDO (dueña, 2026-11-03, D-01) | **Implementada** (`plans.ts`; `completo` se lee como Celebración) | U (`weda-logic` planes, `landing-plans`, `payments`) | Impuestos sin decidir (DP-17). *Antes: tres planes con Celebración Plus 150.000* | Tres planes acumulativos con precios en ARS: Regalos 95.000 · Celebración 140.000 · Celebración Plus 150.000 | DECIDIDO como valores de referencia (autora; «pago único» 2026-10-21) | **Implementada** (`plans.ts`) | U (`weda-logic` planes, `landing-plans`) | `PRODUCT.md` cita otros precios (180.000/320.000) y `ux-flows` §3 dice «no se afirma pago único» (IC-11) |
| PAY-02 | El plan define qué se publica (BR-14) y qué se puede operar (BR-62); ver y editar contenido no dependen del plan | DECIDIDO (D-02, 2026-11-03) | **Implementada** (2026-11-04, PAY-01): `publishes()` y `operates()`; el servidor rechaza con `403`/`410` | U (publicación) | [PAY-01](../../specs/PAY-01-plan-alcance/spec.md) |
| PAY-03 | Cambio de Regalos a Celebración después de contratar | **PENDIENTE** (DP-23, BR-15) | **Bloqueada** (2026-11-04, PAY-01): `409 plan_change_pending`, sin mejoras ni cobros adicionales | U (`payments-flow`, `payments`) | Bloqueada mientras DP-23 siga pendiente (D-05). *Antes: «mejora pagando la diferencia», DOCUMENTADO* |
| PAY-04 | Orden de compra con monto calculado por el servidor, reusada ante doble clic | DOCUMENTADO | **Implementada** (`startCheckout`) | U (`payments-flow`) | |
| PAY-05 | Notificaciones del proveedor firmadas e idempotentes | DOCUMENTADO | **Implementada solo con el adaptador de PRUEBA** | U | **No existe un proveedor real**; el webhook general responde 501 |
| PAY-06 | Cobro real con **Mercado Pago Checkout Pro** | **DECIDIDO** (DP-15 parcial, 2026-12-09) | **Implementada, sin activar** (2026-12-09, [PAY-06](../../specs/PAY-06-mercado-pago/spec.md)): adaptador `mercadopago`; se activa con `WEDA_PAYMENTS_PROVIDER=mercadopago`, `MP_ACCESS_TOKEN` y `MP_WEBHOOK_SECRET` | S (`payments-mercadopago`) | Factura pendiente (DP-15). Sin activar, publicar sigue siendo gratis (IC-17) |
| PAY-07 | **Contratar y publicar en un solo momento**: al confirmarse el pago el servidor publica con el plan pagado (BR-01) | **DECIDIDO** (2026-10-31; D-06, 2026-11-04) | **Implementada** (2026-11-04, [PAY-07](../../specs/PAY-07-trial-contratacion-permanencia/spec.md)): `handlePaymentNotification` publica; si falla, `paid_unpublished` y «Publicar mi página» reintenta sin cobrar | U (`trial-lifecycle`, `payments-flow`, `funnel`) · E2E (`payments`) | IC-01 resuelta |
| PAY-08 | ~~Aceptación expresa de las 6 condiciones de vigencia antes de contratar (P33)~~ | **SIN OBJETO** (D-06, 2026-11-04): no hay vigencia (BR-65) | — | — | La aceptación de los términos sigue pendiente de redacción legal |
| PAY-09 | Arrepentimiento y reembolso de un plan | **DECIDIDO** (DP-03, 2026-12-09) | **Implementada** (2026-12-09, PAY-06): botón en Perfil dentro de los 10 días, página `/arrepentimiento` en el pie y estado `refunded`; una devolución o contracargo desde Mercado Pago también baja la página. Desde 2026-12-21 (PAY-10) la dueña ejecuta la devolución desde la ficha de la cuenta en `/admin` | S (`payments-mercadopago`) | Falta la revisión legal del texto (PA-4) |
| PAY-10 | Facturación / comprobante de compra de Weda | **PENDIENTE** (P6) | **No implementada** | — | `Invoice` está solo en el modelo conceptual |
| PAY-11 | Planes en USD | PENDIENTE (P4) | **No implementada** | — | `CURRENCY = 'ARS'` fijo |

## 5. Panel de la pareja: inicio y cuenta (DASH)

| ID | Funcionalidad | Estado documental | Estado en código | Tests | Observaciones |
|---|---|---|---|---|---|
| DASH-01 | Inicio con etapas, siguiente paso y estado de publicación | DOCUMENTADO | **Implementada** | U (journey) · E2E | |
| DASH-02 | Ayuda con preguntas frecuentes y contacto | DOCUMENTADO (respuestas de la dueña) | **Implementada** (`panel.tsx`) | — | *Actualizado 2026-11-04 (PAY-07):* trial de 14 días, pausa y «no vence»; la respuesta sobre cambiar de plan promete «pagás la diferencia» (IC-27) |
| DASH-03 | Vista previa privada de la invitación (celular/compu) | DOCUMENTADO | **Implementada**; desde el 2026-11-04 no escribe nada (PAY-01, F6) | E2E | PAY-01 |
| DASH-04 | Aviso «hay cambios sin publicar» | REEMPLAZADO (2026-12-18) por PUB-09 | Ya no hay aviso ni botón «Actualizar mi sitio»: lo publicado se actualiza solo. Sin ningún aviso: si falta un dato obligatorio, lo dice el paso «Tu sitio» del Inicio | U (`pending-changes`, `publish-pending`) | `specs/PUB-09-actualizacion-automatica/` |
| DASH-05 | Fecha exacta de vencimiento y avisos 30/7/1 días | **DECIDIDO** (P23) | **No implementada** | — | Hoy el panel muestra una vigencia calculada en el cliente (6 meses) |
| DASH-06 | Perfil: datos del casamiento y de la cuenta | DOCUMENTADO | **Parcial** (ver AUTH-05) | E2E | |
| DASH-07 | Eliminar la cuenta o el casamiento | DECIDIDO (procedimiento P32/P30) | **No implementada** | — | No hay ruta ni pantalla |

## 6. Lista de regalos (GIFT)

| ID | Funcionalidad | Estado documental | Estado en código | Tests | Observaciones |
|---|---|---|---|---|---|
| GIFT-01 | Catálogo, sets y regalo propio; ordenar; quitar | DOCUMENTADO | **Implementada** (`panel.regalos.tsx`, `logic.ts`) | U (`weda-logic` regalos) | |
| GIFT-02 | Datos de cobro: banco, CBU y alias, con validación de formato | DOCUMENTADO | **Implementada** | U (validaciones de alias, `payout`) | Desde 2026-10-31 se guardan **fuera del borrador**, con versiones (`payout_methods`); ver GIFT-14 |
| GIFT-03 | Lista pública de regalos y flujo de regalar (elegir → datos → comprobante) | DOCUMENTADO | **Implementada** (`gifts-page.tsx`) | U (`wedding-flow`) · E2E | |
| GIFT-04 | **Comprobante obligatorio en el mismo envío** («sin comprobante no hay regalo») | DECIDIDO (dueña, 2026-10-28) | **Implementada y probada** | U (`wedding-flow`) | |
| GIFT-05 | Correo del invitado obligatorio y constancia por correo | DECIDIDO | **Implementada**; el envío real no se probó | U (`wedding-flow`) | Sin `RESEND_API_KEY` no sale ningún correo |
| GIFT-06 | Aportes recibidos en el panel (quién, regalos, monto, mensaje, estado, ver comprobante, pedir comprobante) | DOCUMENTADO | **Implementada** (lee `GET /api/contributions`) | U (API) | Los textos dicen «Aportes recibidos» (IC-07) |
| GIFT-07 | **Confirmar o rechazar un aporte (revisión manual)** | DOCUMENTADO («reglas propuestas, pendientes de confirmación comercial») | **Implementada** (2026-10-31): «Confirmar» (solo con comprobante), «Rechazar» (pide confirmación) y «Volver a revisar» en «Aportes» del panel; los rechazados se ven pero no suman; desde GIFT-08 volver a revisar no depende de otros aportes | U (`wedding-flow`, `contribution-review`: 4) | Resuelve IC-08 |
| GIFT-08 | **Regalos repetibles, sin stock ni bloqueo** | **DECIDIDO** (Q1) | **Implementada y probada** (2026-10-31): el mismo regalo se puede regalar las veces que sea (también en envíos simultáneos); sin «Ya elegido»; la API pública ya no devuelve `takenGiftIds`. Sin cambios de esquema | U (`wedding-flow`, `gifts-repeatable`: 2, `contribution-review`) | IC-03 resuelta. Tampoco en `/ejemplo`: ni «Ya elegido» ni «Elegido por vos» |
| GIFT-09 | Aporte de importe libre | **DECIDIDO** (Q1) | **Implementada y probada** (2026-11-05, spec y plan aprobados el 2026-11-01): la pareja lo habilita en Regalos → Mis regalos, con mínimo opcional (desde $ 1.000); se publica con la página; el invitado elige el monto en la primera tarjeta de la lista y lo combina con regalos (un renglón libre por aporte); el servidor valida contra lo publicado. Migración 9 (`contribution_items` con `kind`) | U (`free-amount-ui`), I (`free-amount`) | Moneda en GIFT-10 |
| GIFT-10 | Moneda de recepción ARS o USD, importes con moneda | **DECIDIDO** (Q3) | **Implementada, v2** (2026-11-23, [spec](../../specs/GIFT-10-moneda-de-la-lista/spec.md)): la pareja elige Pesos, Dólares o Las dos al agregar el primer regalo (y lo cambia cuando quiere); cada regalo tiene precio en las dos monedas (catálogo fijo; en los propios se sugiere a $ 1.500 por dólar, redondeado, y se edita); con «Las dos» el invitado elige la moneda; una cuenta de cobro por moneda; cada aporte guarda su moneda y los totales van por moneda | U (`currency.test.ts`), S (`server/currency.test.ts`), E (`e2e/currency.spec.ts`) | Planes de Weda siguen en pesos (PAY-11) |
| GIFT-11 | Tarjeta como medio para regalar | PENDIENTE | **No disponible**: 501 `card_not_available`; el plan «Regalos» ya no la promete (DP-20, 2026-12-09) | U | IC-07 |
| GIFT-12 | Libro inmutable de transacciones | **DECIDIDO** (A5) | **No implementada** (el estado del aporte es mutable) | — | |
| GIFT-13 | Exportar regalos, aportes y resumen financiero; ZIP de comprobantes | **DECIDIDO** | **No implementada** | — | Hoy solo se exportan invitados |
| GIFT-14 | Cambio de alias con reautenticación, confirmación, auditoría y aviso (Q4) | **DECIDIDO** (extras en P5) | **Implementada y probada, nivel base** (2026-10-31): `POST /api/wedding/payout` con la clave, sobre la versión vigente, hasta 3 cambios por día; versiones de solo agregado; correo al dueño con datos enmascarados; un guardado del borrador ya no cambia el destino | U (`payout`: 8, `auth-isolation`, `payout-form`: 4) | Los invitados lo ven al publicar los cambios. Extras de DP-01 pendientes; los aportes todavía no registran a qué destino se informaron |
| GIFT-15 | WhatsApp de quien regala y «Agradecer por WhatsApp» | **DECIDIDO** (dueña, 2026-11-23) | **Implementada** ([spec](../../specs/GIFT-15-whatsapp-y-agradecer/spec.md)): WhatsApp obligatorio al regalar (servidor y página); en «Aportes recibidos», un botón abre WhatsApp con un mensaje de agradecimiento listo y el aporte queda «Agradecido»; nunca se publica; enmascarado en la administración | U (`whatsapp.test.ts`), S (`server/whatsapp.test.ts`, `admin.test.ts`), E (`whatsapp.spec.ts`) | Weda no manda mensajes de WhatsApp por su cuenta |
| GIFT-16 | Regalo grupal: de parte de quiénes | **DECIDIDO** (dueña, 2026-11-24) | **Implementada**: en el paso «Cómo regalás» se elige solo o grupal; con grupal se guarda «de parte de quiénes» (migración 6, `contributions.group_names`, hasta 120 caracteres) además de los datos de quien transfiere; la pareja lo ve en «Aportes recibidos» y el agradecimiento por WhatsApp lo nombra; nunca se publica | U (`whatsapp.test.ts`), S (`server/whatsapp.test.ts`), E (`whatsapp.spec.ts`) | |

## 7. Micrositio y constructor (SITE)

| ID | Funcionalidad | Estado documental | Estado en código | Tests | Observaciones |
|---|---|---|---|---|---|
| SITE-01 | Constructor de secciones: portada (obligatoria), save the date, eventos, regalos, confirmación, dress code, texto libre, fotos, playlist de Spotify, mensaje final | DOCUMENTADO | **Implementada** (`panel.sitio.tsx`) | U (`section-order`: 17) · E2E | |
| SITE-02 | Agregar y quitar secciones. El orden es fijo, definido por Weda (2026-12-18): la pareja no reordena y la página pública ignora un orden guardado antes | DOCUMENTADO | **Implementada** | U (`section-order`) | |
| SITE-03 | Eventos con búsqueda de lugar en Google Maps | DOCUMENTADO | **Implementada**; la clave de producción se probó solo en local | E2E (`place-search`) | |
| SITE-04 | Galería, dress code, mensaje final, música | DOCUMENTADO (planes) | **Implementada**. La música es el reproductor de Spotify con el link que pega la pareja; sin link válido la sección no se muestra (2026-12-07). Ya no hay lista de temas cargada a mano | U (planes, playlist) | No hay conexión con la API de Spotify: los invitados escuchan, no agregan temas |
| SITE-05 | Fotos como archivos con nombre por hash | DOCUMENTADO | **Implementada y probada** (`media.ts`) | U (`media`) | El borrador sigue limitado a 6 MB por guardado |
| SITE-06 | Bloques como filas independientes, edición concurrente por sección, historial de versiones, restaurar | **DECIDIDO** (A8) | **No implementada**: el borrador es un JSON único con revisión optimista | U (`wedding-flow`: conflicto 409) | |
| SITE-07 | Tipografía y estilos de la página pública | DECIDIDO (`CLAUDE.md`) | **Implementada** | — | |

## 8. Invitados, acompañantes y RSVP (GST)

| ID | Funcionalidad | Estado documental | Estado en código | Tests | Observaciones |
|---|---|---|---|---|---|
| GST-01 | Alta, edición y baja de invitados; restricción alimentaria; grupo o mesa | DOCUMENTADO; operar solo con Celebración vigente (BR-62, 2026-11-03) | **Implementada**; el servidor la habilita solo con Celebración publicada y vigente (2026-11-04) | U (`weda-logic`, `wedding-flow`) | |
| GST-02 | Importar desde Excel/CSV y exportar a Excel | DOCUMENTADO; importar es operar (BR-62) | **Implementada** en el navegador, sin dependencias | U (`guests-io`: 6) | Una sola hoja; el servidor solo recibe el resultado como altas de invitados |
| GST-03 | Mesas y grupos | DOCUMENTADO; crear y asignar es operar (BR-62) | **Implementada** dentro del borrador (`draft.groups`, no relacional); el servidor compara el borrador y rechaza cambios sin Celebración (2026-11-04) | U (`weda-logic`) | |
| GST-04 | Formulario de confirmación de asistencia en el sitio público (1 a 10 personas por envío) | DOCUMENTADO | **Implementada y probada** | U (`wedding-flow`) | |
| GST-05 | Identificación por nombre y apellido normalizados; responder otra vez **actualiza** a la misma persona | DOCUMENTADO como riesgo | **Implementada y probada** | U | Contradice A6 (IC-09): cualquiera puede responder por otro nombre |
| GST-06 | **Invitación individual o grupal con enlace personal, token hasheado y revocable** | **DECIDIDO** (D5/A6) | **No implementada** | — | |
| GST-07 | **Cupo por invitación fijado por la pareja; acompañantes hasta el cupo** | **DECIDIDO** (Q7) | **No implementada** | — | Hoy: 1–10 personas libres por envío |
| GST-08 | Historial de respuestas | DOCUMENTADO | **Implementada** (`rsvp_events`, solo servidor) | U | |
| GST-09 | Correo del invitado en la confirmación | DOCUMENTADO | **Parcial**: el servidor lo acepta como **opcional**; `ux-flows` dice «obligatorio en el formulario» | U (opcional) | IC-12 |
| GST-10 | Envío de invitaciones por correo o WhatsApp | no definido | **No diseñada** | — | La pareja comparte el enlace por su cuenta |

## 9. Publicación y sitio público (PUB)

| ID | Funcionalidad | Estado documental | Estado en código | Tests | Observaciones |
|---|---|---|---|---|---|
| PUB-01 | Publicar, dar de baja, volver a publicar y «Publicar los cambios» con el mismo enlace | DOCUMENTADO | **Implementada y probada** | U (`wedding-flow`) | Acción manual de la pareja |
| PUB-02 | Dirección estable `/sitio/{slug}` con sufijo si hay repetidos | DOCUMENTADO | **Implementada y probada** | U | El slug no se puede cambiar |
| PUB-03 | Sitio público renderizado en el servidor (nombres y metadatos de la pareja) | DOCUMENTADO | **Implementada y probada** | U + E2E | Si la base no abre: cae a «no disponible» (503) |
| PUB-04 | ~~Lo publicado es una copia: editar no cambia lo público hasta publicar~~ | REEMPLAZADO (2026-12-18) por PUB-09 | Sigue siendo una copia (snapshot), pero se renueva sola al guardar | U | Decisión de la dueña |
| PUB-09 | **Lo publicado se actualiza solo**: con la página en línea, cada guardado que cambia lo que ve un invitado se publica en el momento, con las mismas reglas que publicar; si falta un dato obligatorio la página queda como estaba, sin aviso (lo dice el paso «Tu sitio»); el plan no cambia solo (DP-23) | DECIDIDO (dueña, 2026-12-18) | **Implementada y probada** | U (`pending-changes`: 6, `publish-pending`: 3) | `specs/PUB-09-actualizacion-automatica/` |
| PUB-05 | ~~Vencimiento aplicado por el servidor~~ | **REEMPLAZADA** (D-06, 2026-11-04) por BR-65 | **Retirado** (2026-11-04, PAY-07): sin `410 site_expired` ni `publication_expired` | U (`expiry` reescrita: sin vencimiento a 6, 12 y 15 meses) | |
| PUB-06 | **Permanencia indefinida**: lo publicado queda activo, público y editable sin vencimiento (BR-65) | **DECIDIDO** (D-06, 2026-11-04); *antes: vigencia única de 12 meses* | **Implementada** (2026-11-04, PAY-07) | U (`expiry`, `trial-lifecycle`) | |
| PUB-07 | ~~Cierre al vencer~~ | **SIN OBJETO** (D-06, 2026-11-04): no hay cierre por tiempo (BR-65) | — | — | |
| PUB-08 | Publicación sin contenido completo; mínimos de seguridad (P35) | DECIDIDO el principio; mínimos **PENDIENTES** | **Parcial**: el servidor exige nombres de la pareja y plan; lo demás son avisos que no bloquean | U (`publish-todo`, `weda-logic`) | |
| PUB-09 | ~~Dirección de un evento vencido no se reutiliza~~ | **SIN OBJETO** (D-06, 2026-11-04) | — | — | La URL es estable para siempre (PUB-02) |
| PUB-10 | Publicación versionada y restaurable | **DECIDIDO** (A8) | **No implementada** | — | |

## 10. Correo, privacidad y datos personales (PRIV)

| ID | Funcionalidad | Estado documental | Estado en código | Tests | Observaciones |
|---|---|---|---|---|---|
| PRIV-01 | Constancia de regalo, pedido de comprobante, recuperar clave, baja de novedades (Resend) | DOCUMENTADO | **Implementada**; sin `RESEND_API_KEY` solo se registra «omitido» | U (con salida de prueba) | **Nunca probada con el servicio real** |
| PRIV-02 | Novedades de Weda solo con casilla aparte, con texto versionado y baja por enlace firmado | DECIDIDO | **Implementada y probada** (`marketing_consents`) | U (`wedding-flow`) | |
| PRIV-03 | Comprobantes privados (solo la pareja dueña; tipo validado por contenido; 5 MB) | DOCUMENTADO | **Implementada y probada** | U | |
| PRIV-04 | Registro de correos enviados (nunca el contenido) | DOCUMENTADO | **Implementada** (`mail_log`) | U | Sin restricción de unicidad ni estado «entregado» |
| PRIV-05 | Política de retención y eliminación posterior al cierre | PENDIENTE (P30) | **No implementada** (no hay limpieza, a propósito) | — | |
| PRIV-06 | Procedimiento de derechos de acceso, rectificación y supresión | DECIDIDO (P32) | **No implementada** (solo una lista de tareas en `datos-personales.md`) | — | |
| PRIV-07 | Eliminación de borradores abandonados por inactividad (P19) | DECIDIDO (valores de producto) | **No implementada** | — | |
| PRIV-08 | Inscripción de las bases en la AAIP | DOCUMENTADO como tarea | **No hecha** | — | |

## 11. Administración interna de Weda (ADM)

| ID | Funcionalidad | Estado documental | Estado en código | Tests | Observaciones |
|---|---|---|---|---|---|
| ADM-01 | Administración interna: precios, planes, soporte, auditoría, roles de personal | **DECIDIDO** (Q5) | **Parcial (2026-11-21, [spec](../../specs/ADM-01-administracion-cuentas/spec.md))**: soporte y registro de acciones en `/admin` (ver cuentas, suspender y reactivar, despublicar y republicar, cambiar correo, enlace de clave, entrar como la pareja). Faltan precios y planes (BR-16) y roles de personal | U (`admin.test.ts`) | Solo la cuenta de `WEDA_ADMIN_EMAIL` |
| ADM-02 | Tablero de métricas | DOCUMENTADO | **No implementada** (`funnel_events` se consulta con SQL) | — | |

## 12. Roles, membresías y eventos múltiples (ACC)

| ID | Funcionalidad | Estado documental | Estado en código | Tests | Observaciones |
|---|---|---|---|---|---|
| ACC-01 | Un solo usuario por casamiento | Es el estado actual | **Implementada** (`weddings.owner_id UNIQUE`) | U (aislamiento) | |
| ACC-02 | Propietario único + administradores y colaboradores; transferencia segura | **DECIDIDO** (A2/D3) | **No implementada** | — | |
| ACC-03 | Varios eventos por usuario; evento nuevo independiente tras el cierre | **DECIDIDO** | **No implementada** (`owner_id UNIQUE`) | — | |
| ACC-04 | ~~Evento finalizado visible en la cuenta con solo información comercial (P34)~~ | **SIN OBJETO** mientras no haya cierre (D-06, 2026-11-04) | — | — | |
| ACC-05 | Aislamiento entre eventos (autorización en el servidor, sin ids de casamiento desde el cliente) | DECIDIDO (A7) | **Implementada y probada** para el modelo de un dueño | U (`auth-isolation`, `wedding-flow`, `payments-flow`) | Se debe reprobar al agregar membresías |

## 13. Analítica (ANL)

| ID | Funcionalidad | Estado documental | Estado en código | Tests | Observaciones |
|---|---|---|---|---|---|
| ANL-01 | Embudo mínimo: 6 eventos del servidor (registro, publicación, pago, confirmación, regalo, apertura) sin datos personales | DOCUMENTADO | **Implementada** (`funnel_events`) | U (`funnel`: 2) | Sin identidad de usuario ni sesión: no se pueden armar embudos por persona; `public_invitation_opened` cuenta cada recarga |
| ANL-02 | Tres capas (eventos 13 meses, fotografía mensual 25 meses, agregados con evaluación de riesgo), seudónimos, idempotencia | **DECIDIDO** (plazos y misma base SQLite) | **No implementada** | — | |
| ANL-03 | Métricas de negocio definidas (`05b`) | DOCUMENTADO (definiciones, sin aprobación formal de cada una) | **No implementada** | — | |

## 14. Operación e infraestructura (OPS)

| ID | Funcionalidad | Estado documental | Estado en código | Tests | Observaciones |
|---|---|---|---|---|---|
| OPS-01 | Hosting con disco persistente | PENDIENTE (decisión de infraestructura) | **No definido**; no hay despliegue | — | `deployment-checklist.md`: «no se hizo ningún despliegue» |
| OPS-02 | Respaldos y restauración | PENDIENTE | **No existen** | — | |
| OPS-03 | Migraciones automáticas al iniciar (`user_version`) | DOCUMENTADO | **Implementada y probada** (6 migraciones) | U (`hardening`) | |
| OPS-04 | Límites de uso | DOCUMENTADO | **Implementada en memoria** (no compartida entre procesos) | U | La IP sale de `X-Forwarded-For` (falseable si el servidor está expuesto) |
| OPS-05 | Registro de errores y métricas | PENDIENTE | **Parcial**: `console.error` | — | Sin logging estructurado |
| OPS-06 | Endpoint de salud | — | **Implementada** (`/api/health`) | — | |
| OPS-07 | Requisito de Node 22.5 (`node:sqlite`, experimental) | DOCUMENTADO | **Sin objeto** (2026-11-05, OPS-08: ya no se usa SQLite) | — | |
| OPS-08 | Todo en Supabase: base PostgreSQL (en reemplazo de SQLite), cuentas con Supabase Auth y archivos en Supabase Storage | **DECIDIDO** (D-07, 2026-11-04); [spec](../../specs/OPS-08-base-supabase/spec.md) aprobada (2026-11-04) | **Implementada en la rama `feat/ops-08-supabase` (PR #15)**, probada contra el proyecto de desarrollo `weda-dev` (2026-11-05); pendientes CA-8, E2E y CA-12 (producción) | — | Reescribe `db.ts`, `service.ts` y las cuentas; la autorización de los datos sigue en el servidor |

---

## 15. Clasificación y resumen

Cada una de las 102 funcionalidades de este inventario recibe **una** clasificación. Criterio: *probada* = existe código y una prueba que pasó el 2026-10-31 ejerce el comportamiento; *sin pruebas suficientes* = existe código pero solo hay pruebas E2E que no se ejecutaron hoy o ninguna; *no verificada* = depende de un servicio externo nunca probado; *diseñada, no implementada* = hay decisión o diseño documentado, sin código (incluye lo que el código contradice).

| Clasificación | Cantidad |
|---|---:|
| Implementada y probada | 44 |
| Implementada sin pruebas suficientes | 9 |
| Implementada parcialmente | 7 |
| Diseñada, no implementada | 39 |
| No diseñada | 1 |
| No verificada | 2 |
| **Total** | **102** |

### Por módulo

| Módulo | Prob. | Sin pruebas | Parcial | Diseñada | No diseñ. | No verif. |
|---|---:|---:|---:|---:|---:|---:|
| Landing y adquisición (LAN) | 2 | 5 | 0 | 0 | 0 | 0 |
| Registro y cuenta (AUTH) | 2 | 0 | 2 | 3 | 0 | 0 |
| Onboarding (ONB) | 4 | 0 | 0 | 0 | 0 | 0 |
| Contratación, planes y pago (PAY) | 5 | 0 | 0 | 6 | 0 | 0 |
| Panel (inicio y cuenta) (DASH) | 1 | 2 | 1 | 3 | 0 | 0 |
| Lista de regalos y aportes (GIFT) | 6 | 0 | 1 | 7 | 0 | 0 |
| Micrositio y constructor (SITE) | 4 | 1 | 0 | 1 | 0 | 1 |
| Invitados y RSVP (GST) | 6 | 0 | 1 | 2 | 1 | 0 |
| Publicación y vigencia (PUB) | 5 | 0 | 1 | 4 | 0 | 0 |
| Correo, privacidad y datos (PRIV) | 3 | 0 | 0 | 4 | 0 | 1 |
| Administración interna (ADM) | 0 | 0 | 0 | 2 | 0 | 0 |
| Roles, eventos múltiples y cuenta (ACC) | 2 | 0 | 0 | 3 | 0 | 0 |
| Analítica (ANL) | 1 | 0 | 0 | 2 | 0 | 0 |
| Operación e infraestructura (OPS) | 3 | 1 | 1 | 2 | 0 | 0 |

### Qué funcionalidad cae en cada clasificación

- **Implementada y probada** (44): LAN-03, LAN-05, AUTH-01, AUTH-02, ONB-01, ONB-02, ONB-03, ONB-04, PAY-01, PAY-02, PAY-03, PAY-04, PAY-05, DASH-01, GIFT-01, GIFT-02, GIFT-03, GIFT-04, GIFT-05, GIFT-06, SITE-01, SITE-02, SITE-04, SITE-05, GST-01, GST-02, GST-03, GST-04, GST-05, GST-08, PUB-01, PUB-02, PUB-03, PUB-04, PUB-05, PRIV-02, PRIV-03, PRIV-04, ACC-01, ACC-05, ANL-01, OPS-03, OPS-04, OPS-07
- **Implementada sin pruebas suficientes** (9): LAN-01, LAN-02, LAN-04, LAN-06, LAN-07, DASH-02, DASH-03, SITE-07, OPS-06
- **Implementada parcialmente** (7): AUTH-05, AUTH-06, DASH-06, GIFT-07, GST-09, PUB-08, OPS-05
- **Diseñada, no implementada** (39): AUTH-03, AUTH-04, AUTH-07, PAY-06, PAY-07, PAY-08, PAY-09, PAY-10, PAY-11, DASH-04, DASH-05, DASH-07, GIFT-08, GIFT-10, GIFT-11, GIFT-12, GIFT-13, GIFT-14, SITE-06, GST-06, GST-07, PUB-06, PUB-07, PUB-09, PUB-10, PRIV-05, PRIV-06, PRIV-07, PRIV-08, ADM-01, ADM-02, ACC-02, ACC-03, ACC-04, ANL-02, ANL-03, OPS-01, OPS-02
- **No diseñada** (1): GST-10
- **No verificada** (2): SITE-03, PRIV-01

**Lectura:** lo construido hoy es una plataforma de armado, publicación manual, confirmación de asistencia y regalos con comprobante, bien probada en el servidor. **Lo decidido en las últimas rondas de diseño** (pagar = activar + publicar, vigencia de 12 meses y cierre, libro, invitaciones con cupo, roles, retención, administración, analítica en capas) **está casi todo sin construir**.

> **Actualización 2026-11-03 (D-01, D-02).** Los conteos de arriba son del 2026-10-31 y no se recalcularon. Desde entonces: PAY-01 describe dos planes; ONB-02, PAY-02 y DASH-03 pasan a **parcial** (IC-25, IC-26); PAY-03 queda **construida sin regla aprobada** (DP-23). GIFT-08 y las demás entregas de los PR #6 a #9 están en [`auditoria-estado-2026-11-03.md`](../auditoria-estado-2026-11-03.md) §4.1.


> **Actualización 2026-11-04 (D-06, PAY-07).** ONB-05 es nueva; PAY-07 y PUB-06 están implementadas; PAY-08, PUB-05, PUB-07, PUB-09 y ACC-04 quedan sin objeto o reemplazadas. Los conteos de arriba siguen sin recalcularse.
