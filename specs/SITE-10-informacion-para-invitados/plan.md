# SITE-10 · Información para invitados — plan

## Datos (borrador, sin cambio de esquema)
- `src/lib/weda/types.ts`: `BlockId` suma `'cronograma' | 'guia' | 'faq'`. `AppState` suma:
  - `schedule: { time: string; label: string }[]` (máx. 8);
  - `guide: { stays: Stay[]; arrival: string; tips: Tip[] }`, con `Stay = { name; area; note; url; code }` y `Tip = { title; note; url }`;
  - `faq: { q: string; a: string }[]` (máx. 10);
  - `backgroundSong: string | null` (id de un tema del catálogo).
- `src/server/draft.ts` (`sanitizeDraft`): recorta largos y cantidades; los `url` solo con `https:`; `backgroundSong` solo si está en el catálogo.
- Los borradores viejos sin estos campos se leen con valores vacíos.

## Catálogo de canciones
- `src/lib/weda/songs.ts`: 3 a 5 temas instrumentales con licencia libre para uso comercial: id, título, autor, licencia y enlace a la licencia.
- Los archivos van en `public/audio/` (MP3 de 128 kbps, menos de 4 MB cada uno). Elegirlos y conseguirlos es un paso previo: la dueña escucha las opciones antes.

## Modelo del sitio
- `site-model.tsx` arma `schedule`, `guide`, `faq` y `song` desde el estado. Si una sección no tiene contenido, devuelve `null`.
- `song` solo cuando el plan es Celebración (igual que `premiumMusic`).
- Ejemplo (`demo-wedding.ts`): cronograma de 5 filas, 3 hoteles, cómo llegar, 3 recomendaciones, 4 preguntas y un tema.
- El orden del ejemplo suma `cronograma` después de `eventos`, y `guia` y `faq` antes de `mensaje`.

## Invitación (`components/site/invitation.tsx` + `invitacion-secciones.css`)
- **`ScheduleBlock`:** una lista con línea vertical fina y puntos; la hora en versalitas, el momento en Cormorant.
- **`GuideBlock`:** una franja crema con hasta tres botones de texto subrayados: «Ver alojamiento», «Cómo llegar» y «Recomendaciones».
  - Cada botón abre `GuideSheet`, hecho con `<dialog>` nativo: Escape, foco atrapado y devolución del foco.
  - En la compu es una ventana centrada; en el celular, una hoja desde abajo.
  - El contenido se monta solo al abrir.
- **`FaqBlock`:** `<details>`/`<summary>`, sin JavaScript.
- **`SongButton`:** un botón flotante abajo a la derecha, 44 px, con ícono de nota.
  - El `<audio preload="none">` se crea al primer toque.
  - Tiene `aria-pressed` y un nombre que cambia entre «Escuchar la canción» y «Pausar la canción».
  - No aparece en la vista previa del panel en miniatura.

## Panel (`routes/panel.sitio.tsx`)
- Cuatro editores nuevos con el mismo estilo de los existentes: filas que se agregan y se quitan.
- Preguntas sugeridas como botones que agregan la pregunta vacía de respuesta.
- La canción se elige de una lista con «Escuchar».
- `publish.ts` y `journey.ts` cuentan las secciones nuevas como opcionales (no bloquean publicar).

## Pruebas
- `weda-logic.test.ts`: cada sección aparece solo con contenido; la canción no se publica con el plan Regalos.
- `sanitizeDraft`: URLs no `https:`, límites y tema fuera del catálogo.
- E2E: abrir y cerrar la ventana de alojamiento con teclado.

## Sin dependencias nuevas
