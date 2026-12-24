// Modelos del producto Weda (frontend). Todo el estado de la aplicación vive en un solo objeto, AppState,
// para que la lista de regalos, los invitados, el editor y la vista previa compartan el mismo origen de datos.
// El día que exista una API, este es el contrato que se persiste en el servidor.
import type { Category, EventKey, IconKey, Gift } from '@/lib/demo-wedding';

export type PlanId = 'regalos' | 'invitacion' | 'completo';

/** Foto elegida por la pareja: subida desde su dispositivo, una imagen genérica de Weda o ninguna. */
export type PhotoChoice =
  | { kind: 'upload'; src: string; name: string }
  | { kind: 'weda'; id: string }
  | { kind: 'none' };

/** Nombres de la pareja. Los apellidos son opcionales: se piden al empezar y por ahora no se muestran en ningún lado. */
/** `whatsapp`: el de la pareja (ONB-06), en formato internacional solo con números. Nunca se publica (GIFT-15, D8). */
export type Couple = { first: string; second: string; firstLast?: string; secondLast?: string; whatsapp?: string };

/** Regalo simbólico dentro de la lista de la pareja. `fromSet` recuerda de qué colección vino (si vino de una). */
import type { ListMode } from './money';

/** Una cuenta de cobro: alias, banco y CBU (opcional). Vacía = sin cargar. */
/** `holder`: titular de la cuenta (opcional; las cuentas anteriores no lo tienen). */
export type PayoutAccount = { alias: string; bank: string; cbu: string; holder?: string | undefined };

export type ListGift = {
  id: string;
  /** Id del catálogo de Weda; ausente en los regalos propios. */
  catalogId?: string | undefined;
  fromSet?: string | undefined;
  name: string;
  text: string;
  /** Precio en pesos. */
  amount: number;
  /** Precio en dólares (GIFT-10 v2, D5). El catálogo lo trae fijo; en los propios se sugiere y la pareja lo puede cambiar. Sin dato (listas anteriores) se sugiere al leerlo. */
  amountUsd?: number | undefined;
  category: Category;
  icon: IconKey;
  image?: string | undefined;
  pos?: string | undefined;
  fit?: Gift['fit'] | undefined;
  zoom?: Gift['zoom'] | undefined;
  custom?: boolean | undefined;
};

/** Regalo recibido: `name` es quien regala. El resto se guarda al enviarlo para que el panel lo muestre aunque después se quite de la lista. */
/** `email`: correo de quien regala (obligatorio desde 2026-10-28). `ref`: identifica el envío, para agrupar los regalos que una persona hizo juntos. */
/** Aporte de importe libre (GIFT-09): lo habilita la pareja, con un mínimo opcional (nulo = el mínimo general, $ 1.000). Se publica con la página. */
export type FreeAmount = { enabled: boolean; min: number | null };
export type GivenGift = { id: string; name: string; message: string; giftName?: string | undefined; amount?: number | undefined; how?: 'alias' | 'tarjeta' | undefined; at?: number | undefined; email?: string | undefined; ref?: string | undefined };

export type GuestStatus = 'confirmed' | 'declined' | 'pending';
export type GuestSource = 'rsvp' | 'manual';

export type Guest = {
  id: string;
  first: string;
  last: string;
  status: GuestStatus;
  /** Restricción alimentaria (misma lista que usa el formulario público). Vacío = sin dato. */
  menu: string;
  groupId: string | null;
  source: GuestSource;
};

/** Mesa o grupo. `capacity` (lugares) y `note` (descripción) son opcionales. */
export type Group = { id: string; name: string; capacity?: number; note?: string };

/** Íconos que se pueden elegir para un momento del día. */
export type EventIconId = 'rings' | 'church' | 'heart' | 'clink' | 'wine' | 'dinner' | 'hall' | 'music' | 'sparkle' | 'sun';

export type SiteEvent = {
  key: EventKey;
  /** Ícono del momento (de fábrica: alianzas, brindis, salón). */
  icon: EventIconId;
  enabled: boolean;
  /** Nombre que la pareja le da al momento («Ceremonia», «After beach»…). Vacío = «Evento 1», «Evento 2»… */
  title: string;
  name: string;
  address: string;
  /** "HH:MM" */
  time: string;
  note: string;
  /** Enlace propio a Google Maps; si está vacío se genera uno a partir de la dirección. */
  mapsUrl: string;
  /** Coordenadas del lugar elegido con el buscador (SITE-08). Los eventos guardados antes no las tienen: el mapa los ubica por la dirección. */
  lat?: number | undefined;
  lng?: number | undefined;
};

export type SitePhoto = { id: string; src: string; alt: string };

/** Secciones de la invitación que la pareja puede reordenar (la portada va siempre primero).
 *  `fecha` es «Save the date»: la fecha con su cuenta regresiva (solo se muestra si hay fecha). `mensaje` es el mensaje final (por defecto, al cierre). */
export type BlockId = 'fecha' | 'eventos' | 'cronograma' | 'regalos' | 'rsvp' | 'dress' | 'texto' | 'fotos' | 'musica' | 'guia' | 'faq' | 'mensaje';

/** SITE-10 · Una fila del cronograma del día: «19:00 · Ceremonia». */
export type ScheduleItem = { time: string; label: string };
/** SITE-10 · Un alojamiento de la guía: nombre, zona o distancia, un texto corto, su enlace (solo https) y un código de descuento opcional. */
export type GuideStay = { name: string; area: string; note: string; url: string; code: string };
/** SITE-10 · Una recomendación de la guía (dónde comer, qué visitar…). */
export type GuideTip = { title: string; note: string; url: string };
/** SITE-10 · Una pregunta frecuente con su respuesta. */
export type FaqItem = { q: string; a: string };

/** Un círculo de color del dress code: el color y un nombre opcional. */
export type Swatch = { name: string; color: string };

export type SiteConfig = {
  /** Orden en que se muestran las secciones reordenables. Siempre contiene las cinco, también las ocultas (al volver a mostrarlas conservan su lugar). */
  order: BlockId[];
  coverText: string;
  events: SiteEvent[];
  /** «Save the date» en la invitación (opcional; viene prendido). */
  saveDate: boolean;
  /** Mensaje corto de la pareja debajo de la fecha, en «Save the date» (opcional; vacío no se muestra). */
  saveDateText: string;
  countdown: boolean;
  rsvp: { enabled: boolean; /** AAAA-MM-DD o vacío */ deadline: string; menus: boolean };
  /** `showColors` y `colors`: círculos de colores sugeridos. La opción se sacó (pedido de la dueña, 2026-12-24): no se editan ni se muestran;
   *  se conservan para no perder lo que alguna pareja ya había elegido. */
  dressCode: { enabled: boolean; title: string; text: string; showColors: boolean; colors: Swatch[] };
  /** Acceso a la lista de regalos dentro de la invitación: título, texto y botón (que lleva a la página de regalos). La lista se arma en «Regalos». */
  giftsSection: { enabled: boolean; title: string; text: string; button: string };
  /** Caja de texto libre: un título y un mensaje para lo que la pareja quiera contar. */
  note: { enabled: boolean; title: string; text: string };
  gallery: { enabled: boolean; photos: SitePhoto[]; hashtag: string; handle: string };
  /** `spotify`: link de la playlist de Spotify (se muestra con el reproductor de Spotify). `tracks`: lista cargada a mano (versión anterior). */
  playlist: { enabled: boolean; name: string; spotify: string; tracks: { title: string; artist: string }[] };
  message: { enabled: boolean; title: string; text: string };
  /** SITE-10 · Cronograma del día (hasta 8 filas). */
  schedule: { enabled: boolean; items: ScheduleItem[] };
  /** SITE-10 · Guía para invitados: alojamiento y recomendaciones; cada parte se abre en una ventana. */
  guide: { enabled: boolean; stays: GuideStay[]; tips: GuideTip[] };
  /** SITE-10 · Preguntas frecuentes (hasta 10). */
  faq: { enabled: boolean; items: FaqItem[] };
};

/** Un pago SIMULADO (no hay cobro real): publicar un plan, o pagar la diferencia al mejorar de plan. */
export type Payment = { kind: 'publish' | 'upgrade'; planId: PlanId; amount: number; /** ISO 8601 */ at: string };
/** Publicación simulada: el sitio se «publica» solo en este navegador. Se puede dar de baja (`live: false`) sin perder el pago. */
export type Publication = { planId: PlanId; live: boolean; /** ISO 8601 */ publishedAt: string; /** Solo en datos guardados antes de PAY-07: lo publicado ya no vence (BR-65) y no se lee. */ expiresAt?: string; payments: Payment[] };

export type AppState = {
  version: 2;
  /** true cuando la pareja terminó el onboarding. */
  onboarded: boolean;
  /** Correo de la cuenta, tal como se escribió al ingresar. Solo se guarda en este navegador; la clave nunca se guarda. */
  email: string;
  couple: Couple;
  /** AAAA-MM-DD, o null si todavía no tienen fecha. */
  date: string | null;
  photo: PhotoChoice;
  /** Plan al que apunta la pareja antes de elegirlo (viene de los botones de la landing). */
  preferredPlan: PlanId | null;
  planId: PlanId | null;
  /** `acceptCard`: preferencia de la pareja; en esta etapa no hay cobro real con tarjeta. */
  /** `currency`: cómo se muestra la lista, en pesos, dólares o las dos (GIFT-10 v2). Sin dato = todavía no se eligió (se muestra en pesos).
   *  `alias`/`bank`/`cbu`: la cuenta en pesos; `usd`: la cuenta en dólares (D4). Las dos las pone el servidor desde `payout_methods`. */
  gifts: { cover: string | null; alias: string; bank: string; cbu: string; holder?: string | undefined; usd?: PayoutAccount | undefined; acceptCard: boolean; items: ListGift[]; given: GivenGift[]; freeAmount: FreeAmount; currency?: ListMode | undefined; /** Mensaje de agradecimiento por WhatsApp que eligió la pareja, con {nombre}, {regalo} y {pareja}. Vacío = el de Weda. */ thanksText?: string | undefined };
  guests: Guest[];
  groups: Group[];
  site: SiteConfig;
  /** true si los datos vienen del escenario de ejemplo (Tomás y Martina). */
  seeded: boolean;
  /** Publicación (simulada) con su historial de pagos, o null si todavía no se publicó. */
  publication: Publication | null;
  /** Dirección pública definitiva (/sitio/{slug}) que asignó el servidor al publicar. Sin cuenta, se deriva de los nombres. */
  slug?: string | undefined;
};
