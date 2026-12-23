/* eslint-disable @typescript-eslint/no-explicit-any -- respuestas JSON de la API, sin esquema compartido todavía */
// Capa de acceso a datos con el servidor (cuenta real + casamiento guardado en el servidor). El resto del panel sigue leyendo y
// escribiendo el mismo AppState local (store.ts): este módulo lo sincroniza en segundo plano y expone el estado del guardado.
//
// Reglas (ver docs/backend-readiness.md):
//  - Sin sesión, todo sigue como antes: borrador solo en este navegador (modo demostración).
//  - Con sesión, el servidor es la fuente de verdad. Un guardado nunca se da por hecho hasta que el servidor responde 200.
//  - Concurrencia optimista: cada guardado lleva la revisión que este dispositivo vio. Si otro dispositivo guardó antes (409), esta pestaña toma
//    lo último de la cuenta y sigue guardando (no pisa lo del otro lado ni frena). Al volver a la pestaña, se trae lo último en silencio.
//  - Los invitados viajan como operaciones (altas/cambios/bajas), no como lista completa: así no se pierden respuestas del sitio público.
import type { Currency } from './money';
import { useSyncExternalStore } from 'react';
import { hasEvent } from './account';
import { normalizePlanId, operates, type Access } from './plans';
import { getState, replace, reset, subscribeState } from './store';
import type { AppState, Guest, PlanId, Publication } from './types';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';
export type RemoteState = {
  /** false hasta que se supo si hay sesión (evita redirigir al onboarding antes de tiempo). */
  settled: boolean;
  user: { email: string } | null;
  save: SaveState;
  /** Código del último error de guardado o de carga (no un texto del servidor). */
  error: string | null;
  /** Aviso para la persona (por ejemplo, que se conservó el borrador local). */
  notice: string | null;
  /** `pendingChanges`: lo guardado difiere de la página pública (lo calcula el servidor). Sin dato todavía: undefined. */
  publication: { status: string; planId: string; version: number; publishedAt: string; pendingChanges?: boolean | null } | null;
  /** Lo publicado se actualiza solo al guardar (2026-12-18). Si no se pudo porque falta algo obligatorio, el código de qué falta; si no, null. */
  publishBlocked: string | null;
  /** Cobro: si el servidor tiene un proveedor de pagos y qué plan está pagado (confirmado por el proveedor). null = todavía no se sabe. */
  payments: { enabled: boolean; paidPlan: string | null } | null;
  /** Destino de cobro vigente según el servidor (solo cambia con la clave, `changePayout`). null = sin cuenta o todavía no se sabe. */
  payout: Payout | null;
  /** Cuenta en dólares vigente (GIFT-10 v2, D4). */
  payoutUsd: Payout | null;
  /** Datos de cobro cargados en este navegador antes de tener cuenta: no se suben solos, se confirman con la clave. */
  pendingPayout: PayoutData | null;
  /** Qué se puede operar (BR-62), calculado por el servidor con el plan publicado y vigente. null = sin cuenta o todavía no se sabe. */
  access: Access | null;
  /** ADM-01: la administradora está «entrando como» esta pareja (franja fija y límites en el servidor). */
  impersonating: { email: string; expiresAt: string } | null;
};
export type PayoutData = { alias: string; bank: string; cbu: string; holder?: string | undefined };
export type Payout = PayoutData & { version: number; changedAt: string | null };

export class ApiFailure extends Error {
  constructor(public status: number, public code: string, public detail?: string) { super(code); }
}

export async function api<T = any>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method, credentials: 'same-origin', ...(body !== undefined ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  } catch {
    throw new ApiFailure(0, 'network');
  }
  let data: any = null;
  try { data = await res.json(); } catch { /* sin cuerpo */ }
  if (!res.ok) throw new ApiFailure(res.status, data?.error ?? 'error', data?.detail);
  return data as T;
}

/* ------------------------------------------------------------------ estado observable */

let remote: RemoteState = { settled: false, user: null, save: 'idle', error: null, notice: null, publication: null, publishBlocked: null, payments: null, payout: null, payoutUsd: null, pendingPayout: null, access: null, impersonating: null };
const listeners = new Set<() => void>();
const set = (p: Partial<RemoteState>) => { remote = { ...remote, ...p }; listeners.forEach(l => l()); };
const SERVER_REMOTE: RemoteState = remote;
export const getRemote = () => remote;
export function useRemote(): RemoteState {
  return useSyncExternalStore(l => { listeners.add(l); return () => { listeners.delete(l); }; }, getRemote, () => SERVER_REMOTE);
}

/* ------------------------------------------------------------------ borrador y diferencias */

/** Lo que se guarda en el servidor como borrador: todo menos lo que tiene tabla propia o es solo local. */
export const draftOf = (s: AppState): AppState => ({ ...s, guests: [], gifts: { ...s.gifts, given: [] }, publication: null, email: '', seeded: false, slug: undefined });
const guestKey = (g: Guest) => JSON.stringify([g.first, g.last, g.status, g.menu, g.groupId, g.source]);

let revision = 0;
let syncedDraft = '';
let syncedGuests = new Map<string, string>();
let baselineRef: AppState | null = null;
let unsub: (() => void) | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
let inFlight = false;
let rerun = false;
let retry = 0;
let started: Promise<void> | undefined;
let frozen = false; // sesión vencida: no se guarda automáticamente

const DEBOUNCE = 800;
const BACKOFF = [3000, 10_000, 30_000, 60_000];

/** La publicación manda el servidor: si en otro dispositivo se publicó o se dio de baja, este navegador lo refleja. El historial de pagos de prueba es solo local. */
function reconcilePublication(local: Publication | null, server: { status: string; planId: string; publishedAt: string } | null): Publication | null {
  if (!server) return local;
  const live = server.status === 'live';
  if (local) return { ...local, live, planId: server.planId as PlanId };
  return { planId: server.planId as PlanId, live, publishedAt: server.publishedAt, payments: [] };
}

/**
 * Con una publicación confirmada por el servidor, su plan es el plan de la celebración (F-P1): lo que el panel y la vista previa muestran como
 * incluido sale de ahí y no de una elección local. Sin publicación, el plan del borrador sigue siendo solo la vista previa de lo que se publicaría.
 */
function adoptPublication(s: AppState, server: { status: string; planId: string; publishedAt: string } | null): AppState {
  const publication = reconcilePublication(s.publication, server);
  return server ? { ...s, publication, planId: normalizePlanId(server.planId as PlanId) } : { ...s, publication };
}

const payoutOf = (s: AppState): PayoutData => ({ alias: s.gifts.alias.trim(), bank: s.gifts.bank.trim(), cbu: s.gifts.cbu.trim(), holder: (s.gifts.holder ?? '').trim() });
const withPayout = (s: AppState, p: PayoutData): AppState => ({ ...s, gifts: { ...s.gifts, alias: p.alias, bank: p.bank, cbu: p.cbu, holder: p.holder ?? '' } });
/** La cuenta en dólares (GIFT-10 v2, D4) solo existe con cuenta de Weda: la manda siempre el servidor. */
const withPayoutUsd = (s: AppState, p: Payout | null): AppState => ({ ...s, gifts: { ...s.gifts, usd: p?.version ? { alias: p.alias, bank: p.bank, cbu: p.cbu, holder: p.holder ?? '' } : undefined } });

function adoptPayout(local: AppState, server: Payout, usd: Payout | null): AppState {
  const mine = payoutOf(local);
  const differs = (mine.alias || mine.bank || mine.cbu || mine.holder) && (mine.alias !== server.alias || mine.bank !== server.bank || mine.cbu !== server.cbu || mine.holder !== (server.holder ?? ''));
  set({ payout: server, payoutUsd: usd, pendingPayout: differs && server.version === 0 ? mine : null });
  return withPayoutUsd(withPayout(local, server), usd);
}

function mergeFromServer(local: AppState, w: any, email: string): AppState {
  return adoptPublication({ ...w.draft, guests: w.guests, email, gifts: { ...w.draft.gifts, given: local.gifts.given }, publication: local.publication, seeded: false, ...(w.slug ? { slug: w.slug } : {}) }, w.publication);
}

/* Marca local de lo último confirmado por el servidor (revisión y huella del borrador, sin duplicar las fotos). Sirve para distinguir, al volver a abrir la
   página, «cambios míos que todavía no llegaron al servidor» (se conservan y se suben) de «otro dispositivo guardó antes» (gana el servidor). */
const META_KEY = 'weda-sync';
const hashOf = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + s.length.toString(36); };
type Meta = { email: string; revision: number; hash: string; guestIds: string[] };
const readMeta = (): Meta | null => { try { const m = JSON.parse(window.localStorage.getItem(META_KEY) ?? 'null'); return m && typeof m.email === 'string' && typeof m.revision === 'number' ? m as Meta : null; } catch { return null; } };
const writeMeta = (email?: string) => { try { window.localStorage.setItem(META_KEY, JSON.stringify({ email: email ?? (remote.impersonating ? `como:${remote.impersonating.email}` : remote.user?.email) ?? '', revision, hash: hashOf(syncedDraft), guestIds: [...syncedGuests.keys()] } satisfies Meta)); } catch { /* sin lugar: solo se pierde la ayuda para recuperar cambios */ } };

/* Huella del último borrador que este navegador mandó a guardar. Se anota ANTES de enviarlo: si la página se recarga con el guardado en camino, el
   navegador corta la respuesta pero el servidor igual lo guarda. Al volver, esa huella dice «lo que tiene el servidor lo mandé yo» y no es un conflicto
   con otro dispositivo (antes el panel se congelaba en «conflicto» y dejaba de guardar lo que se hiciera después). */
const SENT_KEY = 'weda-sync-sent';
/** JSON con las claves ordenadas: el servidor devuelve el mismo borrador con otro orden de claves, y la huella tiene que coincidir igual. */
const canonical = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, (x as Record<string, unknown>)[k]])) : x));
const readSent = (): string | null => { try { return window.localStorage.getItem(SENT_KEY); } catch { return null; } };
const writeSent = (json: string | null) => { try { if (json === null) window.localStorage.removeItem(SENT_KEY); else window.localStorage.setItem(SENT_KEY, hashOf(canonical(JSON.parse(json)))); } catch { /* sin almacenamiento: sigue la regla anterior */ } };
/** ¿Lo que tiene el servidor es el último borrador que mandó este navegador? */
const isOwnSave = (w: { draft: AppState }) => { const sent = readSent(); return !!sent && hashOf(canonical(draftOf(w.draft))) === sent; };

function markSynced(w: { revision: number; guests: Guest[]; draft: AppState }) {
  revision = w.revision;
  syncedDraft = JSON.stringify(draftOf(w.draft));
  syncedGuests = new Map(w.guests.map(g => [g.id, guestKey(g)]));
}

/* ------------------------------------------------------------------ inicio y mezcla con lo que hay en este navegador */

/** Copia aparte que se guardaba antes al entrar con otro borrador en el navegador. Ya no se crea: solo se borra la que haya quedado. */
const BACKUP_KEY = 'weda-app-local-backup';

async function load(): Promise<void> {
  let me: { user: { email: string } | null; impersonating?: { email: string; expiresAt: string } | null };
  try { me = await api('GET', '/api/me'); } catch (e) { set({ settled: true, user: null, ...(e instanceof ApiFailure && e.code === 'backend_unavailable' ? {} : { error: 'network' }) }); return; }
  if (!me.user) {
    // Sin cuenta no se arma nada (decisión de la dueña, 2026-11-06): un borrador que no es de ninguna cuenta no se conserva en este navegador.
    // Si el navegador era de una cuenta (la sesión venció), lo suyo se deja para recuperarlo al volver a entrar con esa misma cuenta.
    if (!readMeta()) { reset(); try { window.localStorage.removeItem(BACKUP_KEY); } catch { /* nada que borrar */ } }
    set({ settled: true, user: null });
    return;
  }
  // ADM-01: «entrando como» una pareja, el panel es el de ella, y su copia local va aparte de la de la administradora (nunca se mezclan).
  const as = me.impersonating ?? null;
  set({ impersonating: as });
  await attach(as ? as.email : me.user.email, as ? `como:${as.email}` : me.user.email);
}

/** Con sesión confirmada: trae el casamiento del servidor. Solo se combina con lo de este navegador si era de esta misma cuenta (cambios sin guardar). */
async function attach(email: string, key = email): Promise<void> {
  void refreshPayments();
  let w: any;
  try { w = await api('GET', '/api/wedding'); } catch (e) {
    set({ settled: true, user: { email }, error: e instanceof ApiFailure ? e.code : 'network', save: 'error' });
    return;
  }
  // Un guardado propio quedó sin confirmar (se recargó con él en camino): el servidor puede estar terminándolo. Se espera un momento y se vuelve a leer,
  // así se arranca desde esa revisión y no hay un conflicto falso con el primer guardado.
  { const sent = readSent(), meta = readMeta(); if (sent && meta?.email === key && meta.revision === w.revision && !isOwnSave(w)) { await new Promise(r => setTimeout(r, 700)); try { w = await api('GET', '/api/wedding'); } catch { /* sigue con lo que había */ } } }
  set({ access: (w.access as Access | undefined) ?? null });
  // Lo que haya en este navegador solo cuenta si ya era de esta misma cuenta (cambios propios sin guardar). Un borrador sin cuenta o de otra cuenta se
  // descarta: al entrar se ve únicamente el casamiento guardado en la cuenta, sin mezclas ni copias aparte (decisión de la dueña, 2026-11-06).
  if (readMeta()?.email !== key) {
    reset();
    try { window.localStorage.removeItem(META_KEY); window.localStorage.removeItem(BACKUP_KEY); } catch { /* nada que borrar */ }
  }
  // El destino de cobro manda el del servidor.
  const local = adoptPayout(getState(), w.payout as Payout, (w.payoutUsd as Payout | undefined) ?? null);
  const serverHasData = !!w.draft.onboarded || !!w.draft.couple.first || !!w.draft.couple.second;
  if (!serverHasData && hasEvent(local)) {
    // La cuenta no tiene casamiento pero este navegador tiene uno de esta misma cuenta sin guardar (por ejemplo, se cortó la red al empezar): se sube.
    revision = w.revision; syncedDraft = ''; syncedGuests = new Map();
    replace({ ...local, email });
    baselineRef = null;
    set({ settled: true, user: { email }, error: null, notice: 'Guardamos en tu cuenta el casamiento que empezaste en este navegador.' });
    scheduleSave(0);
  } else if (serverHasData && isUnsyncedLocal(local, w, key)) {
    // Este navegador tiene cambios que no llegaron a guardarse (por ejemplo, se recargó antes del guardado) y nadie guardó otra cosa mientras tanto:
    // se conservan y se suben. Las respuestas que llegaron al servidor desde el sitio público se suman (no se pisan).
    const known = new Set(readMeta()?.guestIds ?? []);
    const arrived = (w.guests as Guest[]).filter(g => !known.has(g.id) && !local.guests.some(x => x.id === g.id));
    markSynced(w);
    replace({ ...local, email, guests: [...local.guests, ...arrived], ...(w.slug ? { slug: w.slug } : {}) });
    baselineRef = null;
    set({ settled: true, user: { email }, error: null, publication: w.publication });
    scheduleSave(0);
  } else if (serverHasData) {
    replace(mergeFromServer(local, w, email));
    markSynced(w);
    baselineRef = getState();
    writeMeta(key);
    set({ settled: true, user: { email }, error: null, save: 'saved', publication: w.publication });
  } else {
    replace(adoptPublication({ ...local, email, ...(w.slug ? { slug: w.slug } : {}) }, w.publication));
    markSynced(w);
    baselineRef = getState();
    writeMeta(key);
    set({ settled: true, user: { email }, error: null, publication: w.publication });
  }
  frozen = false;
  unsub?.();
  unsub = subscribeState(() => { if (getState() !== baselineRef) scheduleSave(DEBOUNCE); });
}

function isUnsyncedLocal(local: AppState, w: any, email: string): boolean {
  const meta = readMeta();
  if (!meta || meta.email !== email) return false;
  // El servidor está en otra revisión: solo es nuestra si la causó un guardado propio que se cortó al recargar.
  if (meta.revision !== w.revision && !isOwnSave(w)) return false;
  const localJson = JSON.stringify(draftOf(local));
  return localJson !== JSON.stringify(draftOf(w.draft)) && hashOf(localJson) !== meta.hash;
}

/**
 * Toma lo último guardado en la cuenta y reemplaza lo de esta pestaña (pedido de la dueña, 2026-12-09: los avisos de «otro dispositivo» frenaban todo).
 * Se usa al volver a la pestaña (sin cambios pendientes) y cuando un guardado choca con uno hecho en otro lado.
 */
function adoptServer(w: any) {
  const email = remote.user?.email ?? getState().email;
  replace(mergeFromServer(getState(), w, email));
  markSynced(w);
  baselineRef = getState();
  writeMeta();
  writeSent(null);
  frozen = false;
  set({ save: 'saved', error: null, publication: w.publication, ...(w.access ? { access: w.access as Access } : {}) });
}

let lastCheck = 0;
/** Al volver a la pestaña: si en otro lado se guardó algo más nuevo y acá no hay cambios pendientes, se trae en silencio. */
async function syncOnReturn(): Promise<void> {
  if (!remote.user || !remote.settled || inFlight || timer !== undefined || remote.save === 'saving' || remote.save === 'error') return;
  if (Date.now() - lastCheck < 5000) return;
  lastCheck = Date.now();
  let w: any;
  try { w = await api('GET', '/api/wedding'); } catch { return; }
  if (w.revision === revision || isOwnSave(w)) return;
  if (inFlight || timer !== undefined || JSON.stringify(draftOf(getState())) !== syncedDraft) return; // se empezó a editar mientras tanto: decide el guardado
  adoptServer(w);
}
if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void syncOnReturn(); });
  window.addEventListener('focus', () => { void syncOnReturn(); });
}

/** Idempotente: la primera pantalla que lo necesite arranca la carga; las demás esperan la misma promesa. */
export function ensureRemote(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  return (started ??= load());
}

/* ------------------------------------------------------------------ guardado */

function scheduleSave(delay: number) {
  if (frozen || !remote.user) return;
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(() => { timer = undefined; void flush(); }, delay);
}

async function flush(): Promise<void> {
  if (frozen || !remote.user) return;
  if (inFlight) { rerun = true; return; }
  const local = getState();
  // BR-62: sin el plan publicado y vigente, el servidor rechaza invitados y mesas. Lo que haya local (de antes de la cuenta) no se pierde:
  // queda en este navegador y se sube cuando se habilite; el resto del borrador se guarda igual (PAY-01, riesgo R-2).
  const guestsOk = operates(remote.access, 'guests'), groupsOk = operates(remote.access, 'groups');
  const syncedGroups = syncedDraft ? (JSON.parse(syncedDraft) as AppState).groups : null;
  const snapshot = groupsOk || !syncedGroups ? local : { ...local, groups: syncedGroups };
  const draftJson = JSON.stringify(draftOf(snapshot));
  const changed = local.guests.filter(g => syncedGuests.get(g.id) !== guestKey(g));
  const upsert = guestsOk ? changed : [];
  const sentIds = new Set(local.guests.map(g => g.id));
  const removed = [...syncedGuests.keys()].filter(id => !sentIds.has(id));
  const remove = guestsOk ? removed : [];
  const held = (!guestsOk && (changed.length > 0 || removed.length > 0)) || (snapshot !== local && JSON.stringify(local.groups) !== JSON.stringify(syncedGroups));
  if (held && !remote.notice) set({ notice: 'Hay invitados o mesas que quedaron solo en este navegador: se guardan en tu cuenta cuando publiques con Celebración.' });
  if (draftJson === syncedDraft && upsert.length === 0 && remove.length === 0) { baselineRef = local; return; }
  inFlight = true;
  set({ save: 'saving', error: null });
  writeSent(draftJson);
  try {
    const r = await api('PUT', '/api/wedding', { baseRevision: revision, draft: draftOf(snapshot), guests: { upsert, remove } });
    revision = r.revision;
    syncedDraft = draftJson;
    if (guestsOk) syncedGuests = new Map(local.guests.map(g => [g.id, guestKey(g)]));
    // Respuestas del sitio público que llegaron mientras tanto: se suman (nunca se quita ni se pisa nada local).
    const known = new Set([...sentIds, ...removed, ...syncedGuests.keys()]);
    const arrived = (r.guests as Guest[]).filter(g => !known.has(g.id));
    for (const g of arrived) syncedGuests.set(g.id, guestKey(g));
    if (arrived.length) replace({ ...getState(), guests: [...getState().guests, ...arrived.filter(g => !getState().guests.some(x => x.id === g.id))] });
    baselineRef = getState();
    writeMeta();
    retry = 0;
    const pub = remote.publication;
    // El servidor ya actualizó la página pública si correspondía (`publishedVersion`) o dice qué falta para hacerlo (`publishBlocked`).
    set({ save: 'saved', error: null, publishBlocked: typeof r.publishBlocked === 'string' ? r.publishBlocked : null, ...(r.access ? { access: r.access as Access } : {}), ...(pub && typeof r.pendingChanges === 'boolean' ? { publication: { ...pub, pendingChanges: r.pendingChanges, ...(typeof r.publishedVersion === 'number' ? { version: r.publishedVersion } : {}) } } : {}) });
  } catch (e) {
    if (e instanceof ApiFailure && e.status === 409 && e.code === 'revision_conflict') {
      // Si la revisión nueva del servidor la causó un guardado propio que se cortó (por ejemplo, al recargar), se toma esa revisión y se sigue
      // guardando. Si la causó otro dispositivo, se toma lo último de la cuenta y se sigue, con un aviso chico (sin frenar el guardado).
      const w = await api('GET', '/api/wedding').catch(() => null);
      if (w && (isOwnSave(w) || JSON.stringify(draftOf(w.draft)) === draftJson)) {
        markSynced(w);
        writeMeta();
        rerun = true;
        set({ save: 'saved', error: null });
      } else if (w) {
        adoptServer(w);
        set({ notice: 'Actualizamos con los cambios hechos en otro dispositivo.' });
      } else {
        set({ save: 'error', error: 'network' });
        scheduleSave(BACKOFF[0]!);
      }
    } else if (e instanceof ApiFailure && e.status === 401) {
      frozen = true;
      set({ save: 'error', error: 'session_expired', user: null });
    } else {
      set({ save: 'error', error: e instanceof ApiFailure ? e.code : 'network' });
      const wait = BACKOFF[Math.min(retry++, BACKOFF.length - 1)]!;
      scheduleSave(wait);
    }
  } finally {
    inFlight = false;
    if (rerun) { rerun = false; scheduleSave(0); }
  }
}

/** Reintento manual desde el aviso de error. */
export function retrySave() { retry = 0; scheduleSave(0); }

/** Hay cambios sin confirmar por el servidor (para avisar antes de cerrar la pestaña). */
export const hasUnsaved = () => !!remote.user && (remote.save === 'saving' || remote.save === 'error' || timer !== undefined);

/** Después de un pago: el servidor ya publicó (BR-01, PAY-07). Trae publicación, acceso y URL sin tocar el borrador. */
export async function refreshPublication(): Promise<{ published: boolean }> {
  try {
    const w = await api('GET', '/api/wedding');
    const local = getState();
    replace(adoptPublication({ ...local, ...(w.slug ? { slug: w.slug } : {}) }, w.publication));
    baselineRef = getState();
    set({ access: (w.access as Access | undefined) ?? null, publication: w.publication });
    return { published: !!w.publication && w.publication.status === 'live' };
  } catch { return { published: false }; }
}

export const dismissNotice = () => set({ notice: null });
export const setNotice = (notice: string) => set({ notice });

/* ------------------------------------------------------------------ cuenta y publicación */

export type AuthResult = { ok: true } | { ok: false; code: string };

async function auth(path: 'register' | 'login', email: string, password: string): Promise<AuthResult> {
  try {
    const r = await api<{ user: { email: string } }>('POST', `/api/auth/${path}`, { email, password });
    started = undefined;
    await attach(r.user.email);
    started = Promise.resolve();
    return { ok: true };
  } catch (e) {
    return { ok: false, code: e instanceof ApiFailure ? e.code : 'network' };
  }
}
export const register = (email: string, password: string) => auth('register', email, password);
export const login = (email: string, password: string) => auth('login', email, password);

/** Cambia la clave con la sesión abierta. El servidor exige la clave actual y cierra las demás sesiones; esta sigue abierta. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<AuthResult> {
  try { await api('POST', '/api/auth/password', { currentPassword, newPassword }); return { ok: true }; }
  catch (e) {
    const code = e instanceof ApiFailure ? e.code : 'network';
    return { ok: false, code: code === 'unauthenticated' ? 'session_expired' : code };
  }
}

const authCode = (e: unknown) => { const code = e instanceof ApiFailure ? e.code : 'network'; return code === 'unauthenticated' ? 'session_expired' : code; };

/** Cuántas sesiones abiertas tiene la cuenta además de esta (otros dispositivos o navegadores). */
export async function otherSessions(): Promise<{ ok: true; others: number } | { ok: false; code: string }> {
  try { const r = await api<{ others: number }>('GET', '/api/auth/sessions'); return { ok: true, others: r.others }; }
  catch (e) { return { ok: false, code: authCode(e) }; }
}

/** Cierra las demás sesiones de la cuenta; esta sigue abierta. */
export async function closeOtherSessions(): Promise<{ ok: true; closed: number } | { ok: false; code: string }> {
  try { const r = await api<{ closed: number }>('POST', '/api/auth/sessions/close-others'); return { ok: true, closed: r.closed }; }
  catch (e) { return { ok: false, code: authCode(e) }; }
}

export async function logout(): Promise<void> {
  try { await api('POST', '/api/auth/logout'); } catch { /* si no hay red, la cookie igual vence */ }
  unsub?.(); unsub = undefined; baselineRef = null; frozen = false;
  if (timer !== undefined) { clearTimeout(timer); timer = undefined; }
  try { window.localStorage.removeItem(META_KEY); } catch { /* nada que borrar */ }
  reset();
  started = Promise.resolve();
  set({ settled: true, user: null, save: 'idle', error: null, notice: null, publication: null, payments: null, payout: null, payoutUsd: null, pendingPayout: null });
}

/** Publica de verdad en el servidor lo último guardado. Primero se asegura de que el servidor tenga el borrador actual. */
export async function publishRemote(): Promise<{ ok: true; slug: string } | { ok: false; code: string }> {
  if (!remote.user) return { ok: false, code: 'no_session' };
  try {
    if (timer !== undefined) { clearTimeout(timer); timer = undefined; }
    while (inFlight) await new Promise(r => setTimeout(r, 50));
    await flush();
    if (remote.save === 'error') return { ok: false, code: remote.error ?? 'save_failed' };
    const r = await api<{ slug: string; planId: string; version: number; access?: Access }>('POST', '/api/wedding/publish');
    replace(adoptPublication({ ...getState(), slug: r.slug }, { status: 'live', planId: r.planId, publishedAt: remote.publication?.publishedAt ?? new Date().toISOString() }));
    baselineRef = getState();
    set({ publishBlocked: null, ...(r.access ? { access: r.access } : {}), publication: { status: 'live', planId: r.planId, version: r.version, publishedAt: remote.publication?.publishedAt ?? new Date().toISOString(), pendingChanges: false } });
    scheduleSave(0); // con las operaciones ya habilitadas, sube lo que hubiera quedado solo en este navegador
    return { ok: true, slug: r.slug };
  } catch (e) {
    return { ok: false, code: e instanceof ApiFailure ? e.code : 'network' };
  }
}

export async function unpublishRemote(): Promise<{ ok: true } | { ok: false; code: string }> {
  if (!remote.user) return { ok: true };
  try { await api('POST', '/api/wedding/unpublish'); set({ publication: remote.publication ? { ...remote.publication, status: 'taken_down' } : null }); return { ok: true }; }
  catch (e) { return { ok: false, code: e instanceof ApiFailure ? e.code : 'network' }; }
}

/**
 * Cambia adónde transfieren los invitados: con la clave actual y sobre la versión que se vio (si cambió en otro dispositivo, el servidor lo rechaza).
 * Los invitados lo ven cuando se publican los cambios.
 */
export async function changePayout(data: PayoutData, currentPassword: string, currency: Currency = 'ARS'): Promise<AuthResult> {
  const base = currency === 'USD' ? remote.payoutUsd : remote.payout;
  if (!remote.user || !base) return { ok: false, code: 'session_expired' };
  try {
    const r = await api<{ payout: Payout; payoutUsd: Payout; pendingChanges: boolean | null; publishBlocked?: string }>('POST', '/api/wedding/payout', { ...data, currency, currentPassword, baseVersion: base.version });
    const pub = remote.publication;
    set({ payout: r.payout, payoutUsd: r.payoutUsd, pendingPayout: currency === 'ARS' ? null : remote.pendingPayout, publishBlocked: r.publishBlocked ?? null, ...(pub && typeof r.pendingChanges === 'boolean' ? { publication: { ...pub, pendingChanges: r.pendingChanges } } : {}) });
    replace(withPayoutUsd(withPayout(getState(), r.payout), r.payoutUsd));
    return { ok: true };
  } catch (e) {
    if (e instanceof ApiFailure && e.status === 401) return { ok: false, code: 'session_expired' };
    // Cambiaron en otro dispositivo: se traen los datos vigentes para que la persona los revise y vuelva a guardar (sin recargar la página).
    if (e instanceof ApiFailure && e.code === 'payout_changed') {
      try { const w = await api('GET', '/api/wedding'); replace(adoptPayout(getState(), w.payout as Payout, (w.payoutUsd as Payout | undefined) ?? null)); } catch { /* queda el mensaje */ }
    }
    return { ok: false, code: e instanceof ApiFailure ? e.code : 'network' };
  }
}

/** Mensajes para la persona (nunca el texto crudo del servidor). */
export const ERROR_TEXT: Record<string, string> = {
  backend_unavailable: 'Las cuentas no están disponibles en este momento.',
  network: 'No hay conexión con Weda. Revisá tu internet y probá de nuevo.',
  invalid_credentials: 'El correo o la clave no coinciden.',
  wrong_password: 'La clave actual no es correcta.',
  email_taken: 'Ya existe una cuenta con ese correo. Probá ingresar.',
  account_not_found: 'No hay ninguna cuenta con ese correo. Revisá que esté bien escrito o creá una cuenta.',
  account_suspended: 'Tu cuenta está suspendida. Escribinos a hola@weda.app y lo vemos.',
  not_allowed_as_admin: 'Esto no se puede hacer entrando como la pareja.',
  already_suspended: 'La cuenta ya estaba suspendida.',
  not_suspended: 'La cuenta no estaba suspendida.',
  not_taken_down: 'El sitio no estaba despublicado.',
  not_live: 'El sitio no estaba publicado.',
  same_email: 'Es el mismo correo que ya tiene.',
  cannot_suspend_self: 'No podés suspender tu propia cuenta.',
  cannot_impersonate_self: 'Ya estás en tu propia cuenta.',
  invalid_email: 'Ingresá un correo válido.',
  weak_password: 'Usá 8 o más caracteres, con mayúsculas, minúsculas y un número.',
  too_many_attempts: 'Demasiados intentos. Esperá unos minutos y probá de nuevo.',
  session_expired: 'Tu sesión venció. Ingresá de nuevo para seguir guardando.',
  payment_required: 'Falta el pago del plan para publicar.',
  payments_not_configured: 'El cobro todavía no está disponible.',
  already_paid: 'Ese plan ya está pagado.',
  payment_provider_unavailable: 'Mercado Pago no respondió. Probá de nuevo en unos minutos.',
  refund_ticket_required: 'Escribí el número de trámite.',
  refund_note_required: 'Fuera de los 10 días hay que escribir el motivo de la devolución.',
  order_not_refundable: 'Este pago no se puede devolver: no está pagado o ya se devolvió.',
  refund_not_available: 'Este pago no se hizo con Mercado Pago desde Weda: devolvelo desde Mercado Pago.',
  order_not_found: 'No encontramos ese pago.',
  payments_disabled: 'Los pagos no están activados en este servidor.',
  incomplete: 'Completá los nombres de la pareja para publicar.',
  no_plan: 'Elegí un plan para publicar.',
  payout_required: 'Para publicar tu lista de regalos, cargá la cuenta de cada moneda en «Moneda y cobro».',
  gifts_required: 'Para publicar, elegí al menos un regalo para tu lista.',
  date_required: 'Para publicar, definí la fecha del casamiento.',
  place_required: 'Para publicar, cargá el lugar de la ceremonia o la fiesta.',
  invalid_or_expired_token: 'El enlace venció o ya se usó. Pedí uno nuevo.',
  too_many_requests: 'Hiciste demasiados pedidos seguidos. Esperá un rato y probá de nuevo.',
  invalid_alias: 'El alias tiene entre 6 y 20 caracteres: letras, números, puntos o guiones.',
  invalid_cbu: 'El CBU tiene 22 números.',
  invalid_bank: 'El nombre del banco es demasiado largo.',
  invalid_holder: 'El nombre del titular es demasiado largo.',
  payout_changed: 'Tus datos de cobro se actualizaron desde otro dispositivo. Revisalos y, si hace falta, guardá de nuevo.',
  payout_unchanged: 'Son los mismos datos que ya tenías.',
  invalid_currency: 'Esa moneda no está disponible en esta lista.',
  too_many_changes: 'Ya cambiaste tus datos de cobro 3 veces hoy. Por seguridad, probá de nuevo mañana.',
  feature_requires_plan: 'Esto se habilita al publicar con Celebración.',
  plan_change_pending: 'Por ahora el plan no se puede cambiar después de contratarlo.',
};
export const errorText = (code: string | null) => (code && ERROR_TEXT[code]) || 'Algo salió mal de nuestro lado. Probá de nuevo en un rato.';

/* ------------------------------------------------------------------ pagos (el servidor decide: la interfaz solo pregunta y redirige) */

/** Vuelve a preguntar al servidor si hay cobro configurado y qué plan está pagado. */
export async function refreshPayments(): Promise<void> {
  try { const r = await api<{ payments: boolean; paidPlan: string | null }>('GET', '/api/payments'); set({ payments: { enabled: r.payments, paidPlan: r.paidPlan } }); }
  catch { set({ payments: null }); }
}

/** Empieza el pago de un plan. El monto lo calcula el servidor. Devuelve adónde ir a pagar (o el error). No marca nada como pagado. */
export async function startCheckout(planId: string): Promise<{ ok: true; orderId: string; url: string } | { ok: false; code: string }> {
  try {
    // R2-05 (auditoría, 2026-12-21): igual que publishRemote, esperar el guardado en curso antes de pedir el cobro. Antes, si había un guardado
    // en vuelo, flush() volvía enseguida y el servidor revisaba los pendientes con el borrador viejo («cargá el lugar», aunque ya estaba cargado).
    if (timer !== undefined) { clearTimeout(timer); timer = undefined; }
    while (inFlight) await new Promise(r => setTimeout(r, 50));
    await flush();
    if (remote.save === 'error') return { ok: false, code: remote.error ?? 'save_failed' };
    const r = await api<{ id: string; checkoutUrl: string }>('POST', '/api/checkout', { planId });
    return { ok: true, orderId: r.id, url: r.checkoutUrl };
  } catch (e) { return { ok: false, code: e instanceof ApiFailure ? e.code : 'network' }; }
}

export type OrderStatus = { id: string; planId: string; amount: number; status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded'; paidAt: string | null };
/** Estado real de una orden según el servidor (al volver del proveedor o para retomar un pago interrumpido). */
export async function getOrder(id: string): Promise<{ ok: true; order: OrderStatus } | { ok: false; code: string }> {
  try { return { ok: true, order: await api<OrderStatus>('GET', `/api/orders/${encodeURIComponent(id)}`) }; }
  catch (e) { return { ok: false, code: e instanceof ApiFailure ? e.code : 'network' }; }
}
