# 01 · Reconocimiento del producto (fase 1 y 2)

Fecha: 2026-12-18. Rama auditada: `inicio-cajas` (commit `c2a5fd7`), compilación de producción (`npm run build`) servida en local.
Fuente de verdad: el código y la app funcionando. Los documentos del repositorio se usaron solo para orientarse; las contradicciones están al final.

## Stack y entorno real

| Pieza | Qué hay (comprobado) |
|---|---|
| Frontend | TanStack Start 1.168 + React 19, Vite 8, Tailwind 4 y CSS propio (`src/panel-*.css`), Radix Dialog, lucide-react. SSR con hidratación. |
| Servidor | Entrada propia (`src/server.ts`) con la API `/api/*` en `src/server/api.ts` y la lógica en `src/server/service.ts`. Compilación Nitro (`.output/server/index.mjs`). |
| Base de datos | PostgreSQL de **Supabase** (`postgres` 3.4, pooler). Migraciones propias de solo agregado (`PG_MIGRATIONS` en `src/server/pg.ts`), que corren al abrir la API. 18 tablas (bodas, invitados, RSVP, publicaciones, órdenes, eventos de pago, aportes, comprobantes, cuentas de cobro, consentimientos, correo, embudo, administración). |
| Cuentas | **Supabase Auth**: `admin.createUser` con el correo ya confirmado (no se manda correo) y `signInWithPassword`. La sesión es una cookie `HttpOnly` con el par de tokens; cada pedido la valida contra `auth.sessions`. Ingreso con Google en la interfaz. |
| Archivos | Supabase Storage: bucket público `media` (fotos) y privado `receipts` (comprobantes). |
| Pagos | Tres modos (`WEDA_PAYMENTS_PROVIDER`): `none` (no se cobra), `test` (proveedor de prueba en `/pago-de-prueba`, nunca cobra) y `mercadopago` (Checkout Pro real con webhook firmado). Con un proveedor configurado, publicar exige un pago confirmado por el servidor. |
| Correo | Resend, solo si hay `RESEND_API_KEY`; si no, queda en `mail_log` como «skipped». |
| Límites propios | Por IP (`x-forwarded-for`): ingresos 8/15 min, recuperación de clave, búsqueda 30/10 min, escrituras públicas (RSVP, aportes, comprobantes) 30/10 min, eventos del embudo 120/10 min. Además Supabase Auth limita los ingresos por IP del servidor. |
| Analítica | Eventos de embudo propios en `funnel_events` (`track()` en el cliente). |

## Entorno de la auditoría (aislado)

- Esquema propio de Postgres `audit_97ecfb76` en el mismo proyecto de Supabase, con el **Session pooler** (puerto 5432) y `search_path` fijo. Se verificó con 60 consultas concurrentes que ninguna cayó en el esquema público. El esquema público (datos reales) no se tocó.
- Cuentas de prueba con correos `@weda-audit.test` (dominio reservado, nunca recibe correo; además el correo saliente está apagado). Se borran al final con `entorno.mjs borrar`, junto con los comprobantes y las fotos que hayan subido.
- Pagos: proveedor de **prueba**. Nunca se usó dinero real ni Mercado Pago.
- Servidor: la compilación de producción (no el servidor de desarrollo) en `127.0.0.1:8095`, sin clave de Google Maps.
- Cada persona simulada manda su propia IP en `x-forwarded-for` (como en la vida real cada pareja tiene la suya), así los límites propios de Weda se aplican por persona y no a toda la simulación junta.

## Inventario de pantallas (rutas reales)

| Ruta | Tipo | Objetivo | Acción principal | Estados observados |
|---|---|---|---|---|
| `/` | Landing | Entender y empezar | «Crear mi evento» | Menú, demos de regalos/sitio/RSVP, planes con precio, testimonios, pie |
| `/?cuenta=crear` · `/?cuenta=ingresar` | Modal sobre la landing | Registrarse / ingresar | «Registrarme» / «Ingresar» | Errores en línea (correo, clave), «Un momento…», Google, «¿Olvidaste tu clave?» |
| `/crear/cuenta` | Registro en página | Igual que el modal | «Registrarme» | `?modo=ingresar` |
| `/crear` | Alta, paso 1 de 3 | Nombres y WhatsApp (obligatorio) | «Continuar» | Error «Escribí tu WhatsApp.» |
| `/crear/fecha` | Alta, paso 2 de 3 | Fecha (o «Todavía no la sabemos») y lugar (opcional) | «Continuar» | Fecha mínima: hoy |
| `/crear/foto` | Alta, paso 3 de 3 | Foto de portada | «Continuar» / «Omitir por ahora» | Carga, error de tamaño |
| `/crear/plan` | Redirección | — | — | Lleva a `/panel` |
| `/panel` | Inicio | Guía «Tu casamiento en tres pasos» | «Armar mi lista» (según el paso) | `?editar=datos` abre «Datos del casamiento» |
| `/panel/regalos` | Lista de regalos | Armar la lista | «Explorar catálogo» / «Crear regalo» | Solapas Mi lista · Catálogo · Aportes · Moneda y cobro; diálogo de moneda la primera vez; aviso «Cargá tu cuenta» |
| `/panel/sitio` | Constructor del sitio | Completar secciones | «Completar» (siguiente sección) | Hoja de edición por sección; interruptor de contraseña |
| `/panel/invitados` | Invitados y mesas | Cargar y organizar | «Agregar invitado» | **Deshabilitado sin el plan Celebración** («Ver qué incluye»); `?vista=mesas` |
| `/panel/mesas` | Redirección | — | — | Lleva a `/panel/invitados?vista=mesas` |
| `/panel/perfil` | Perfil | Datos del casamiento y cuenta | «Guardar» | Cambiar clave, correo, cerrar sesión |
| `/panel/vista-previa` | Vista previa | Ver el sitio como invitado | — | — |
| Diálogo «Publicar» | Planes → revisión → pago | Publicar | «Elegir Regalos/Celebración» → «Pagar $…» | Pendientes que bloquean el pago: al menos un regalo, la cuenta de cobro, la **fecha** y el lugar |
| `/pago-de-prueba?orden=` | Checkout de prueba | Simular el proveedor | «Aprobar / Rechazar (prueba)» | Solo con `provider=test` |
| `/panel/pago?orden=` | Vuelta del pago | Resultado | — | Consultando · Esperando confirmación · Publicando · ¡Felicitaciones! · No se aprobó / no se completó (con «Volver a intentar») |
| `/sitio/:slug` | Sitio público | Invitación | «Confirmar asistencia» / «RSVP» | Contraseña opcional |
| `/sitio/:slug/regalos` | Lista pública | Regalar | «Regalar» | Pasos: modo, datos, dedicatoria, transferencia + comprobante |
| `/encontrar` | Buscador | Encontrar una lista | «Buscar» | Sin resultados |
| `/ejemplo`, `/ejemplo/regalos` | Demo | Ver un ejemplo | — | — |
| `/clave`, `/clave/nueva` | Recuperar clave | Pedir enlace / elegir clave | «Enviar» | Correo apagado en la auditoría |
| `/comprobante` | Comprobante del regalo | — | — | — |
| `/terminos`, `/privacidad`, `/arrepentimiento` | Legales | — | — | — |
| `/admin`, `/admin/:userId` | Administración | Solo `WEDA_ADMIN_EMAIL` | — | 404 sin esa variable (fuera del alcance) |

## Mapa de navegación (real)

```
Landing ─┬─ Crear mi evento ─► modal Registro ─► /crear (nombres) ─► /crear/fecha ─► /crear/foto ─► /panel (Inicio)
         ├─ Iniciar sesión ─► modal Ingreso ─► /panel
         ├─ Ver ejemplo ─► /ejemplo ─► /ejemplo/regalos
         └─ ¿Invitado? ─► /encontrar ─► /sitio/:slug
Panel: barra lateral (compu) o inferior (celu): Inicio · Regalos · Tu sitio · Invitados; arriba: Vista previa · Publicar; avatar ─► Perfil
Publicar ─► planes ─► revisión ─┬─ pendientes ─► (Regalos | Moneda y cobro | Datos del casamiento | Tu sitio › Eventos) ─► volver a «Publicar»
                                 └─ Pagar ─► checkout ─► /panel/pago ─► ¡Felicitaciones! ─► Inicio
Sitio público ─► RSVP (diálogo) · Regalos ─► Regalar (diálogo de 4 pasos)
```

Observaciones del mapa (comprobadas en los recorridos; ver fricciones):
- **Los pendientes de publicar sacan a la persona del diálogo** y, al volver a «Publicar», el diálogo vuelve a empezar desde la elección del plan (no recuerda el plan ni la revisión).
- **Invitados** se ve en el menú desde el primer día, pero la acción principal está deshabilitada hasta pagar Celebración.
- `/panel/mesas` y `/crear/plan` son direcciones viejas que redirigen.

## Contradicciones entre documentación y código

| Documento | Dice | El código hace |
|---|---|---|
| `README.md`, `CLAUDE.md` | API con **SQLite**, `node:sqlite`, `WEDA_DB_PATH` | PostgreSQL de Supabase; no hay SQLite en el servidor. |
| `README.md` («Limitaciones») | Solo existe un adaptador de pagos de prueba; sin hosting | Existe el adaptador de **Mercado Pago** (Checkout Pro con webhook) y el despliegue es en Vercel (según la memoria del proyecto). |
| `src/routes/crear.tsx` (meta) | «Es una demo con datos locales» | El alta crea una cuenta real y guarda en el servidor. |
| `e2e/mobile-journeys.spec.ts` | Reordenar secciones, «Armar mi lista», etc. | El orden de secciones es fijo (2026-12-18); varias pruebas de punta a punta describen pantallas anteriores al rediseño. |
| `vite.config.ts` / `playwright.config.ts` | Las pruebas corren contra «el proyecto de desarrollo» | El proyecto configurado en `.env.local` es el mismo que usa el despliegue (según la memoria del proyecto): por eso la auditoría usó un esquema aislado. |
