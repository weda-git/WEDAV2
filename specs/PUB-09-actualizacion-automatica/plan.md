# PUB-09 · Plan

- **Servidor** (`src/server/service.ts`): `saveWedding` y `changePayout` llaman a `autoUpdatePublished` después de su transacción. Si `pendingChanges` es true y la publicación está `live`, llama a `publishWedding(wid, { requirePayout: true, auto: true })`. Responde `publishedVersion` si publicó o `publishBlocked` con el código de error si no pudo. `auto` evita registrar `publication_completed`.
- **Borradores viejos** (`src/server/draft.ts`, `storedDraft`): el borrador guardado se completa con `sanitizeDraft` al leerlo, para que un borrador anterior a un campo nuevo (por ejemplo el cronograma) no rompa la comparación ni la publicación.
- **Panel** (`src/lib/weda/remote.ts`, `src/routes/panel.tsx`, `src/components/panel/publish-dialog.tsx`): `remote.publishBlocked` guarda el código. `PendingBanner` ya no tiene botón: si al entrar hay diferencias de antes de este cambio, publica una vez sin preguntar; si está bloqueado, muestra una línea con qué falta. «Tu publicación» pierde el botón «Actualizar mi sitio».
- Sin cambios de esquema ni dependencias.
