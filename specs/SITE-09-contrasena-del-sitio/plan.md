# SITE-09 · Contraseña del sitio — plan

## Esquema (aprobado 2026-12-07)
- En `src/server/pg.ts`, una migración idempotente:
  ```sql
  ALTER TABLE weddings ADD COLUMN IF NOT EXISTS site_password_hash TEXT;
  ALTER TABLE weddings ADD COLUMN IF NOT EXISTS site_password_version INTEGER NOT NULL DEFAULT 0;
  ```
  - `NULL` = sitio abierto.
  - La versión sube con cada cambio o borrado.
- RLS sin cambios: la tabla ya está cerrada para la clave anónima.
- El hash no está en `draft`. `getWedding` y `getPublicSite` no lo devuelven nunca.

## Servidor
- **`src/server/site-access.ts`** (nuevo):
  - `hashSitePassword(pw)`: `scrypt` de `node:crypto`, sal aleatoria de 16 bytes, formato `scrypt$N$r$p$sal$hash`.
  - `verifySitePassword(pw, stored)`: compara con `timingSafeEqual`.
  - `accessToken(cfg, weddingId, version)`: HMAC-SHA256 con `WEDA_SECRET` de `acceso|weddingId|version|vence`.
  - `checkAccess(...)`: valida la firma, el vencimiento (30 días) y que la versión sea la actual.
- **Cookie:** `weda_sitio_<slug>`, con `Path=/` (cubre `/sitio/<slug>` y `/api/public/<slug>`), `HttpOnly`, `SameSite=Lax`, `Secure` según `cookieSecure` y `Max-Age` de 30 días.
- **`service.ts`:**
  - `setSitePassword(userId, pw | null)`: exige la sesión de la dueña. La contraseña tiene entre 4 y 64 caracteres. Sube la versión.
  - `getPublicSite(slug, cookie)`: si hay hash y la cookie no es válida, devuelve `{ locked: true, names }`, sin `site`.
  - `unlockSite(slug, pw)`: devuelve el token.
  - Las escrituras públicas (`rsvp`, aportes, comprobantes) verifican el acceso antes de hacer cualquier cosa. Sin acceso responden 401 con `{ error: 'site_locked' }`.
- **`api.ts`:**
  - `POST /api/public/:slug/unlock`: usa `publicWriteLimiter` (el límite actual) y el control de `Origin`. La respuesta de error es siempre la misma, «Contraseña incorrecta», con 401.
  - `PUT /api/wedding/site-password`: requiere sesión y CSRF, como las otras rutas del panel.
  - `GET /api/wedding` suma `sitePassword: boolean` (solo si está activa).
- **SSR:** `loadPublicSite` (`src/lib/weda/public-site`) reenvía la cookie del pedido al servicio. Si el sitio está cerrado, la ruta `sitio.$slug` renderiza `SiteLock` y no `Invitation`; lo mismo `sitio.$slug.regalos`.

## Interfaz
- **`components/site/site-lock.tsx`:**
  - Los nombres en Cormorant, centrados, sobre crema.
  - Un campo `type="password"` con etiqueta visible «Contraseña» y un botón «Entrar».
  - El error se anuncia con `aria-live`.
  - Sin foto, fecha ni lugar.
- **Panel (`panel.sitio.tsx`):** una tarjeta «Privacidad» con:
  - el interruptor «Pedir contraseña»;
  - el campo de la contraseña nueva, con «Guardar» y «Quitar contraseña»;
  - un texto de ayuda: «Compartila con tus invitados junto con el enlace. Si la cambiás, todos tendrán que volver a escribirla».
  - La contraseña no se muestra nunca después de guardada.
- La vista previa del panel usa el estado local: no pasa por el candado.

## Pruebas (`src/test/server/site-password.test.ts`, contra weda-dev)
- **CA-1:** con el sitio cerrado, sin cookie, la API pública, `rsvp`, los aportes y el comprobante responden sin datos (una prueba por ruta).
- **CA-2:** con la contraseña correcta hay cookie y acceso; con una incorrecta, 401 genérico.
- **CA-3:** el hash no aparece en `GET /api/wedding`, en la respuesta pública ni en el borrador.
- **CA-4:** al cambiar la contraseña, la cookie vieja no sirve.
- **CA-5:** 31 intentos desde la misma IP → 429.
- **CA-6:** el flujo público existente sigue igual (`wedding-flow`).
- Unitarias de `hashSitePassword` y `checkAccess`: firma alterada, token vencido y versión vieja.
- **E2E:** entrar con contraseña en celular y compu.

## Revisión
El revisor de seguridad pasa antes del merge.

## Sin dependencias nuevas
