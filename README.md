# Weda

Weda es una plataforma para armar la experiencia digital de un casamiento: una página de invitación, una lista de regalos simbólicos, la gestión de invitados y mesas, y una vista previa de todo lo que van a recibir los invitados. El repositorio tiene el frontend y un servidor propio (API `/api/*`) con base PostgreSQL, cuentas y archivos en Supabase. Se publica en Vercel; todavía no cobra: ver [Limitaciones](#limitaciones-actuales).

## Qué incluye hoy

| Parte | Rutas | Descripción |
| --- | --- | --- |
| Landing | `/` | Presentación del producto. |
| Alta | `/crear/*` | Registro e ingreso con correo y clave (sesión en el servidor), nombres, fecha y lugar, foto y elección de plan. |
| Clave | `/clave`, `/clave/nueva` | Recuperación de la clave por correo. |
| Panel de la pareja | `/panel/*` | Inicio, lista de regalos, editor de la página, invitados y mesas, vista previa, pago, perfil. |
| Página de cada pareja | `/sitio/:slug`, `/sitio/:slug/regalos` | La invitación y la lista de regalos, armadas en el servidor desde lo publicado. |
| Comprobante | `/comprobante` | El invitado adjunta el comprobante de su aporte desde el enlace del correo. |
| Legales | `/terminos`, `/privacidad` | Términos y privacidad (borradores sin revisión legal). |
| Ejemplo | `/ejemplo`, `/ejemplo/regalos` | Página de invitación de muestra. |
| Buscador de invitados | `/encontrar` | Demo con parejas ficticias. |
| Arrepentimiento | `/arrepentimiento` | Pedido de arrepentimiento de la compra dentro de los 10 días (PAY-06). |
| Pago de prueba | `/pago-de-prueba` | Solo con `WEDA_PAYMENTS_PROVIDER=test`; nunca cobra. |
| Administración | `/admin` | Solo para la cuenta de `WEDA_ADMIN_EMAIL` (ADM-01); sin esa variable no existe. |

## Tecnologías

TanStack Start y TanStack Router (rutas por archivo), React 19, TypeScript, Vite con Nitro, Tailwind CSS 4 (landing), CSS propio para el panel y el micrositio, Radix UI (diálogos), lucide-react (íconos), Supabase (PostgreSQL, Auth y Storage, con `@supabase/supabase-js` y `postgres`), Vitest y Playwright.

## Requisitos

- Node.js 22 o superior y npm.
- Para la API: el proyecto de desarrollo de Supabase (`weda-dev`), con `SUPABASE_SECRET_KEY` y `SUPABASE_DB_URL` en `.env.local`. Sin ellas el sitio carga, pero la API responde 503 y las pruebas de servidor se saltean.

## Puesta en marcha

```sh
npm install
npm run dev
```

El servidor de desarrollo queda en http://localhost:8080 e incluye la API. Al arrancar aplica las migraciones pendientes en la base de Supabase.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo (puerto 8080). |
| `npm run build` | Build de producción (`.output/`). |
| `npm run preview` | Sirve la build de producción. |
| `npm run typecheck` | Validación de tipos con TypeScript. |
| `npm run lint` | ESLint. |
| `npm test` | Tests de Vitest: unitarios y de integración del servidor (contra el Supabase de desarrollo; sin sus variables se saltean). |
| `npm run test:e2e` | Recorridos con Playwright en celular y compu (necesita un Chromium; si no lo encuentra, exportá `CHROMIUM_PATH`). Levanta el servidor de desarrollo. |
| `npm run test:explore` | Pruebas exploratorias largas con semilla (`WEDA_SEED`, `WEDA_EXPLORE_N`). |

Antes de compartir un cambio: `npm run typecheck && npm run lint && npm test && npm run build`.

## Variables de entorno

Copiá `.env.example` a `.env.local`. Para desarrollo solo hacen falta las de Supabase; el detalle de cada una está en [.env.example](.env.example).

- `VITE_SITE_URL`: URL pública del sitio (sin barra final), **se lee al compilar**. Con ella la landing emite `canonical`, `og:url` y `og:image` absolutos, y el servidor publica `/sitemap.xml` y la línea `Sitemap:` de `/robots.txt`. Sin ella no se inventa ningún dominio: rutas relativas y sin sitemap (404).
- `VITE_GOOGLE_MAPS_KEY`: clave de navegador para el buscador de lugares. Vacía = campos de dirección comunes.
- `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_DB_URL` (solo servidor): base, cuentas y archivos (OPS-08).
- `WEDA_COOKIE_SECURE`, `WEDA_REQUIRE_PAID_ORDER`, `WEDA_ALLOWED_ORIGINS`, `WEDA_SECRET`, `WEDA_PUBLIC_URL`, `WEDA_ADMIN_EMAIL` (solo servidor): cookies, reglas de publicación, firma de enlaces y administración.
- `WEDA_PAYMENTS_PROVIDER`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` (solo servidor): pagos. Ver [docs/pagos.md](docs/pagos.md).
- `RESEND_API_KEY`, `WEDA_MAIL_FROM`, `WEDA_MAIL_REPLY_TO` (solo servidor): correo. Ver [docs/datos-personales.md](docs/datos-personales.md).
- `VITE_ANALYTICS`: `on` manda los eventos del embudo al propio servidor, sin datos personales. Vacía = apagada.
- `CHROMIUM_PATH`: ruta a un Chromium para las pruebas E2E.

## Estructura

```
src/
  routes/          Rutas y páginas (un archivo por ruta; ver src/routes/README.md)
  components/      Componentes: panel/ (administración), site/ (página pública), ui/ (button, dialog) y los de la landing
  lib/weda/        Estado y lógica del producto (store local, sincronización con el servidor, planes, regalos, invitados, publicación)
  lib/             Utilidades y datos de ejemplo
  server/          API, servicio con la autorización, base PostgreSQL y migraciones (Supabase), correo, pagos, archivos, administración
  server.ts        Entrada del servidor: monta /api/*, robots y sitemap
  *.css            Estilos: styles.css (landing), panel.css (panel), ejemplo.css / invitacion.css / demo.css (página pública), typography.css (tipografía)
  test/            Tests unitarios; test/server/ son los de integración del servidor
e2e/               Pruebas E2E (Playwright)
public/            Imágenes, fuentes (Geist, local) y video
docs/              Criterio de producto, sistema de diseño, recorridos y auditorías (ver CLAUDE.md)
```

Hay tres contextos visuales que no se mezclan: la landing, el panel (blanco, grises neutros) y la página pública. Detalle en [docs/design-system.md](docs/design-system.md).

## Limitaciones actuales

Estado completo y decisiones pendientes en [docs/product-blueprint/](docs/product-blueprint/00-product-blueprint.md).

- **Hosting:** el sitio se publica en Vercel. Cada cambio en `main` va a producción (www.weda.app y weda-v2.vercel.app) y cada rama o PR tiene su preview. Sigue abierto (DP-14) confirmarlo como hosting definitivo y tener respaldos diarios de la base con restauración probada: el plan gratis de Supabase no tiene respaldos.
- **Sin cobro activo** (DP-15): hay un adaptador de Mercado Pago Checkout Pro (PAY-06, 2026-12-09) que todavía no está activado, y uno de prueba (`WEDA_PAYMENTS_PROVIDER=test`, nunca cobra). Sin proveedor configurado, publicar no exige pago. Detalle en [docs/pagos.md](docs/pagos.md).
- Ciclo de vida (PAY-07, D-06): trial de 14 días desde que se crea la celebración, pausa en solo lectura si no se contrata, pagar publica en el mismo momento y lo publicado no vence.
- Sin sesión, el borrador vive solo en el navegador (`localStorage`, clave `weda-app`); con sesión se sincroniza con el servidor.
- El correo sale por Resend solo si hay `RESEND_API_KEY`; sin clave cada intento queda registrado y no se envía. «Ingresar con Google» todavía no está habilitado.
- Los términos y la privacidad son borradores sin revisión legal.

## Documentación

- [CLAUDE.md](CLAUDE.md) y [.claude/](.claude/): reglas permanentes, reglas por área y permisos para agentes de IA.
- [docs/product-blueprint/](docs/product-blueprint/00-product-blueprint.md): estado real, reglas de negocio, decisiones abiertas y roadmap. [docs/data-architecture/](docs/data-architecture/06-consolidation-report.md): modelo de datos decidido.
- [docs/product-principles.md](docs/product-principles.md), [docs/design-system.md](docs/design-system.md), [docs/ux-flows.md](docs/ux-flows.md), [docs/panel-frontend.md](docs/panel-frontend.md).
- [docs/decisiones-tecnicas.md](docs/decisiones-tecnicas.md): decisiones de mantenimiento y pendientes conocidos.
- [docs/pagos.md](docs/pagos.md): integración de pagos. [docs/datos-personales.md](docs/datos-personales.md): datos personales y correo.
- [specs/](specs/README.md): especificación y plan de cada funcionalidad mediana o crítica.
- Las auditorías e informes con fecha se borraron el 2026-12-15 por desactualizados; siguen en el historial de git.
