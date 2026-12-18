# PUB-09 · Lo publicado se actualiza solo

**Estado:** en construcción · **Tamaño:** mediana (cambia cuándo se publica; sin dinero ni esquema) · **Decisión:** la dueña, 2026-12-18 («que cuando hacés un cambio se actualice automáticamente, no que la persona tenga que estar actualizando todo el tiempo»).

## Qué cambia
- Reemplaza PUB-04 («editar no cambia lo público hasta publicar») y el aviso DASH-04 («cambios sin publicar»).
- Con la página **en línea**, cada guardado que cambia lo que ve un invitado vuelve a publicar en el momento, con las mismas reglas que publicar a mano (plan con derecho, BR-14, mínimos de publicación y cuenta de cobro).
- No hay más botón «Actualizar mi sitio» ni aviso «Tus invitados todavía ven la versión anterior».

## Reglas
1. Solo actualiza una página en línea. Una página dada de baja no se vuelve a publicar sola.
2. Si falta un dato obligatorio (regalos, cuenta, fecha, lugar), la página pública queda como estaba sin ningún aviso en el panel (pedido de la dueña: «no quiero ningún banner»); lo que falta ya lo dice el paso «Tu sitio» del Inicio. Al completarlo, se publica sola.
3. Cambiar de plan no se publica solo (DP-23 sigue pendiente; `plan_change_pending`).
4. El alias o la cuenta solo cambian con la clave (DP-01 sin cambios); al confirmarse con la clave, llegan solos a la página.
5. Guardar lo mismo, o cambiar solo invitados o mesas, no publica una versión nueva.
6. La actualización automática nunca hace fallar el guardado y no cuenta como evento `publication_completed`.

## Criterios de aceptación
- [ ] Guardar un cambio visible publica una versión nueva y el sitio público lo muestra (`pending-changes.test.ts`).
- [ ] Sin lugar, el guardado responde `publishBlocked: place_required` y el sitio no cambia; al completarlo se publica (ídem).
- [ ] Invitados y plan no publican solos; una página dada de baja tampoco (ídem).
- [ ] Cambiar el alias con clave llega al sitio (ídem).
- [ ] El panel y «Tu publicación» no ofrecen «Actualizar mi sitio» ni ningún aviso cuando está bloqueado (`publish-pending.test.tsx`).

## A tener en cuenta
- Los invitados ven los cambios casi al instante, también los que están a medio escribir (el panel guarda solo, unos segundos después de cada cambio).
