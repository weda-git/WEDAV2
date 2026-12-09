// Invitación editorial. Orden pensado para el invitado: quién y cuándo (portada) → dónde y a qué hora (el día) → confirmar →
// qué ponerse → fotos → música → cierre. Cada sección tiene una composición propia y aparece solo si está habilitada.
// Es la MISMA página para /ejemplo y para el sitio de cada pareja: todo viene de useSite().
import { Fragment, useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowUpRight, CalendarPlus } from 'lucide-react';
import { eventIcon } from '@/components/event-icons';
import { useRsvp } from '@/components/rsvp-dialog';
import { EventsMap } from './events-map';
import { FaqBlock, GuideBlock, ScheduleBlock } from './guest-info';
import { SiteCover } from './site-cover';
import { buildIcs, downloadIcs, parseTime } from '@/lib/ics';
import { getCountdown, type Countdown } from '@/lib/countdown';
import { DEFAULT_EVENT_ICON, DEFAULT_ORDER } from '@/lib/weda/logic';
import type { BlockId } from '@/lib/weda/types';
import { monthName, slugify } from '@/lib/weda/logic';
import { hasGiftsPage, useSite } from '@/lib/weda/site-model';

/* Cuenta regresiva: solo en el cliente (evita desajustes de hidratación) y nunca muestra valores negativos. */
function CountdownRow({ start }: { start: string }) {
  const [c, setC] = useState<Countdown | null>(null);
  useEffect(() => {
    const tick = () => setC(getCountdown(start, Date.now()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [start]);
  if (!c || c.past) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  const items: [string, string][] = [[String(c.days), 'días'], [pad(c.hours), 'hs'], [pad(c.minutes), 'min'], [pad(c.seconds), 'seg']];
  return (
    <div className="iv-count" role="timer" aria-label={`Faltan ${c.days} días y ${c.hours} horas`}>
      {items.map(([n, l]) => (
        <p key={l} aria-hidden="true"><span className="iv-count-n">{n}</span><span className="iv-count-l">{l}</span></p>
      ))}
    </div>
  );
}

/* «Save the date»: «¡Nos casamos!», la fecha, la cuenta regresiva (opcional) y «Guardar la fecha». Es una sección reordenable más (por defecto va justo después de la portada). */
function Welcome() {
  const site = useSite();
  const canSave = !!site.eventDate && site.events.some(e => parseTime(e.time));
  // Sin fecha, la portada ya dice «Fecha a confirmar»: no se repite.
  if (!site.eventDate) return null;
  const save = () => {
    if (!site.eventDate) return;
    const file = site.kind === 'demo' ? 'casamiento-agustina-y-tomas.ics' : `casamiento-${slugify(site.names.split('&')[0] ?? '', site.names.split('&')[1] ?? '')}.ics`;
    downloadIcs(buildIcs({ events: site.events, date: site.eventDate, offset: site.eventOffset, title: site.calendarTitle }), file);
  };
  return (
    <section className="iv-welcome" id="save-the-date" aria-labelledby="iv-welcome-title">
      <div className="iv-wrap">
        <h2 id="iv-welcome-title" className="iv-welcome-hello">{site.coverText || '¡Nos casamos!'}</h2>
        <p className="iv-welcome-title">Save the date</p>
        <p className="iv-welcome-date">{site.dateLabel ?? 'Fecha a confirmar'}</p>
        {site.saveDateText && <p className="iv-welcome-msg">{site.saveDateText}</p>}
        {site.blocks.countdown && site.weddingStart && <CountdownRow start={site.weddingStart} />}
        {canSave && (
          <button type="button" className="iv-link iv-welcome-btn" onClick={save}>
            <CalendarPlus size={16} aria-hidden="true" /><span>Guardar la fecha</span>
          </button>
        )}
      </div>
    </section>
  );
}

/* Ícono de cada momento: el que eligió la pareja o, si no eligió, el de fábrica del momento. */
const iconOf = (ev: { key: string; icon?: string | undefined }) => eventIcon(ev.icon, DEFAULT_EVENT_ICON[ev.key] ?? 'rings');

/* El día: lista editorial de momentos. La composición se adapta a 1..N eventos sin tarjetas ni huecos. */
function TheDay() {
  const site = useSite();
  const { events } = site;
  // Hasta tres momentos (ceremonia, recepción y fiesta), uno debajo del otro en una tarjeta blanca centrada sobre un fondo clarito (pedido de la dueña, 2026-12-07).
  // El mapa va aparte, en una sección blanca de punta a punta debajo de la tarjeta (pedido de la dueña, 2026-12-07, con referencia).
  return (
    <>
    <section className="iv-section iv-agenda" id="dia" aria-label="Horarios y lugares">
      <div className="iv-wrap">
        <ol className="iv-agenda-card">
          {events.slice(0, 3).map(ev => {
            const Icon = iconOf(ev);
            const time = ev.time.replace(/\s*hs\.?$/i, '');
            return (
              <li key={ev.key} id={`ev-${ev.key}`} className="iv-agenda-ev">
                <span className="iv-agenda-icon" aria-hidden="true"><Icon size={44} strokeWidth={1.1} /></span>
                <div className="iv-agenda-body">
                  <h3 className="iv-agenda-label">{ev.label}</h3>
                  <p className="iv-agenda-when">
                    {site.dateLabel && <span>{site.dateLabel}</span>}
                    <span>{time ? `${time} hs.` : 'Horario a confirmar'}</span>
                  </p>
                  <p className="iv-agenda-place">{ev.name}</p>
                  {ev.address && <p className="iv-agenda-addr">{ev.address}</p>}
                  {ev.maps && (
                    <a className="iv-agenda-map" href={ev.maps} target="_blank" rel="noopener noreferrer">
                      <span>Cómo llegar</span><ArrowUpRight size={16} strokeWidth={1.4} aria-hidden="true" /><span className="dm-sr"> a {ev.name} (se abre en una pestaña nueva)</span>
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
    <EventsMap events={events.slice(0, 3)} />
    </>
  );
}

/* Regalos (planes que la incluyen): una tarjeta con la foto de la caja arriba, título y el botón (sin frase) que lleva a la lista,
   con el mismo formato que la de confirmar asistencia. No muestra regalos de la lista.
   Va junto a «Confirmá tu asistencia» cuando las dos están seguidas (ver `Invitation`). */
function GiftsPreview() {
  const { giftsPath, giftsSection } = useSite();
  return (
    <article className="iv-duo-card is-photo" id="regalos" aria-labelledby="iv-gifts-title">
      <span className="iv-duo-photo is-framed" aria-hidden="true"><img src="/regalos-caja.webp" alt="" loading="lazy" decoding="async" /></span>
      <h2 id="iv-gifts-title" className="iv-duo-title">{giftsSection.title}</h2>
      <Link to={giftsPath as never} className="iv-btn iv-duo-btn">{giftsSection.button}</Link>
    </article>
  );
}

/* Caja de texto libre: un título y un mensaje que la pareja escribe para lo que quiera contar. */
function NoteBlock() {
  const { note } = useSite();
  return (
    <section className="iv-section iv-note" id="texto" aria-labelledby={note.title ? 'iv-note-title' : undefined} aria-label={note.title ? undefined : 'Mensaje'}>
      <div className="iv-wrap">
        {note.title && <h2 id="iv-note-title" className="iv-h2">{note.title}</h2>}
        {note.text && <p className="iv-note-text">{note.text}</p>}
      </div>
    </section>
  );
}

/* Confirmar asistencia: una tarjeta con el título, una línea de texto (para que pese igual que la de regalos) y el botón que abre el formulario.
   Sin la fecha límite: pedido de la dueña, 2026-12-07. */
function RsvpBand() {
  const rsvp = useRsvp();
  return (
    // Como los cuadros de la guía (pedido de la dueña, 2026-12-08): la foto del sobre arriba, «Confirmá asistencia» y el botón «RSVP»; sin frase.
    <article className="iv-duo-card is-photo" id="confirmar" aria-labelledby="iv-rsvp-title">
      <span className="iv-duo-photo" aria-hidden="true"><img src="/rsvp-sobre.webp" alt="" loading="lazy" decoding="async" /></span>
      <h2 id="iv-rsvp-title" className="iv-duo-title">Confirmá asistencia</h2>
      <button type="button" className="iv-btn iv-duo-btn" onClick={rsvp.open}>RSVP</button>
    </article>
  );
}

/* Confirmar y regalos (pedido de la dueña, 2026-12-07): las dos acciones de los invitados, en tarjetas blancas sobre crema, una al lado
   de la otra en compu y una debajo de la otra en el celular. Si hay una sola, va sola y centrada. */
function Duo({ children }: { children: React.ReactNode }) {
  return (
    <section className="iv-section iv-duo" aria-label="Confirmar asistencia y regalos">
      <div className="iv-wrap"><div className="iv-duo-grid">{children}</div></div>
    </section>
  );
}

/* Fotos: retratos con el mismo tratamiento que las historias de la landing; el hashtag es un detalle al pie. */
function Photos() {
  const { gallery } = useSite();
  return (
    <section className="iv-section iv-photos" id="fotos" aria-label="Fotos">
      <div className="iv-wrap">
        <div className="iv-mosaic" data-n={gallery.photos.length > 6 ? 'many' : gallery.photos.length}>
          {gallery.photos.map((g, i) => (
            <figure key={`${g.src.slice(-24)}-${i}`} className="iv-shot">
              <img src={g.src} alt={g.alt} style={g.pos ? { objectPosition: g.pos } : undefined} loading="lazy" />
            </figure>
          ))}
        </div>
        {(gallery.hashtag || gallery.handle) && (
          <p className="iv-hashtag">
            {gallery.hashtag && <strong>{gallery.hashtag}</strong>}
            {gallery.handle && <span>Subí tus fotos y etiquetanos en {gallery.handle}.</span>}
          </p>
        )}
      </div>
    </section>
  );
}

/* Playlist (referencia de la dueña, 2026-12-07): en compu, a la izquierda el título y el botón que lleva a la playlist en Spotify; a la
   derecha, el reproductor. En el celular, uno debajo del otro. Sin link válido, la sección no se muestra. */
function PlaylistBlock() {
  const { playlist } = useSite();
  if (!playlist.embed) return null;
  return (
    <div id="musica" className="iv-playlist is-split">
      <div className="iv-playlist-copy">
        <h2 className="iv-playlist-title">Sumá música a nuestra playlist</h2>
        {playlist.link && (
          <a className="iv-playlist-cta" href={playlist.link} target="_blank" rel="noopener noreferrer">
            Agregá canciones<ArrowUpRight size={16} strokeWidth={1.4} aria-hidden="true" /><span className="dm-sr"> en Spotify (se abre en una pestaña nueva)</span>
          </a>
        )}
      </div>
      <iframe className="iv-spotify" src={playlist.embed} title={`Playlist de Spotify: ${playlist.name}`} width="100%" height="352" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" />
    </div>
  );
}

/* Cierre: fotografía, una frase y las dos acciones. */
function Closing() {
  const rsvp = useRsvp();
  const site = useSite();
  return (
    <section className="iv-closing" style={{ backgroundImage: 'url(/fondo-ramo.jpg)' }} aria-labelledby="iv-close-title">
      <div className="iv-closing-copy">
        <h2 id="iv-close-title" className="iv-h2">{site.message.title}</h2>
        <p>{site.message.text || `Con todo cariño, ${site.names}.`}</p>
        <div className="iv-closing-actions">
          {site.blocks.rsvp && <button type="button" className="iv-btn is-paper" onClick={rsvp.open}>Confirmar asistencia</button>}
          {hasGiftsPage(site) && <Link to={site.giftsPath as never} className="iv-closing-link"><span>Ver lista de regalos</span></Link>}
        </div>
      </div>
    </section>
  );
}

/* Playlist: el contenedor con el fondo que eligió la pareja. */
function Participate() {
  return (
    <section className="iv-section iv-participate" aria-label="Playlist">
      <div className="iv-wrap"><PlaylistBlock /></div>
    </section>
  );
}

/* Recorre el orden de la pareja y junta «Confirmar» y «Regalos» en una misma sección cuando quedan seguidas (las ocultas no cortan). */
function grouped(order: BlockId[], render: Record<BlockId, React.ReactNode>) {
  const out: React.ReactNode[] = [];
  let duo: React.ReactNode[] = [];
  const flush = () => { if (duo.length) out.push(<Duo key={`duo-${out.length}`}>{duo}</Duo>); duo = []; };
  for (const id of order) {
    const node = render[id];
    if (!node) continue;
    if (id === 'rsvp' || id === 'regalos') { duo.push(<Fragment key={id}>{node}</Fragment>); continue; }
    flush();
    out.push(<Fragment key={id}>{node}</Fragment>);
  }
  flush();
  return out;
}

export function Invitation() {
  const { blocks, order = DEFAULT_ORDER } = useSite(); // los sitios publicados antes de poder reordenar no traen `order`
  // Cada sección reordenable sabe si se muestra y cómo; la portada va primero y el mensaje final cierra la página.
  const render: Record<BlockId, React.ReactNode> = {
    fecha: blocks.save !== false ? <Welcome /> : null, // los sitios publicados antes de que fuera opcional no traen `save`
    eventos: blocks.day ? <TheDay /> : null,
    cronograma: blocks.schedule ? <ScheduleBlock /> : null, // SITE-10: las publicaciones anteriores no traen estos bloques
    // El dress code es un cuadro de la guía (pedido de la dueña, 2026-12-08). Si la guía no se muestra, el cuadro va solo en su lugar.
    guia: blocks.guide ? <GuideBlock withDress={blocks.dress} /> : null,
    faq: blocks.faq ? <FaqBlock /> : null,
    regalos: blocks.giftsSection ? <GiftsPreview /> : null,
    texto: blocks.note ? <NoteBlock /> : null,
    rsvp: blocks.rsvp ? <RsvpBand /> : null,
    dress: blocks.dress && !blocks.guide ? <GuideBlock withGuide={false} withDress /> : null,
    fotos: blocks.photos ? <Photos /> : null,
    musica: blocks.playlist ? <Participate /> : null,
    mensaje: blocks.message ? <Closing /> : null,
  };
  return <>
    <SiteCover variant="home" next="#nos-casamos" />
    {/* Marcador fijo justo debajo de la portada: lo usan la flecha de la portada y «Invitación» de la barra, y activa la tipografía de la invitación (:has(#nos-casamos)). No ocupa lugar. */}
    <span id="nos-casamos" aria-hidden="true" style={{ display: 'block', height: 0 }} />
    {/* Los sitios publicados antes de poder mover el mensaje final no lo traen en `order`: va al cierre. */}
    {grouped(order, render)}
    {!order.includes('mensaje') && render.mensaje}
  </>;
}
