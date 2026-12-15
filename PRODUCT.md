# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Parejas jóvenes (aprox. 22 a 35 años) que se casan y esperan buen diseño y una experiencia digital cuidada. Hacen el trabajo de armar la invitación, la lista de regalos y la gestión de invitados, casi siempre desde el celular. Sus invitados (familia y amigos) entran con un link para ver los datos, confirmar asistencia y regalar.

## Product Purpose
Weda es una plataforma para crear la invitación digital de un casamiento: micrositio personalizado, lista de regalos, confirmación y gestión de invitados e información práctica del evento. Éxito: la pareja arma su evento gratis, lo siente propio y lo publica; sus invitados lo entienden sin explicaciones.

## Positioning
La lista de regalos digital es el diferencial comercial principal y va unida al micrositio: regalos, sitio y confirmaciones viven en el mismo lugar y se comparten con un link. El tono es de producto moderno con criterio estético, no de plantilla SaaS, agencia de marketing ni organizador de bodas tradicional.

## Operating Context
Tiene servidor propio (API `/api/*`) con base PostgreSQL, cuentas y archivos en Supabase (OPS-08): cuentas con correo y clave, sincronización del borrador, publicación del sitio, confirmaciones y aportes con comprobante. Sin sesión, el borrador vive en el navegador (localStorage). Se publica en Vercel (www.weda.app); falta confirmarlo como hosting definitivo y tener respaldos de la base (DP-14). Todavía no cobra (DP-15): el adaptador de Mercado Pago Checkout Pro (PAY-06) está construido pero no activado. Estado completo en `docs/product-blueprint/`. El panel, el editor del micrositio y la página pública de cada pareja son superficies distintas de la landing comercial (ruta `/`).

## Capabilities and Constraints
- Planes (fuente única en `src/lib/weda/plans.ts`): Regalos (la lista de regalos) ARS 120.000 y Celebración (el sitio completo con la invitación, confirmaciones, invitados, mesas, música, galería y mensaje final, más la lista de regalos) ARS 140.000, de pago único. Dos planes desde el 2026-11-03: «Celebración Plus» (`completo`, ARS 150.000) se integró a Celebración y los datos guardados con ese id se leen como Celebración. Modelo comercial vigente (D-06, 2026-11-04, PAY-07): 14 días gratis desde que se crea la celebración, sin tarjeta; si no se contrata, pausa en solo lectura sin perder datos; al confirmarse el pago se publica en el mismo momento; lo publicado no vence ni se renueva. Precios y «pago único» decididos (D-01, D-09); queda abierto si incluyen impuestos (DP-17). No cambiar precios, nombres, duración ni prestaciones sin documentarlo.
- Los aportes de regalos se registran por alias, con comprobante, y la pareja los confirma a mano: Weda no verifica transferencias. El plan Regalos ya no promete «tarjeta» (DP-20, 2026-12-09). Mercado Pago se usa solo para que la pareja pague su plan (PAY-06, sin activar); los aportes de los invitados siguen por transferencia.
- Sin integraciones nuevas ni cambios al modelo de datos sin una decisión aprobada (ver `docs/data-architecture/`).
- No hay estadísticas ni métricas de uso reales.

## Brand Commitments
- Nombre y logo: Weda, con la marca de dos óvalos. Tipografía Geist en landing, onboarding y panel; el micrositio (`/ejemplo*`, `/sitio/*` y su maqueta en la landing) conserva Cormorant Garamond y Arial.
- Español rioplatense con voseo ("creá", "armá"). No nombrar el país de forma literal en la comunicación: el sello local se transmite con el tono, los pesos y las fotos.
- Portada de la landing con tres fotos que se alternan cada 9 s (beso, manos y la pareja en el campo), con velo para que el texto se lea; papel cálido (#f3f0e8).
- Decisiones ya tomadas por la persona dueña: precios "de pago único"; planes sin destacado (2026-12-05); testimonios con presencia de pantalla completa.

## Evidence on Hand
- Testimonios de la landing en `src/lib/testimonials.ts`, cargados por la dueña (2026-10-29), que responde por su autenticidad y el permiso de cada pareja (DP-19). No agregar testimonios inventados.
- Sitio de ejemplo navegable en `/ejemplo` (pareja ficticia Agustina y Tomás) y fotos de portada propias.
- No hay métricas, números de parejas ni prensa. No inventarlos.

## Product Principles
1. La lista de regalos es parte del núcleo de la propuesta, no una función más de una lista.
2. Mostrar el producto real (regalos, sitio, confirmación) antes que describirlo.
3. Un camino claro: probar gratis, armar el evento y recién después elegir plan.
4. No prometer lo que el producto todavía no hace.
5. Menos texto: lo que el diseño puede comunicar no se explica con párrafos.

## Accessibility & Inclusion
Respetar prefers-reduced-motion (la portada no rota con movimiento reducido) y cuidar el peso de las fotos en celular. Contraste legible, objetivos táctiles cómodos en celular y sin scroll horizontal.
