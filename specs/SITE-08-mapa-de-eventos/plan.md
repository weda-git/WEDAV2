# SITE-08 · Mapa de los eventos — plan

- `SiteEvent` suma `lat?`/`lng?` (opcionales: los datos guardados antes no los tienen). `store` los lee como números válidos o los descarta.
- `google-places.ts`: al elegir un lugar se pide también `location` (campo «Essentials», mismo precio que la dirección) y `PickedPlace` devuelve `lat`/`lng`. El editor los guarda; escribir la dirección a mano los borra.
- `site-model`: cada evento de la invitación lleva `lat`/`lng`; el ejemplo trae coordenadas propias.
- `components/site/events-map.tsx`: carga la Maps JavaScript API con el mismo cargador (una sola vez), dibuja un mapa con estilo gris claro, un marcador por evento con su ícono (SVG propio) y encuadra todos. Los eventos sin coordenadas se ubican con el Geocoder a partir de la dirección. Sin clave o con error: no se muestra.
- CSP: ya permite `maps.googleapis.com`, `maps.gstatic.com` y las fuentes de Google; se revisa en el recorrido.
- Sin dependencias nuevas.
