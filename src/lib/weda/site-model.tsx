// Datos que necesita la página pública de un casamiento (invitación + lista de regalos + confirmación).
// /ejemplo usa los datos de la demo (src/lib/demo-wedding.ts); /sitio/$slug y la vista previa usan los de la pareja.
// Los componentes públicos leen siempre de acá, así son los MISMOS componentes en los dos casos.
import { listMode, priceIn, shownCurrencies, type Currency } from './money';
import { createContext, useContext, type ReactNode } from 'react';
import {
  alias as demoAlias, calendar, categories as demoCategories, dressCode as demoDress, eventDate as demoEventDate, eventOffset as demoOffset,
  events as demoEvents, gallery as demoGallery, gifts as demoGifts, menus as demoMenus, playlist as demoPlaylist, rsvpDeadline as demoDeadline,
  social as demoSocial, wedding as demoWedding, weddingStart as demoStart,
  type Category, type Gift, type WeddingEvent,
} from '@/lib/demo-wedding';
import { publishes } from './plans';
import { faqRows, guideStays, guideTips, httpsUrl, scheduleRows, coverPlace, DEFAULT_GIFTS_BUTTON, DEFAULT_GIFTS_TEXT, DEFAULT_GIFTS_TITLE, DEFAULT_ORDER, freeAmountMin, MIN_AMOUNT, normalizeOrder, shortAddress, coupleLabel, dateLabel, dateShort, dayMonth, isSamplePhoto, mapsLink, parseDate, photoPosition, resolvePhoto, sitePath, spotifyEmbed, spotifyLink } from './logic';
import type { AppState, BlockId, FaqItem, GivenGift, GuideStay, GuideTip, ScheduleItem } from './types';

export type SiteData = {
  kind: 'demo' | 'app';
  homePath: string;
  giftsPath: string;
  exit: { href: string; label: string };
  /** «Tomás & Martina» */
  names: string;
  coverPhoto: string | null;
  photoAlt: string;
  /** Imagen de muestra de Weda (no es una foto de la pareja): decorativa y con encuadre propio. */
  coverSample?: string | undefined;
  /** Encuadre propio de la foto de portada (object-position), sin las marcas de una imagen de muestra. Lo usa el ejemplo. */
  coverPosition?: string | undefined;
  coverText: string;
  /** Mensaje de la pareja en «Save the date». Opcional porque las publicaciones anteriores no lo guardaron. */
  saveDateText?: string | undefined;
  /** «Pilar, Buenos Aires»: localidad y provincia que van junto a la fecha en la portada. Las publicaciones anteriores no lo tienen. */
  place?: string | undefined;
  /** AAAA-MM-DD o null (todavía sin fecha). */
  eventDate: string | null;
  eventOffset: string;
  weddingStart: string | null;
  dateLabel: string | null;
  dateShort: string | null;
  calendarTitle: string;
  events: WeddingEvent[];
  /** Orden de las secciones reordenables (ver `BlockId`). */
  order: BlockId[];
  /**
   * `gifts`: hay lista de regalos con al menos un regalo; `giftsPage`: el plan incluye la lista, así que su página existe (aunque esté vacía, con su estado
   * «Esta lista todavía se está armando») y se llega desde el menú; `giftsSection`: se muestra el acceso a la lista dentro de la invitación; `note`: caja de texto libre.
   * `giftsPage` es opcional porque las publicaciones anteriores no lo guardaron: para ellas vale `gifts.length > 0` (ver `hasGiftsPage`).
   */
  blocks: { invitation: boolean; save: boolean; countdown: boolean; day: boolean; rsvp: boolean; dress: boolean; photos: boolean; playlist: boolean; message: boolean; gifts: boolean; giftsPage?: boolean | undefined; giftsSection: boolean; note: boolean;
    /** SITE-10 · Opcionales: las publicaciones anteriores no los traen (no se muestran). */
    schedule?: boolean | undefined; guide?: boolean | undefined; faq?: boolean | undefined };
  /** SITE-10 · Cronograma del día, guía para invitados (los enlaces ya filtrados: solo https) y preguntas frecuentes. */
  schedule?: ScheduleItem[] | undefined;
  guide?: { stays: GuideStay[]; tips: GuideTip[] } | undefined;
  faq?: FaqItem[] | undefined;
  giftsSection: { title: string; text: string; button: string };
  note: { title: string; text: string };
  rsvp: { deadline: string | null; menus: readonly { id: string; name: string }[] | null };
  dressCode: { title: string; text: string; palette: { name: string; color: string }[] };
  gallery: { photos: { src: string; alt: string; pos?: string | undefined }[]; hashtag: string; handle: string };
  /** `embed`: reproductor de Spotify de la playlist que pegó la pareja (sin link válido, la sección no se muestra). `link`: a dónde lleva «Agregá canciones». */
  playlist: { name: string; embed: string | null; link: string | null };
  message: { title: string; text: string };
  gifts: Gift[];
  /** Monedas en que se muestra la lista (GIFT-10 v2): pesos, dólares o las dos (el invitado elige, D3). Las páginas publicadas antes no lo tienen: son pesos. */
  currencies?: Currency[] | undefined;
  /** Cuenta en dólares (D4). La de pesos es `alias`/`bank`/`cbu`. */
  usd?: { alias: string; bank: string; cbu: string; holder?: string | undefined } | undefined;
  /** Aporte de importe libre (GIFT-09): si los invitados pueden elegir cuánto regalar, y el mínimo efectivo. */
  freeAmount: { enabled: boolean; min: number };
  giftCategories: Category[];
  giftsCover: string | null;
  alias: string;
  bank: string;
  cbu: string;
  /** Titular de la cuenta en pesos (opcional). */
  holder?: string | undefined;
  acceptCard: boolean;
};

export type RsvpEntry = { first: string; last: string; attending: boolean; menu: string };
/** Contacto de quien responde y si aceptó recibir novedades de Weda (casilla aparte, destildada). */
export type GuestContact = { email: string; marketingOptIn: boolean };
/** Quien regala: nombre, mensaje, cómo paga, su correo (obligatorio) y si aceptó novedades de Weda. */
/** `phone`: WhatsApp de quien regala (GIFT-15), en formato internacional, para que la pareja le agradezca. */
export type Giver = { name: string; message: string; how: 'alias' | 'tarjeta'; phone: string; /** Regalo grupal: de parte de quiénes. Vacío = regala solo. */ group?: string | undefined } & GuestContact;
/** Lo necesario para enviar un aporte de verdad: el comprobante y una clave de reintento (la misma en cada reintento: evita duplicados). */
/** `currency`: la moneda que eligió el invitado (GIFT-10 v2, D3); el servidor saca los montos de lo publicado en esa moneda. */
export type GiftSubmission = { proof: File | null; attempt: { key: string; token: string }; currency?: Currency | undefined };
export type SiteActions = {
  /** Regalos ya elegidos por invitados. */
  given: GivenGift[];
  /** Si el sitio es real, devuelve una promesa que falla (con un mensaje para la persona) cuando el servidor no confirma. */
  recordGift: (gifts: Gift[], giver: Giver, extra?: GiftSubmission) => void | Promise<void>;
  /** true cuando el sitio es el publicado en el servidor: ahí los envíos son reales (estado «pendiente de revisión»), no una demostración. */
  remote?: boolean;
  /** Respuestas de asistencia enviadas desde el formulario público. */
  recordRsvp: (people: RsvpEntry[], contact?: GuestContact) => void | Promise<void>;
};

const SLOT: Record<string, number> = { ceremonia: 1, recepcion: 2, fiesta: 3, civil: 4, brunch: 5 };

/** Datos de la demo /ejemplo (Agustina & Tomás): exactamente lo que ya se mostraba. */
export const demoSiteData: SiteData = {
  kind: 'demo',
  homePath: '/ejemplo',
  giftsPath: '/ejemplo/regalos',
  exit: { href: '/', label: 'Volver a Weda' },
  names: demoWedding.couple,
  coverPhoto: demoWedding.photo,
  coverPosition: '50% 26%', // la foto es vertical: en pantallas anchas el recorte sube para que se vean las caras
  photoAlt: 'Agustina y Tomás bajo un árbol: él le da un beso en la frente',
  coverText: '¡Nos casamos!',
  saveDateText: 'Queremos compartir con ustedes este día tan importante.',
  place: coverPlace(demoEvents),
  eventDate: demoEventDate,
  eventOffset: demoOffset,
  weddingStart: demoStart,
  dateLabel: demoWedding.dateLabel,
  dateShort: demoWedding.dateShort,
  calendarTitle: calendar.title,
  events: demoEvents,
  // Recorrido del invitado (2026-12-05): cuándo → dónde → qué ponerse → confirmar → regalos → música y fotos → cierre.
  // Orden del ejemplo (pedido de la dueña, 2026-12-07): confirmar y regalos, debajo el dress code y después las fotos del hashtag y la playlist.
  // SITE-10 (2026-12-08): el cronograma va debajo de los eventos; la guía y las preguntas, después de la música.
  order: ['fecha', 'eventos', 'cronograma', 'rsvp', 'regalos', 'dress', 'fotos', 'musica', 'guia', 'faq', 'texto', 'mensaje'],
  blocks: { invitation: true, save: true, countdown: true, day: true, rsvp: true, dress: true, photos: true, playlist: true, message: false, gifts: false, giftsPage: true, giftsSection: true, note: false, schedule: true, guide: true, faq: true }, // sin el cierre (pedido de la dueña, 2026-12-07)
  giftsSection: { title: DEFAULT_GIFTS_TITLE, text: DEFAULT_GIFTS_TEXT, button: DEFAULT_GIFTS_BUTTON },
  note: { title: '', text: '' },
  rsvp: { deadline: demoDeadline, menus: demoMenus },
  dressCode: demoDress,
  // Fotos de la misma pareja de la portada, sin repetir la del beso (2026-11-28), más la del árbol y la mesa en el campo (2026-12-05), pedidos de la dueña.
  gallery: { photos: [
    { src: '/hero-manos.webp', alt: 'Agustina y Tomás de la mano, caminando sobre pétalos', pos: 'center 40%' },
    { src: '/encontrar-pareja-montanas.webp', alt: 'Agustina y Tomás caminando de la mano por el campo, con las montañas de fondo', pos: 'center 80%' },
    { src: '/ejemplo-novios-arbol.webp', alt: 'Tomás besa a Agustina en la frente bajo un árbol, ella con el ramo', pos: 'center 30%' },
    { src: '/ejemplo-mesa-campo.webp', alt: 'Mesa larga con mantel blanco, velas y flores en el campo', pos: 'center 60%' },
  ], hashtag: demoSocial.hashtag, handle: demoSocial.handle },
  playlist: { name: demoPlaylist.name, embed: spotifyEmbed(demoPlaylist.spotify), link: spotifyLink(demoPlaylist.spotify) },
  message: { title: 'Que vengas ya es un regalo.', text: '' },
  // Datos de muestra del ejemplo (SITE-10): coinciden con los horarios de la ceremonia y la fiesta. Los alojamientos no llevan enlace.
  schedule: [
    { time: '17:00', label: 'Ceremonia' },
    { time: '20:30', label: 'Recepción' },
    { time: '22:00', label: 'Cena' },
    { time: '00:30', label: 'Fiesta' },
    { time: '04:00', label: 'Desayuno de despedida' },
  ],
  guide: {
    stays: [
      { name: 'Hotel de muestra · Centro', area: 'A 10 minutos del salón', note: 'Habitaciones dobles y triples. Desayuno incluido.', url: '', code: 'AGUSYTOMI' },
      { name: 'Posada de muestra', area: 'A 5 minutos del salón', note: 'Casitas para 4 personas con pileta.', url: '', code: '' },
      { name: 'Apart de muestra', area: 'Pilar centro', note: 'Departamentos con cocina, ideales para familias.', url: '', code: '' },
    ],
    tips: [
      { title: 'Almorzar el sábado', note: 'Hay muchos restaurantes sobre la calle principal de Pilar centro.', url: '' },
      { title: 'Si llegan el viernes', note: 'La reserva natural está abierta hasta las 18.', url: '' },
    ],
  },
  faq: [
    { q: '¿Puedo ir con chicos?', a: 'Sí, son bienvenidos. Hay menú infantil: avisanos al confirmar.' },
    { q: '¿Hay estacionamiento?', a: 'Sí, el salón tiene estacionamiento propio y gratuito.' },
    { q: '¿Hasta qué hora es la fiesta?', a: 'Hasta las 4 de la mañana, con desayuno de despedida.' },
    { q: '¿Cómo vuelvo después de la fiesta?', a: 'Va a haber traffic a Capital a las 4 y a las 5.' },
  ],
  gifts: demoGifts,
  // El ejemplo muestra la lista en pesos y dólares (2026-11-24): así se ve la pregunta al entrar y el desplegable de moneda.
  currencies: ['ARS', 'USD'],
  usd: { alias: `${demoAlias}.usd`, bank: 'Banco de ejemplo', cbu: '0000003100000000000002', holder: 'Agustina y Tomás' },
  freeAmount: { enabled: false, min: MIN_AMOUNT }, // /ejemplo no cambia (D7)
  giftCategories: demoCategories,
  giftsCover: null,
  alias: demoAlias,
  // El ejemplo muestra la cuenta completa (2026-11-24): datos ficticios, no son de nadie.
  bank: 'Banco de ejemplo',
  cbu: '0000003100000000000001',
  holder: 'Agustina y Tomás',
  acceptCard: true,
};

/** Arma los datos de la página pública a partir de lo que cargó la pareja. */
export function siteFromState(s: AppState): SiteData {
  const base = sitePath(s);
  const names = coupleLabel(s.couple);
  const date = s.date && parseDate(s.date) ? s.date : null;
  const spotify = spotifyEmbed(s.site.playlist.spotify);
  const premiumMusic = publishes(s.planId, 'playlist') && s.site.playlist.enabled && !!spotify;
  const events: WeddingEvent[] = publishes(s.planId, 'site')
    // Un evento aparece apenas se prende «Mostrar», aunque esté vacío: mientras falta el lugar, la tarjeta dice «Lugar a confirmar».
    ? s.site.events.filter(e => e.enabled).map(e => ({
        key: e.key, icon: e.icon, label: e.title.trim() || `Evento ${SLOT[e.key]}`, time: e.time ? `${e.time} hs` : '', name: e.name.trim() || (e.address.trim() ? e.title.trim() || `Evento ${SLOT[e.key]}` : 'Lugar a confirmar'), address: shortAddress(e.address),
        note: e.note, maps: mapsLink(e), lat: e.lat, lng: e.lng,
      }))
    : [];
  const first = events.find(e => /^\d{2}:\d{2}/.test(e.time));
  const start = date && first ? `${date}T${first.time.slice(0, 5)}:00${demoOffset}` : date ? `${date}T00:00:00${demoOffset}` : null;
  const photo = resolvePhoto(s.photo);
  // GIFT-10 v2 (D5): cada regalo va con su precio en las dos monedas; la página muestra la que elige el invitado.
  const gifts: Gift[] = s.gifts.items.map(g => ({
    id: g.id, name: g.name, text: g.text, amount: g.amount, amountUsd: priceIn(g, 'USD'), category: g.category, icon: g.icon, image: g.image, pos: g.pos, fit: g.fit, zoom: g.zoom,
  }));
  const present = demoCategories.filter(c => gifts.some(g => g.category === c));
  const hasPhotos = publishes(s.planId, 'gallery') && s.site.gallery.enabled && s.site.gallery.photos.length > 0;
  // SITE-10: en los dos planes (decisión de la dueña, 2026-12-07); solo aparecen prendidas y con contenido. Los enlaces, solo https (CA-6).
  const schedule = scheduleRows(s.site).map(r => ({ time: r.time, label: r.label.trim() }));
  const guide = {
    stays: guideStays(s.site).map(x => ({ name: x.name.trim(), area: x.area.trim(), note: x.note.trim(), url: httpsUrl(x.url), code: x.code.trim() })),
    tips: guideTips(s.site).map(x => ({ title: x.title.trim(), note: x.note.trim(), url: httpsUrl(x.url) })),
  };
  const faq = faqRows(s.site).map(x => ({ q: x.q.trim(), a: x.a.trim() }));
  const dressOn = s.site.dressCode.enabled && (s.site.dressCode.title.trim() !== '' || s.site.dressCode.text.trim() !== '');
  return {
    kind: 'app',
    homePath: base,
    giftsPath: `${base}/regalos`,
    exit: { href: '/panel', label: 'Volver al panel' },
    names,
    coverPhoto: photo,
    photoAlt: isSamplePhoto(s.photo) ? '' : `${s.couple.first} y ${s.couple.second}`,
    coverSample: isSamplePhoto(s.photo) ? photoPosition(s.photo) : undefined,
    coverText: s.site.coverText.trim(),
    saveDateText: (s.site.saveDateText ?? '').trim(), // los estados guardados antes de este campo no lo traen (el servidor no los pasa por el saneado)
    place: publishes(s.planId, 'site') ? coverPlace(s.site.events.filter(e => e.enabled)) : '',
    eventDate: date,
    eventOffset: demoOffset,
    weddingStart: start,
    dateLabel: date ? dateLabel(date) : null,
    dateShort: date ? dateShort(date) : null,
    calendarTitle: `Casamiento de ${names}`,
    events,
    // El orden lo define Weda (2026-12-18): un orden guardado antes se ignora.
    order: DEFAULT_ORDER,
    blocks: {
      invitation: publishes(s.planId, 'site'),
      save: s.site.saveDate,
      countdown: s.site.countdown && !!date,
      day: events.length > 0,
      rsvp: publishes(s.planId, 'rsvp') && s.site.rsvp.enabled,
      dress: dressOn,
      photos: hasPhotos,
      playlist: premiumMusic,
      message: publishes(s.planId, 'message') && s.site.message.enabled,
      // La lista de regalos que incluye el plan se ve también en la invitación (una muestra y el acceso a la lista completa).
      gifts: publishes(s.planId, 'gifts') && gifts.length > 0,
      giftsPage: publishes(s.planId, 'gifts'),
      giftsSection: publishes(s.planId, 'gifts') && gifts.length > 0 && s.site.giftsSection.enabled,
      note: publishes(s.planId, 'site') && s.site.note.enabled && (s.site.note.title.trim() !== '' || s.site.note.text.trim() !== ''),
      schedule: s.site.schedule.enabled && schedule.length > 0,
      guide: s.site.guide.enabled && (guide.stays.length > 0 || guide.tips.length > 0),
      faq: s.site.faq.enabled && faq.length > 0,
    },
    schedule,
    guide,
    faq,
    giftsSection: { title: s.site.giftsSection.title.trim() || DEFAULT_GIFTS_TITLE, text: s.site.giftsSection.text.trim() || DEFAULT_GIFTS_TEXT, button: s.site.giftsSection.button.trim() || DEFAULT_GIFTS_BUTTON },
    note: { title: s.site.note.title.trim(), text: s.site.note.text.trim() },
    rsvp: { deadline: s.site.rsvp.deadline && parseDate(s.site.rsvp.deadline) ? dayMonth(s.site.rsvp.deadline) : null, menus: s.site.rsvp.menus ? demoMenus : null },
    dressCode: { title: s.site.dressCode.title.trim(), text: s.site.dressCode.text.trim(), palette: s.site.dressCode.showColors ? s.site.dressCode.colors : [] },
    gallery: { photos: s.site.gallery.photos.map(p => ({ src: p.src, alt: p.alt || `${s.couple.first} y ${s.couple.second}` })), hashtag: s.site.gallery.hashtag.trim(), handle: s.site.gallery.handle.trim() },
    playlist: { name: s.site.playlist.name.trim() || `Nuestra fiesta · ${names}`, embed: spotify, link: spotifyLink(s.site.playlist.spotify) },
    message: { title: s.site.message.title.trim() || 'Que vengas ya es un regalo.', text: s.site.message.text.trim() },
    gifts,
    currencies: shownCurrencies(listMode(s.gifts)),
    usd: s.gifts.usd ? { alias: s.gifts.usd.alias.trim(), bank: s.gifts.usd.bank.trim(), cbu: s.gifts.usd.cbu.trim(), holder: (s.gifts.usd.holder ?? '').trim() } : undefined,
    // Opción dentro de la lista (D5): solo si la lista se publica y tiene al menos un regalo.
    freeAmount: { enabled: publishes(s.planId, 'gifts') && gifts.length > 0 && s.gifts.freeAmount.enabled, min: freeAmountMin(s.gifts.freeAmount.min) },
    giftCategories: present,
    giftsCover: s.gifts.cover,
    alias: s.gifts.alias.trim(),
    bank: s.gifts.bank.trim(),
    cbu: s.gifts.cbu.trim(),
    holder: (s.gifts.holder ?? '').trim(),
    acceptCard: s.gifts.acceptCard,
  };
}

/** Si el sitio tiene página de regalos (y por eso «Regalos» en el menú): la tiene todo plan que incluye la lista, aunque todavía esté vacía. */
export const hasGiftsPage = (site: SiteData) => site.blocks.giftsPage ?? site.gifts.length > 0;

const SiteContext = createContext<SiteData>(demoSiteData);
export const useSite = () => useContext(SiteContext);

const noop: SiteActions = { given: [], recordGift: () => {}, recordRsvp: () => {} };
const ActionsContext = createContext<SiteActions>(noop);
export const useSiteActions = () => useContext(ActionsContext);

export function SiteProvider({ data, actions, children }: { data: SiteData; actions?: SiteActions; children: ReactNode }) {
  return <SiteContext.Provider value={data}><ActionsContext.Provider value={actions ?? noop}>{children}</ActionsContext.Provider></SiteContext.Provider>;
}
