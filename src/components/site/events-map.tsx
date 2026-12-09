// Mapa de los eventos en la invitación (SITE-08): un mapa interactivo de Google, gris claro, con un pin por lugar y el ícono del momento.
// Usa la misma clave y el mismo cargador que el buscador de lugares del panel. Los eventos guardados antes no tienen coordenadas:
// se ubican por la dirección (Geocoder). Sin clave, sin lugares o si Google no responde, no se muestra nada (ni un hueco).
import { useEffect, useRef, useState } from 'react';
import { eventIcon } from '@/components/event-icons';
import { loadGoogleMaps, placesEnabled } from '@/lib/weda/google-places';
import { DEFAULT_EVENT_ICON } from '@/lib/weda/logic';

type MapEvent = { key: string; icon?: string | undefined; label: string; name: string; address: string; maps: string; lat?: number | undefined; lng?: number | undefined };
type LatLng = { lat: number; lng: number };
/** Un pin: los momentos que comparten lugar (recepción y fiesta en el mismo salón) van en uno solo. */
type Pin = LatLng & { keys: string[]; title: string; maps: string };

/* Tipos mínimos de lo que se usa de google.maps (la librería no trae tipos y no se agrega @types solo por esto). */
type GLatLng = { lat: () => number; lng: () => number };
type GMap = { fitBounds: (b: object, pad?: number | { top: number; right: number; bottom: number; left: number }) => void; setCenter: (c: LatLng) => void; setZoom: (z: number) => void; getZoom: () => number | undefined; addListener: (e: string, f: () => void) => { remove: () => void } };
type MapsLib = { Map: new (el: HTMLElement, o: Record<string, unknown>) => GMap };
type MarkerLib = { Marker: new (o: Record<string, unknown>) => { addListener: (e: string, f: () => void) => void; setMap: (m: GMap | null) => void } };
type CoreLib = { LatLngBounds: new () => { extend: (p: LatLng) => void } };
type GeocodingLib = { Geocoder: new () => { geocode: (r: { address: string; region?: string }) => Promise<{ results: { geometry: { location: GLatLng; location_type?: string } }[] }> } };

/* Mapa gris claro, sin puntos de interés ni transporte: que se lean los pines. */
const STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#f3f2ef' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#7c7971' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#f7f6f3' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: '#dcdad4' }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#eeede9' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#9a978f' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#e6e4df' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#dde2e3' }] },
];

/** Pin propio de Weda (pedido de la dueña, 2026-12-07): un círculo blanco con el ícono del momento en tinta encima,
    una sombra suave para que se despegue del mapa y una puntita corta abajo que marca el lugar exacto. No es la gota de Google. */
const PIN = { w: 56, h: 64, anchorX: 28, anchorY: 61 };
/* Reborde azul pizarra, como la gota de la referencia de la dueña: que el pin blanco se vea sobre el mapa gris (pedido de la dueña, 2026-12-07). */
const RING = '#283646';
function pinIcon(iconSvg: string) {
  const inner = iconSvg
    .replace(/currentColor/g, '#3b3c3a')
    .replace(/\swidth="[^"]*"/, '').replace(/\sheight="[^"]*"/, '')
    .replace('<svg', '<svg x="15" y="13" width="26" height="26"');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PIN.w}" height="${PIN.h}" viewBox="0 0 ${PIN.w} ${PIN.h}">`
    + `<defs><filter id="s" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="2" stdDeviation="2.4" flood-color="#3b3c3a" flood-opacity=".28"/></filter></defs>`
    + `<g filter="url(#s)"><path d="M22.5 47 28 57.5l5.5-10.5Z" fill="${RING}"/><circle cx="28" cy="26" r="22" fill="#fff"/></g>`
    + `<circle cx="28" cy="26" r="20.6" fill="none" stroke="${RING}" stroke-width="2.8"/>${inner}</svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

const same = (a: LatLng, b: LatLng) => Math.abs(a.lat - b.lat) < 1e-4 && Math.abs(a.lng - b.lng) < 1e-4;

export function EventsMap({ events }: { events: MapEvent[] }) {
  const [pins, setPins] = useState<Pin[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const icons = useRef<HTMLDivElement>(null);
  // Clave estable de lo que importa para ubicar los lugares (evita volver a pedirle a Google en cada render).
  const sig = events.map(e => `${e.key}|${e.address}|${e.lat ?? ''}|${e.lng ?? ''}`).join('~');

  // 1) Ubicar cada lugar: con sus coordenadas o, si no las tiene, por la dirección.
  useEffect(() => {
    if (!placesEnabled() || events.length === 0) return;
    let off = false;
    (async () => {
      try {
        const imp = await loadGoogleMaps();
        let geocoder: InstanceType<GeocodingLib['Geocoder']> | null = null;
        const found: (Pin | null)[] = await Promise.all(events.map(async e => {
          let at: LatLng | null = e.lat !== undefined && e.lng !== undefined ? { lat: e.lat, lng: e.lng } : null;
          if (!at && e.address.trim()) {
            try {
              geocoder ??= new ((await imp('geocoding')) as GeocodingLib).Geocoder();
              const { results } = await geocoder.geocode({ address: e.address, region: 'ar' });
              // Si Google solo encuentra la ciudad o el barrio (APPROXIMATE), no se pone pin: uno en el centro del pueblo confunde más de lo que ayuda.
              const geo = results[0]?.geometry;
              if (geo && geo.location_type !== 'APPROXIMATE') at = { lat: geo.location.lat(), lng: geo.location.lng() };
            } catch { /* sin ubicación: este momento no lleva pin */ }
          }
          return at ? { ...at, keys: [e.key], title: e.label, maps: e.maps } : null;
        }));
        const merged: Pin[] = [];
        for (const p of found) {
          if (!p) continue;
          const twin = merged.find(m => same(m, p));
          if (twin) { twin.keys.push(...p.keys); twin.title = `${twin.title} y ${p.title}`; } else merged.push(p);
        }
        if (!off) setPins(merged);
      } catch { if (!off) setPins([]); }
    })();
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `sig` resume `events`
  }, [sig]);

  // 2) Dibujar el mapa cuando ya hay lugares (el contenedor recién existe a partir de ahí).
  useEffect(() => {
    const el = box.current;
    if (!el || pins.length === 0) return;
    let off = false;
    const drawn: { setMap: (m: GMap | null) => void }[] = [];
    (async () => {
      try {
        const imp = await loadGoogleMaps();
        const [{ Map }, { Marker }, { LatLngBounds }] = await Promise.all([imp('maps'), imp('marker'), imp('core')]) as [MapsLib, MarkerLib, CoreLib];
        if (off) return;
        const map = new Map(el, {
          styles: STYLE, disableDefaultUI: true, zoomControl: true, fullscreenControl: true, clickableIcons: false,
          gestureHandling: 'cooperative', backgroundColor: '#f3f2ef', center: pins[0], zoom: 14,
        });
        const svgs = icons.current?.querySelectorAll('svg') ?? [];
        const bounds = new LatLngBounds();
        pins.forEach(p => {
          const i = events.findIndex(e => e.key === p.keys[0]);
          const svg = svgs[i]?.outerHTML;
          const marker = new Marker({
            map, position: { lat: p.lat, lng: p.lng }, title: `${p.title} · Cómo llegar`,
            ...(svg ? { icon: { url: pinIcon(svg), scaledSize: { width: PIN.w, height: PIN.h }, anchor: { x: PIN.anchorX, y: PIN.anchorY } } } : {}),
          });
          marker.addListener('click', () => window.open(p.maps, '_blank', 'noopener,noreferrer'));
          drawn.push(marker);
          bounds.extend(p);
        });
        if (pins.length === 1) { map.setCenter(pins[0]!); map.setZoom(15); }
        else {
          map.fitBounds(bounds, { top: 96, right: 76, bottom: 56, left: 64 }); // arriba más aire: el pin crece hacia arriba; a la derecha están los botones del mapa
          // Lugares muy cerca: que no quede demasiado cerca del suelo.
          const once = map.addListener('idle', () => { once.remove(); if ((map.getZoom() ?? 0) > 16) map.setZoom(16); });
        }
      } catch { /* si Google falla después de ubicar, el contenedor queda gris; no se rompe la página */ }
    })();
    return () => { off = true; drawn.forEach(m => m.setMap(null)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- se redibuja cuando cambian los pines
  }, [pins]);

  if (pins.length === 0) return null;
  return (
    <section className="iv-section iv-map" aria-label="Mapa con los lugares del casamiento">
      <div ref={box} className="iv-map-canvas" />
      {/* Los íconos de cada momento, ocultos: de acá se copian para dibujar los pines. */}
      <div ref={icons} hidden aria-hidden="true">
        {events.map(e => { const Icon = eventIcon(e.icon, DEFAULT_EVENT_ICON[e.key] ?? 'rings'); return <Icon key={e.key} size={26} strokeWidth={1.5} />; })}
      </div>
    </section>
  );
}
