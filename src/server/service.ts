// Dominio de Weda en el servidor. TODA la autorización vive acá: cada función que toca datos privados recibe el `userId`
// ya autenticado y filtra por él; ninguna confía en un identificador que venga del cliente. No depende de HTTP (ver api.ts).
import { timingSafeEqual } from 'node:crypto';
import { normalizeName, publicSite, sanitizeDraft, storedDraft, type DraftState } from './draft';
import { norm } from '@/lib/weda/logic';
import type { Db } from './db';
import { ApiError, conflict, forbidden, invalid, notFound, unauthorized } from './errors';
import { newId, newToken, RateLimiter, sha256 } from './security';
import type { Accounts, Authenticated } from './accounts';
import type { ServerConfig } from './config';
import { cleanCbu, emptyState, FREE_AMOUNT_LABEL, isEmail, maskAlias, maskCbu, MAX_AMOUNT, MIN_AMOUNT, slugify, strongPassword, validateAlias, validateCbu } from '@/lib/weda/logic';
import { planById, isPlanId, normalizePlanId, operates, planForOperation, planRank, publishes, type Access, type Operation } from '@/lib/weda/plans';
import { hasPayout } from '@/lib/weda/publish';
import type { Guest, PlanId } from '@/lib/weda/types';
import type { SiteData } from '@/lib/weda/site-model';
import { MARKETING_CONSENT_VERSION } from '@/lib/weda/consent';
import { formatMoney, isCurrency, LIMITS, priceIn, type Currency } from '@/lib/weda/money';
import { isStoredPhone } from '@/lib/weda/phone';
import { layout, sendMail, unsubscribeUrl, verifyUnsubscribe } from './mail';
import { providerFor, signedTestNotification, type Outcome, type VerifiedNotification } from './payments';

/** DP-03 (2026-12-09): días corridos para arrepentirse de la compra de un plan, desde que se confirmó el pago. */
export const REGRET_DAYS = 10;
/** Por qué se devolvió una orden: `regret` dentro de los 10 días, `admin` fuera de plazo con motivo escrito (PAY-10), `provider` hecha desde Mercado Pago. */
export type RefundReason = 'regret' | 'provider' | 'admin';
export type AdminOrder = {
  id: string; planId: string; amount: number; status: string; provider: string | null; providerRef: string | null;
  createdAt: string; paidAt: string | null; refundedAt: string | null; refundReason: RefundReason | null; refundNote: string;
  /** Días corridos desde el pago; null si no se pagó. */
  daysSincePaid: number | null; withinRegret: boolean;
  /** Pagada con el proveedor actual: se puede devolver desde la administración. */
  refundable: boolean;
  /** Se pidió la devolución y el proveedor todavía no la confirmó. */
  refundPending: boolean;
};
import { externalizeImages } from './media';
import { checkSiteAccess, hashSitePassword, siteAccessToken, SITE_PASSWORD_MAX, SITE_PASSWORD_MIN, verifySitePassword } from './site-access';
import type { Files } from './storage';
import { ALLOWED_PROPS, CLIENT_EVENTS, type EventProps, type ServerEvent } from '@/lib/analytics-events';

/** Entre un recordatorio de comprobante y el siguiente, para el mismo aporte. */
const REMINDER_GAP_MS = 24 * 60 * 60 * 1000;

/** Cuánto vale el enlace para cambiar la clave. */
const RESET_TTL_MS = 60 * 60 * 1000;
const MAX_DRAFT_BYTES = 6 * 1024 * 1024;
/** Cambios del destino de cobro: como mucho PAYOUT_MAX_CHANGES por casamiento en PAYOUT_WINDOW_MS (contados en la base). */
const PAYOUT_MAX_CHANGES = 3;
const PAYOUT_WINDOW_MS = 24 * 60 * 60 * 1000;
export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const now = () => new Date().toISOString();
type Row = Record<string, unknown>;

/** Estados de un aporte y quién puede cambiarlos (solo la pareja dueña, desde el panel). Reglas propuestas, pendientes de confirmación comercial. */
export const CONTRIBUTION_TRANSITIONS: Record<string, string[]> = {
  pending_review: ['confirmed', 'rejected'],
  confirmed: ['rejected'],
  rejected: ['pending_review'],
};

export type Session = { userId: string; email: string };
export type Payout = { version: number; alias: string; bank: string; cbu: string; holder: string; changedAt: string | null };
export type GuestInput = { id: string; first: string; last: string; status: Guest['status']; menu: string; groupId: string | null; source: Guest['source'] };

export class Service {
  private loginLimiter = new RateLimiter(8, 15 * 60_000);
  /** Pedidos de recuperación: por correo y por IP, para no usar el formulario para mandar correos en masa. */
  private resetLimiter = new RateLimiter(5, 60 * 60_000);
  private resetIpLimiter = new RateLimiter(20, 60 * 60_000);
  /** Intentos con la clave actual al cambiarla, por cuenta. */
  private changeLimiter = new RateLimiter(8, 15 * 60_000);

  /** Intentos de cambiar el destino de cobro con la clave equivocada, por usuario. */
  private payoutLimiter = new RateLimiter(8, 15 * 60_000);
  /** Búsqueda de casamientos por nombre (LAN-08): 30 por IP cada 10 minutos, para que no se pueda recorrer el listado entero. */
  private searchLimiter = new RateLimiter(30, 10 * 60_000);
  constructor(public db: Db, public cfg: ServerConfig, public files: Files, public accounts: Accounts) {}

  /* ------------------------------------------------------------------ cuentas y sesiones */

  async register(emailRaw: unknown, password: unknown): Promise<{ user: Session; token: string }> {
    const email = typeof emailRaw === 'string' ? emailRaw.trim().toLowerCase() : '';
    if (!isEmail(email) || email.length > 200) throw invalid('invalid_email');
    if (typeof password !== 'string' || !strongPassword(password) || password.length > 200) throw invalid('weak_password');
    const r = await this.accounts.create(email, password);
    await this.track('signup_completed');
    return { user: { userId: r.userId, email: r.email }, token: r.token };
  }

  async login(emailRaw: unknown, password: unknown, ipKey = ''): Promise<{ user: Session; token: string }> {
    const email = typeof emailRaw === 'string' ? emailRaw.trim().toLowerCase() : '';
    if (!email || typeof password !== 'string') throw invalid('invalid_credentials');
    if (!this.loginLimiter.take(`${email}|${ipKey}`)) throw new ApiError(429, 'too_many_attempts');
    // ADM-01: una cuenta suspendida no entra, y se le dice por qué (el registro ya revela si un correo existe).
    const known = await this.accounts.idByEmail(email);
    if (known && (await this.isSuspended(known))) throw new ApiError(403, 'account_suspended');
    const r = await this.accounts.signIn(email, password);
    if (!r) throw new ApiError(401, 'invalid_credentials');
    this.loginLimiter.reset(`${email}|${ipKey}`);
    return { user: { userId: r.userId, email: r.email }, token: r.token };
  }

  /** La sesión de la cookie. `token` puede ser uno nuevo (se renovó): el que llama reescribe la cookie si `renewed`. */
  async authenticate(token: string | undefined): Promise<Authenticated | null> {
    const a = token ? await this.accounts.session(token) : null;
    // ADM-01: si quedara abierta alguna sesión de una cuenta suspendida, no vale.
    return a && (await this.isSuspended(a.userId)) ? null : a;
  }

  /** ADM-01: la cuenta está suspendida por la administración. */
  async isSuspended(userId: string): Promise<boolean> {
    return !!(await this.db.get('SELECT 1 FROM account_suspensions WHERE user_id::text = ?', userId));
  }

  async sessionFromToken(token: string | undefined): Promise<Session | null> {
    const a = await this.authenticate(token);
    return a ? { userId: a.userId, email: a.email } : null;
  }

  /* ------------------------------------------------------------------ embudo */

  /** Registra un evento del embudo. Nunca falla hacia afuera: medir no puede romper un registro, un pago ni una publicación. */
  private async track(name: ServerEvent | string, props: EventProps = {}, source: 'server' | 'client' = 'server') {
    try {
      const clean = Object.fromEntries(Object.entries(props).filter(([k, v]) => (ALLOWED_PROPS as readonly string[]).includes(k) && ['string', 'number', 'boolean'].includes(typeof v) && String(v).length <= 40));
      (await this.db.run('INSERT INTO funnel_events (name,source,props,at) VALUES (?,?,?,?)', name, source, JSON.stringify(clean), now()));
    } catch (e) { console.error('No se pudo registrar el evento:', e); }
  }

  /** Eventos que manda el navegador: solo los de la lista del cliente (nunca «pago confirmado» ni otro que pruebe algo). */
  async recordClientEvent(nameRaw: unknown, propsRaw: unknown) {
    if (typeof nameRaw !== 'string' || !(CLIENT_EVENTS as readonly string[]).includes(nameRaw)) throw invalid('unknown_event');
    (await this.track(nameRaw, (propsRaw && typeof propsRaw === 'object' ? propsRaw : {}) as EventProps, 'client'));
    return { ok: true };
  }

  /* ------------------------------------------------------------------ recuperar la clave */

  /** Pide el enlace para cambiar la clave. Si no hay cuenta con ese correo responde 404 `account_not_found` y no manda nada (pedido de la dueña,
   *  2026-11-20; el registro ya revelaba si un correo existe). El límite por correo y por conexión sigue frenando las pruebas en masa. */
  async requestPasswordReset(emailRaw: unknown, ipKey = ''): Promise<{ ok: true }> {
    const email = typeof emailRaw === 'string' ? emailRaw.trim().toLowerCase() : '';
    if (!isEmail(email) || email.length > 200) throw invalid('invalid_email');
    if (!this.resetLimiter.take(email) || !this.resetIpLimiter.take(ipKey)) throw new ApiError(429, 'too_many_requests');
    const userId = await this.accounts.idByEmail(email);
    if (!userId) throw notFound('account_not_found');
    const user = { id: userId };
    const token = newToken();
    const created = new Date();
    const expires = new Date(created.getTime() + RESET_TTL_MS);
    await this.db.tx('weda', async () => {
      // Un enlace nuevo anula los anteriores sin usar.
      (await this.db.run('UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL', created.toISOString(), user['id'] as string));
      (await this.db.run('INSERT INTO password_resets (id,user_id,token_hash,created_at,expires_at,used_at) VALUES (?,?,?,?,?,NULL)', newId('rst'), user['id'] as string, sha256(token), created.toISOString(), expires.toISOString()));
    });
    const url = `${this.cfg.publicUrl}/clave/nueva?token=${encodeURIComponent(token)}`;
    const body = layout({
      title: 'Cambiá tu clave de Weda',
      paragraphs: ['Pediste cambiar la clave de tu cuenta. El enlace vale por una hora y sirve una sola vez.', 'Si no lo pediste, ignorá este correo: tu clave sigue igual.'],
      button: { label: 'Elegir una clave nueva', url },
    });
    // Sin esperar el envío: la respuesta no depende de cuánto tarde el proveedor de correo.
    void sendMail(this.db, this.cfg, 'password_reset', { to: email, subject: 'Cambiá tu clave de Weda', ...body }, user['id'] as string);
    return { ok: true };
  }

  /** Cambia la clave con el token del enlace. Token de un solo uso y con vencimiento; al usarlo se cierran todas las sesiones de la cuenta. */
  async resetPassword(tokenRaw: unknown, password: unknown): Promise<{ ok: true }> {
    if (typeof tokenRaw !== 'string' || tokenRaw.length < 20 || tokenRaw.length > 200) throw invalid('invalid_or_expired_token');
    if (typeof password !== 'string' || !strongPassword(password) || password.length > 200) throw invalid('weak_password');
    const row = (await this.db.get('SELECT id, user_id, expires_at, used_at FROM password_resets WHERE token_hash = ?', sha256(tokenRaw))) as Row | undefined;
    if (!row || row['used_at'] || Date.parse(row['expires_at'] as string) <= Date.now()) throw invalid('invalid_or_expired_token');
    await this.db.tx(row['user_id'] as string, async () => {
      // Se vuelve a verificar dentro de la transacción: dos envíos simultáneos con el mismo token no pasan los dos.
      const still = (await this.db.get('SELECT used_at FROM password_resets WHERE id = ?', row['id'] as string)) as Row | undefined;
      if (!still || still['used_at']) throw invalid('invalid_or_expired_token');
      await this.db.run('UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL', now(), row['user_id'] as string);
      // Cambia la clave y cierra todas las sesiones de la cuenta.
      await this.accounts.setPassword(row['user_id'] as string, password);
    });
    return { ok: true };
  }

  /**
   * Cambia la clave desde el perfil (con sesión). Exige la clave actual: una sesión robada sola no alcanza para quedarse con la cuenta.
   * Cierra las demás sesiones (sigue abierta la de quien la cambió) y anula los enlaces de recuperación pendientes.
   */
  async changePassword(token: string | undefined, current: unknown, next: unknown): Promise<{ ok: true; token: string | null }> {
    const s = this.requireSession(await this.sessionFromToken(token));
    if (typeof current !== 'string' || !current) throw invalid('wrong_password');
    if (typeof next !== 'string' || !strongPassword(next) || next.length > 200) throw invalid('weak_password');
    if (!this.changeLimiter.take(s.userId)) throw new ApiError(429, 'too_many_attempts');
    if (!(await this.accounts.checkPassword(s.userId, s.email, current))) throw invalid('wrong_password');
    this.changeLimiter.reset(s.userId);
    const kept = await this.db.tx(s.userId, async () => {
      // Cierra las demás sesiones (sigue abierta la de quien la cambió) y anula los enlaces de recuperación pendientes.
      const t = await this.accounts.setPassword(s.userId, next, { token: token!, email: s.email });
      await this.db.run('UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL', now(), s.userId);
      return t;
    });
    return { ok: true, token: kept };
  }

  /** Cuántas sesiones vigentes tiene la cuenta además de esta. Sin ids ni tokens: solo el número. */
  async otherSessions(token: string | undefined): Promise<{ others: number }> {
    const s = this.requireSession(await this.sessionFromToken(token));
    return { others: await this.accounts.countOthers(s.userId, token!) };
  }

  /** Cierra las demás sesiones de la cuenta (otros dispositivos o navegadores); esta sigue abierta. */
  async closeOtherSessions(token: string | undefined): Promise<{ closed: number }> {
    const s = this.requireSession(await this.sessionFromToken(token));
    return { closed: await this.accounts.closeOthers(s.userId, token!) };
  }

  async logout(token: string | undefined) {
    if (token) await this.accounts.signOut(token);
  }

  /* ------------------------------------------------------------------ casamiento (privado) */

  private async weddingOf(userId: string): Promise<Row | undefined> {
    return (await this.db.get('SELECT * FROM weddings WHERE owner_id = ?', userId)) as Row | undefined;
  }

  private async ensureWedding(userId: string): Promise<Row> {
    const existing = (await this.weddingOf(userId));
    if (existing) return existing;
    const t = now();
    const draft = JSON.stringify(sanitizeDraft(emptyState()));
    (await this.db.run('INSERT INTO weddings (id,owner_id,draft,revision,created_at,updated_at) VALUES (?,?,?,?,?,?)', newId('wed'), userId, draft, 1, t, t));
    return (await this.weddingOf(userId))!;
  }

  private async guestsOf(weddingId: string): Promise<Guest[]> {
    const rows = (await this.db.all('SELECT * FROM guests WHERE wedding_id = ? ORDER BY created_at, id', weddingId)) as Row[];
    return rows.map(r => ({ id: r['id'] as string, first: r['first'] as string, last: r['last'] as string, status: r['status'] as Guest['status'], menu: r['menu'] as string, groupId: (r['group_id'] as string | null) ?? null, source: r['source'] as Guest['source'] }));
  }

  /** Lo que el panel necesita para trabajar: borrador, invitados, estado de publicación y órdenes. Solo del dueño. */
  async getWedding(userId: string) {
    const w = (await this.ensureWedding(userId));
    const wid = w['id'] as string;
    const pub = (await this.db.get('SELECT status, plan_id, version, published_at, updated_at, expires_at FROM publications WHERE wedding_id = ?', wid)) as Row | undefined;
    return {
      id: wid,
      revision: w['revision'] as number,
      slug: (w['slug'] as string | null) ?? null,
      draft: (await this.withPayout(storedDraft(w['draft'] as string), wid)),
      guests: (await this.guestsOf(wid)),
      publication: pub ? { status: pub['status'] as string, planId: pub['plan_id'] as string, version: pub['version'] as number, publishedAt: pub['published_at'] as string, pendingChanges: (await this.pendingChanges(w)) } : null,
      payout: (await this.activePayout(wid)),
      payoutUsd: (await this.activePayout(wid, 'USD')),
      access: (await this.access(wid)),
    };
  }

  /**
   * ¿Publicar ahora cambiaría la página pública? Arma el snapshot como lo haría `publish` y lo compara con el publicado.
   * Solo cuenta lo que ve un invitado: invitados, datos de cobro sin mostrar o secciones que el plan no incluye no generan aviso. null sin publicación.
   */
  private async pendingChanges(w: Row): Promise<boolean | null> {
    const wid = w['id'] as string;
    const slug = w['slug'] as string | null;
    const pub = (await this.db.get('SELECT plan_id, snapshot FROM publications WHERE wedding_id = ?', wid)) as Row | undefined;
    if (!pub || !slug) return null;
    // Con el destino de cobro vigente, como lo publicaría `publish`: cambiar el alias (con clave) enciende el aviso; un alias que viaje en el borrador no.
    const draft = (await this.withPayout(storedDraft(w['draft'] as string), wid));
    let planId = pub['plan_id'] as PlanId;
    try { planId = (await this.entitledPlan(wid, draft.planId)); } catch { /* sin plan o sin pago: publicar fallaría; se compara con el plan publicado */ }
    return JSON.stringify(publicSite(draft, planId, slug)) !== (pub['snapshot'] as string);
  }

  /**
   * Guarda el borrador. `baseRevision` es la revisión que el cliente vio: si otra pestaña/dispositivo guardó antes, responde 409 y no pisa nada.
   * Los invitados se actualizan por operaciones (no por lista completa) para no borrar respuestas que llegaron desde el sitio público mientras tanto.
   */
  async saveWedding(userId: string, input: { baseRevision: unknown; draft: unknown; guests?: { upsert?: unknown; remove?: unknown } }) {
    if (typeof input.baseRevision !== 'number' || !Number.isInteger(input.baseRevision)) throw invalid('invalid_revision');
    const serialized = JSON.stringify(input.draft ?? null);
    if (serialized.length > MAX_DRAFT_BYTES) throw new ApiError(413, 'draft_too_large');
    // Fotos embebidas → archivos (media.ts, storage.ts). Va antes de la transacción: subir archivos no debe retener el candado de la base.
    const { value: draft, uploads } = externalizeImages(sanitizeDraft(input.draft));
    for (const u of uploads) await this.files.putMedia(u.name, u.bytes, u.mime);
    // Un mismo id dos veces en un pedido: gana el último (como cuando se guardaba de a uno). Postgres no deja tocar la misma fila dos veces en un lote.
    const upserts = [...new Map(parseGuestInputs(input.guests?.upsert).map(g => [g.id, g] as const)).values()];
    const removes = Array.isArray(input.guests?.remove) ? (input.guests!.remove as unknown[]).filter((x): x is string => typeof x === 'string' && x.length <= 80).slice(0, 5000) : [];
    let savedWid = '';
    const res = await this.db.tx('weda', async () => {
      const w = (await this.ensureWedding(userId));
      const wid = w['id'] as string;
      if (w['revision'] !== input.baseRevision) throw new ApiError(409, 'revision_conflict', String(w['revision']));
      // BR-62: el contenido se guarda siempre; las operaciones de gestión (invitados, mesas) solo con el plan publicado y vigente. Todo o nada.
      if (upserts.length > 0 || removes.length > 0) (await this.assertOperates(wid, 'guests'));
      const before = sanitizeDraft(JSON.parse(w['draft'] as string));
      if (JSON.stringify(draft.groups) !== JSON.stringify(before.groups)) (await this.assertOperates(wid, 'groups'));
      const t = now();
      const next = (w['revision'] as number) + 1;
      // El destino de cobro que mande el cliente se descarta: solo cambia por changePayout (con clave).
      (await this.db.run('UPDATE weddings SET draft = ?, revision = ?, updated_at = ? WHERE id = ?', JSON.stringify((await this.withPayout(draft, wid))), next, t, wid));
      // Invitados en lotes (auditoría 2026-12-04): antes eran dos consultas por invitado contra la base remota.
      // 1) Ningún id puede ser de otro casamiento. 2) Alta o cambio en una sola sentencia por lote (ON CONFLICT no toca created_at).
      for (const part of chunks(upserts, GUEST_BATCH)) {
        const taken = (await this.db.get(`SELECT id FROM guests WHERE id IN (${part.map(() => '?').join(',')}) AND wedding_id <> ? LIMIT 1`, ...part.map(g => g.id), wid)) as Row | undefined;
        if (taken) throw conflict('guest_id_in_use'); // nunca se toca un invitado de otro casamiento
        const params = part.flatMap(g => [g.id, wid, g.first, g.last, normalizeName(g.first, g.last), g.status, g.menu, g.groupId, g.source, t, t]);
        (await this.db.run(`INSERT INTO guests (id,wedding_id,first,last,name_key,status,menu,group_id,source,created_at,updated_at) VALUES ${part.map(() => '(?,?,?,?,?,?,?,?,?,?,?)').join(',')}
          ON CONFLICT (id) DO UPDATE SET first=EXCLUDED.first, last=EXCLUDED.last, name_key=EXCLUDED.name_key, status=EXCLUDED.status, menu=EXCLUDED.menu,
            group_id=EXCLUDED.group_id, source=EXCLUDED.source, updated_at=EXCLUDED.updated_at WHERE guests.wedding_id = EXCLUDED.wedding_id`, ...params));
      }
      for (const part of chunks(removes, GUEST_BATCH)) (await this.db.run(`DELETE FROM guests WHERE wedding_id = ? AND id IN (${part.map(() => '?').join(',')})`, wid, ...part));
      savedWid = wid;
      return { revision: next, guests: (await this.guestsOf(wid)), pendingChanges: (await this.pendingChanges({ ...w, draft: JSON.stringify(draft) })), access: (await this.access(wid)) };
    });
    return this.autoUpdatePublished(savedWid, res);
  }

  /**
   * Actualización automática de lo publicado (decisión de la dueña, 2026-12-18; reemplaza el botón «Actualizar mi sitio»): si la página está en
   * línea y lo guardado cambia lo que ve un invitado, se vuelve a publicar en el momento, con las mismas reglas que publicar a mano.
   * Si falta algo obligatorio (por ejemplo el lugar), la página pública queda como estaba y se informa qué falta (`publishBlocked`).
   * Nunca hace fallar el guardado. Una página dada de baja no se vuelve a publicar sola.
   */
  private async autoUpdatePublished<T extends { pendingChanges: boolean | null; access: unknown }>(wid: string, res: T): Promise<T & { publishBlocked?: string; publishedVersion?: number }> {
    if (!wid || res.pendingChanges !== true) return res;
    const pub = (await this.db.get('SELECT status FROM publications WHERE wedding_id = ?', wid)) as Row | undefined;
    if (pub?.['status'] !== 'live') return res;
    try {
      const p = await this.publishWedding(wid, { requirePayout: true, auto: true });
      return { ...res, pendingChanges: false, access: p.access, publishedVersion: p.version };
    } catch (e) {
      return { ...res, publishBlocked: e instanceof ApiError ? e.code : 'publish_failed' };
    }
  }

  /* ------------------------------------------------------------------ destino de cobro (GIFT-14, BR-30) */

  /** Destino vigente de una moneda: su versión más alta en `payout_methods` (GIFT-10 v2, D4). Versión 0 = todavía no se cargó ninguno. */
  private async activePayout(wid: string, currency: Currency = 'ARS'): Promise<Payout> {
    const r = (await this.db.get('SELECT version, alias, bank, cbu, holder, created_at FROM payout_methods WHERE wedding_id = ? AND currency = ? ORDER BY version DESC LIMIT 1', wid, currency)) as Row | undefined;
    return r
      ? { version: r['version'] as number, alias: r['alias'] as string, bank: r['bank'] as string, cbu: r['cbu'] as string, holder: (r['holder'] as string | undefined) ?? '', changedAt: r['created_at'] as string }
      : { version: 0, alias: '', bank: '', cbu: '', holder: '', changedAt: null };
  }

  /** El borrador siempre lleva el destino vigente: así lo leen el panel, la publicación y el snapshot, y ningún guardado lo reescribe. */
  private async withPayout(draft: DraftState, wid: string): Promise<DraftState> {
    const p = (await this.activePayout(wid));
    const u = (await this.activePayout(wid, 'USD'));
    return { ...draft, gifts: { ...draft.gifts, alias: p.alias, bank: p.bank, cbu: p.cbu, holder: p.holder, usd: u.version ? { alias: u.alias, bank: u.bank, cbu: u.cbu, holder: u.holder } : undefined } };
  }

  /**
   * Cambia adónde transfieren los invitados. Solo el dueño, sobre la versión que vio (`baseVersion`) y con un límite de cambios por día.
   * La clave se pide para CAMBIAR datos ya cargados (`baseVersion` > 0); la primera carga no la pide (decisión de la dueña, 2026-11-06: era fricción sin
   * protección real, porque no hay nada que desviar). Si alguien manda `baseVersion` 0 cuando ya había datos, la verificación de versión lo rechaza.
   * Nunca edita una versión: agrega la siguiente. Avisa por correo al dueño (con los datos enmascarados), también en la primera carga.
   * Los invitados lo ven recién al publicar los cambios (la página pública es una copia).
   */
  async changePayout(s: Session, input: Row): Promise<{ payout: Payout; payoutUsd: Payout; pendingChanges: boolean | null; publishBlocked?: string }> {
    const next = parsePayout(input);
    // GIFT-10 v2 (D4): cada moneda tiene su cuenta, con sus versiones; la clave, el límite diario y el aviso valen igual para las dos.
    const currency: Currency = input['currency'] === undefined ? 'ARS' : isCurrency(input['currency']) ? input['currency'] : (() => { throw invalid('invalid_currency'); })();
    const password = typeof input['currentPassword'] === 'string' ? input['currentPassword'] : '';
    const baseVersion = input['baseVersion'];
    if (typeof baseVersion !== 'number' || !Number.isInteger(baseVersion)) throw invalid('invalid_version');
    const isChange = baseVersion > 0;
    if (isChange && !password) throw invalid('wrong_password');
    if (!this.payoutLimiter.take(s.userId)) throw new ApiError(429, 'too_many_attempts');
    if (isChange && !(await this.accounts.checkPassword(s.userId, s.email, password))) throw invalid('wrong_password');
    const prev = await this.db.tx('weda', async () => {
      const wid = (await this.ensureWedding(s.userId))['id'] as string;
      const cur = (await this.activePayout(wid, currency));
      if (cur.version !== baseVersion) throw conflict('payout_changed', String(cur.version));
      if (cur.alias === next.alias && cur.bank === next.bank && cur.cbu === next.cbu && cur.holder === next.holder) throw invalid('payout_unchanged');
      const since = new Date(Date.now() - PAYOUT_WINDOW_MS).toISOString();
      const recent = (await this.db.get("SELECT COUNT(*) AS n FROM payout_methods WHERE wedding_id = ? AND source = 'owner' AND created_at > ?", wid, since)) as Row;
      if (Number(recent['n']) >= PAYOUT_MAX_CHANGES) throw new ApiError(429, 'too_many_changes');
      const top = (await this.db.get('SELECT MAX(version) AS v FROM payout_methods WHERE wedding_id = ?', wid)) as Row | undefined;
      (await this.db.run("INSERT INTO payout_methods (id,wedding_id,version,alias,bank,cbu,holder,created_by,created_at,source,currency) VALUES (?,?,?,?,?,?,?,?,?,'owner',?)", newId('pay'), wid, Number(top?.['v'] ?? 0) + 1, next.alias, next.bank, next.cbu, next.holder, s.userId, now(), currency));
      return cur;
    });
    this.payoutLimiter.reset(s.userId);
    void this.mailPayoutChanged(s.email, prev, next, currency);
    const w = (await this.ensureWedding(s.userId));
    // La cuenta nueva llega sola a la página publicada, como cualquier otro cambio (2026-12-18).
    const res = { payout: (await this.activePayout(w['id'] as string)), payoutUsd: (await this.activePayout(w['id'] as string, 'USD')), pendingChanges: (await this.pendingChanges(w)), access: null as unknown };
    const { access: _a, ...out } = await this.autoUpdatePublished(w['id'] as string, res);
    return out;
  }

  private mailPayoutChanged(to: string, prev: Payout, next: { alias: string; bank: string; cbu: string; holder: string }, currency: Currency) {
    const which = currency === 'USD' ? 'tu cuenta en dólares' : 'tu cuenta en pesos';
    const show = (p: { alias: string; bank: string; cbu: string; holder: string }) => [`Alias: ${p.alias ? maskAlias(p.alias) : 'sin alias'}`, ...(p.cbu ? [`CBU: ${maskCbu(p.cbu)}`] : []), ...(p.bank ? [`Banco: ${p.bank}`] : []), ...(p.holder ? [`Titular: ${p.holder}`] : [])].join(' · ');
    const body = layout({
      title: prev.version ? 'Cambiaron tus datos de cobro' : 'Cargaste tus datos de cobro',
      paragraphs: [
        `${prev.version ? 'Se cambió' : 'Se cargó'} ${which}: adónde transfieren tus invitados los regalos, desde tu cuenta de Weda.`,
        ...(prev.version ? [`Antes: ${show(prev)}`] : []),
        `${prev.version ? 'Ahora' : 'Datos'}: ${show(next)}`,
        'Tus invitados lo van a ver cuando actualices tu página.',
        'Si no fuiste vos, cambiá tu clave ahora y escribinos a hola@weda.app.',
      ],
      button: { label: 'Cambiar mi clave', url: `${this.cfg.publicUrl}/clave` },
    });
    return sendMail(this.db, this.cfg, 'payout_changed', { to, subject: prev.version ? 'Cambiaron tus datos de cobro en Weda' : 'Cargaste tus datos de cobro en Weda', ...body });
  }

  /* ------------------------------------------------------------------ publicación */

  /**
   * Estado de la celebración (PAY-07, BR-62 a BR-65, DP-25). Se calcula, no se guarda, y nunca sale del navegador.
   * - `active`: publicada (con la compuerta de pago, con una orden pagada de ese plan). Sin vencimiento: sigue activa indefinidamente (BR-65).
   *   Bajar la página no la cierra (PAY-01, supuesto S-1).
   * - `paid_unpublished`: pago confirmado y publicación pendiente o fallida; se reintenta sin cobrar. No opera.
   * - `draft`: todavía sin plan contratado. Se arma sin límite de tiempo (sin período de prueba ni pausa desde el 2026-12-09, decisión de la dueña).
   * Sin compuerta (desarrollo y pruebas, IC-17) la publicación alcanza para `active`. El plan del borrador nunca cuenta.
   */
  private async access(wid: string): Promise<Access> {
    const paid = ((await this.db.all("SELECT plan_id FROM orders WHERE wedding_id = ? AND status = 'paid'", wid)) as Row[]).map(r => normalizePlanId(r['plan_id'] as PlanId));
    const pub = (await this.db.get('SELECT plan_id FROM publications WHERE wedding_id = ?', wid)) as Row | undefined;
    const plan = pub ? normalizePlanId(pub['plan_id'] as PlanId) : null;
    // Publicado sin una orden pagada de su plan (por ejemplo, antes de encender la compuerta): no opera.
    if (plan && (!this.cfg.requirePaidOrder || paid.includes(plan))) return { state: 'active', plan };
    if (paid.length) return { state: 'paid_unpublished', plan: null };
    return { state: 'draft', plan: null };
  }

  /** Rechaza la operación si el plan publicado no la incluye (403). Las lecturas no pasan por acá. Sin vencimiento posterior a publicar (BR-65). */
  private async assertOperates(wid: string, op: Operation) {
    const a = (await this.access(wid));
    if (!operates(a, op)) throw new ApiError(403, 'feature_requires_plan', `${op}:${planForOperation(op)?.id ?? ''}`);
  }

  /** Plan con el que se publica: el que el servidor puede respaldar. Con `requirePaidOrder`, el de la orden pagada; si no, el elegido en el borrador. */
  private async entitledPlan(wid: string, draftPlan: PlanId | null): Promise<PlanId> {
    if (this.cfg.requirePaidOrder) {
      const paid = (await this.db.all("SELECT plan_id FROM orders WHERE wedding_id = ? AND status = 'paid'", wid)) as Row[];
      const best = paid.map(r => planById(r['plan_id'] as PlanId)).filter(Boolean).sort((a, b) => planRank(b!.id) - planRank(a!.id))[0];
      if (!best) throw new ApiError(402, 'payment_required');
      return best.id;
    }
    if (!draftPlan) throw conflict('no_plan');
    return draftPlan;
  }

  async publish(userId: string) {
    return (await this.publishWedding((await this.ensureWedding(userId))['id'] as string, { requirePayout: true }));
  }

  /**
   * Lo mínimo para publicar, con cualquier plan (los tres pasos van en orden; decisión de la dueña, 2026-12-07): la lista de regalos (al menos un
   * regalo y la cuenta de cada moneda que muestra, 2026-11-29: si no, los invitados no sabrían a dónde transferir) y lo mínimo del sitio (la fecha y
   * el lugar de al menos un momento). Se exige al publicar y antes de cobrar el plan; no al confirmarse un pago (ese ya se cobró y se publica igual).
   * Es la misma regla que muestra el panel (`publishSummary().blockers`).
   */
  private async assertPublishReady(wid: string, draft?: DraftState) {
    const d = draft ?? (await this.withPayout(storedDraft(((await this.db.get('SELECT draft FROM weddings WHERE id = ?', wid)) as Row)['draft'] as string), wid));
    if (!(d.gifts?.items?.length > 0)) throw conflict('gifts_required');
    if (!hasPayout(d)) throw conflict('payout_required');
    if (!d.date) throw conflict('date_required');
    // Misma regla que `eventComplete` (journey.ts), tolerante con borradores viejos a los que les falte algún campo.
    const txt = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
    if (!(d.site?.events ?? []).some(e => !!e?.enabled && txt(e.title) !== '' && (txt(e.name) !== '' || txt(e.address) !== ''))) throw conflict('place_required');
  }

  /**
   * Publica (o publica los cambios de) una celebración. La usan la pareja y, al confirmarse un pago, el propio servidor (BR-01: contratar y publicar
   * son un único momento). Todo o nada: si falla, no escribe y se puede reintentar sin volver a cobrar (DP-25).
   */
  private async publishWedding(wid: string, opts: { requirePayout?: boolean; auto?: boolean } = {}) {
    return this.db.tx('weda', async () => {
      const w = (await this.db.get('SELECT * FROM weddings WHERE id = ?', wid)) as Row;
      const draft = (await this.withPayout(storedDraft(w['draft'] as string), wid));
      if (!draft.couple.first.trim() || !draft.couple.second.trim()) throw conflict('incomplete', 'couple_names');
      const planId = (await this.entitledPlan(wid, draft.planId));
      if (opts.requirePayout) (await this.assertPublishReady(wid, draft));
      let slug = w['slug'] as string | null;
      if (!slug) {
        const base = slugify(draft.couple.first, draft.couple.second) || 'casamiento';
        // Una sola consulta con todos los slugs de esa familia (antes era una consulta por intento: con nombres repetidos, publicar por
        // primera vez tardaba muchos segundos). Mismo resultado: el primero libre entre base, base-2, base-3…
        const taken = new Set(((await this.db.all('SELECT slug FROM weddings WHERE slug = ? OR slug LIKE ?', base, `${base}-%`)) as Row[]).map(r => r['slug'] as string));
        slug = base;
        for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
        (await this.db.run('UPDATE weddings SET slug = ? WHERE id = ?', slug, wid));
      }
      const snapshot = publicSite(draft, planId, slug);
      const t = now();
      const prev = (await this.db.get('SELECT plan_id, version FROM publications WHERE wedding_id = ?', wid)) as Row | undefined;
      // F8 (D-05): mientras DP-23 siga pendiente, una página publicada no cambia de plan.
      if (prev && normalizePlanId(prev['plan_id'] as PlanId) !== normalizePlanId(planId)) throw conflict('plan_change_pending');
      // Sin vencimiento (BR-65): publicar cambios, bajar y volver a publicar no tienen fecha límite. `expires_at` queda como historia (migración 8).
      if (prev) (await this.db.run("UPDATE publications SET status='live', plan_id=?, snapshot=?, version=?, updated_at=? WHERE wedding_id=?", planId, JSON.stringify(snapshot), (prev['version'] as number) + 1, t, wid));
      else (await this.db.run("INSERT INTO publications (wedding_id,status,plan_id,snapshot,version,published_at,updated_at,expires_at) VALUES (?,?,?,?,?,?,?,NULL)", wid, 'live', planId, JSON.stringify(snapshot), 1, t, t));
      // El plan publicado pasa a ser el del borrador (F-P1): una sola fuente para lo que se muestra como incluido. No cambia la revisión.
      (await this.db.run("UPDATE weddings SET draft = jsonb_set(draft::jsonb, '{planId}', to_jsonb(?::text))::text WHERE id = ?", planId, wid));
      if (!opts.auto) (await this.track('publication_completed', { plan_id: planId, is_republish: !!prev })); // la actualización automática no cuenta como publicación
      return { slug, planId, version: ((prev?.['version'] as number | undefined) ?? 0) + 1, access: (await this.access(wid)) };
    });
  }

  /**
   * ADM-01: vuelve a poner en línea la última versión publicada, sin publicar los cambios del borrador (la administración no publica por la pareja).
   */
  async restorePublication(userId: string) {
    const w = (await this.weddingOf(userId));
    if (!w) throw notFound();
    const r = (await this.db.run("UPDATE publications SET status='live', updated_at=? WHERE wedding_id=? AND status='taken_down'", now(), w['id'] as string));
    if (Number(r.changes) === 0) throw conflict('not_taken_down');
  }

  async unpublish(userId: string) {
    const w = (await this.weddingOf(userId));
    if (!w) throw notFound();
    const r = (await this.db.run("UPDATE publications SET status='taken_down', updated_at=? WHERE wedding_id=? AND status='live'", now(), w['id'] as string));
    if (Number(r.changes) === 0) throw conflict('not_live');
  }

  /* ------------------------------------------------------------------ sitio público (sin sesión) */

  private async livePublication(slug: string): Promise<{ wid: string; snapshot: SiteData; status: string; pwHash: string | null; pwVersion: number }> {
    const row = (await this.db.get('SELECT w.id AS wid, w.site_password_hash AS pw_hash, w.site_password_version AS pw_version, p.snapshot AS snapshot, p.status AS status FROM weddings w JOIN publications p ON p.wedding_id = w.id WHERE w.slug = ?', slug)) as Row | undefined;
    if (!row) throw notFound('site_not_found');
    if (row['status'] !== 'live') throw new ApiError(410, 'site_unpublished');
    // ADM-01: el sitio de una cuenta suspendida no se ve, pero sigue publicado (reactivar lo devuelve tal cual).
    if ((await this.db.get('SELECT 1 FROM account_suspensions s JOIN weddings w ON w.owner_id = s.user_id WHERE w.id = ?', row['wid'] as string))) throw new ApiError(410, 'site_unavailable');
    // Sin vencimiento (BR-65): la página, las confirmaciones y los regalos siguen activos mientras esté publicada.
    return { wid: row['wid'] as string, snapshot: JSON.parse(row['snapshot'] as string) as SiteData, status: 'live', pwHash: (row['pw_hash'] as string | null) ?? null, pwVersion: Number(row['pw_version'] ?? 0) };
  }

  /* ------------------------------------------------------------------ SITE-09 · contraseña del sitio */

  /** ¿El invitado puede ver este sitio? Abierto (sin contraseña) o con un token vigente para la versión actual. */
  private canSee(p: { wid: string; pwHash: string | null; pwVersion: number }, access: string | undefined): boolean {
    return !p.pwHash || checkSiteAccess(this.cfg.secret, p.wid, p.pwVersion, access);
  }

  /** Las escrituras públicas de un sitio cerrado exigen haber entrado con la contraseña. */
  private async openPublication(slug: string, access: string | undefined) {
    const p = (await this.livePublication(slug));
    if (!this.canSee(p, access)) throw new ApiError(401, 'site_locked');
    return p;
  }

  /** Entrar con la contraseña. Devuelve el token para la cookie; el error es siempre el mismo. */
  async unlockSite(slug: string, raw: unknown): Promise<{ token: string }> {
    const p = (await this.livePublication(slug));
    if (!p.pwHash) return { token: siteAccessToken(this.cfg.secret, p.wid, p.pwVersion) };
    // Mismo recorte que al guardarla: un espacio de más al final no la vuelve incorrecta.
    const pw = typeof raw === 'string' ? raw.slice(0, SITE_PASSWORD_MAX * 4).trim() : '';
    if (!pw || !(await verifySitePassword(pw, p.pwHash))) throw new ApiError(401, 'wrong_site_password');
    return { token: siteAccessToken(this.cfg.secret, p.wid, p.pwVersion) };
  }

  /** ¿El sitio pide contraseña? Nunca devuelve la contraseña ni su hash. */
  async getSitePassword(userId: string): Promise<{ sitePassword: boolean }> {
    const w = (await this.ensureWedding(userId));
    return { sitePassword: !!w['site_password_hash'] };
  }

  /** La pareja pone, cambia o quita la contraseña (`null` explícito la quita; cualquier otra cosa que no sea texto es inválida). Cada cambio sube la versión: los invitados tienen que volver a escribirla. */
  async setSitePassword(userId: string, raw: unknown): Promise<{ sitePassword: boolean }> {
    const w = (await this.ensureWedding(userId));
    const wid = w['id'] as string;
    if (raw === null) {
      await this.db.run('UPDATE weddings SET site_password_hash = NULL, site_password_version = site_password_version + 1 WHERE id = ?', wid);
      return { sitePassword: false };
    }
    if (typeof raw !== 'string') throw invalid('invalid_site_password');
    const pw = raw.trim();
    if ([...pw].length < SITE_PASSWORD_MIN || [...pw].length > SITE_PASSWORD_MAX) throw invalid('invalid_site_password');
    await this.db.run('UPDATE weddings SET site_password_hash = ?, site_password_version = site_password_version + 1 WHERE id = ?', await hashSitePassword(pw), wid);
    return { sitePassword: true };
  }

  /**
   * Buscar un casamiento por el nombre de los novios (LAN-08, D-08): todos los publicados, sin opt-in. Solo devuelve lo que ya es público
   * en el sitio (nombres, fecha y enlace). Sin tildes ni mayúsculas, cada palabra tiene que estar en los nombres. Como mucho 10, del más
   * cercano en fecha al más lejano (sin fecha, al final).
   */
  async searchPublic(raw: unknown, ip: string): Promise<{ results: { names: string; dateLabel: string | null; path: string }[] }> {
    const q = norm(typeof raw === 'string' ? raw.slice(0, 60) : '').replace(/[%_\\]/g, ' ');
    const words = q.split(/\s+/).filter(w => w && w !== 'y' && w !== '&' && w !== 'e');
    if (words.join('').length < 3) throw invalid('query_too_short');
    if (!this.searchLimiter.take(`search|${ip}`)) throw new ApiError(429, 'too_many_requests');
    const names = "translate(lower(p.snapshot::jsonb->>'names'), 'áéíóúüñàèìòùäëïö', 'aeiouunaeiouaeio')";
    const where = words.map(() => `${names} LIKE ?`).join(' AND ');
    const rows = (await this.db.all(`SELECT w.slug AS slug, w.site_password_hash IS NOT NULL AS locked, p.snapshot AS snapshot FROM publications p JOIN weddings w ON w.id = p.wedding_id WHERE p.status = 'live' AND w.slug IS NOT NULL AND NOT EXISTS (SELECT 1 FROM account_suspensions s WHERE s.user_id = w.owner_id) AND ${where} LIMIT 50`, ...words.map(w => `%${w}%`))) as Row[];
    const today = Date.now();
    const found = rows.map(r => {
      const site = JSON.parse(r['snapshot'] as string) as SiteData;
      const t = site.eventDate ? Date.parse(site.eventDate) : NaN;
      const locked = r['locked'] === true || r['locked'] === 1;
      return { names: site.names, dateLabel: locked ? null : (site.dateLabel ?? null), path: `/sitio/${r['slug'] as string}`, d: locked || Number.isNaN(t) ? Infinity : Math.abs(t - today) };
    }).sort((a, b) => a.d - b.d).slice(0, 10).map(({ names, dateLabel, path }) => ({ names, dateLabel, path }));
    return { results: found };
  }

  /** Solo el snapshot publicado. Ningún dato de aportes: los regalos son repetibles (BR-19) y lo público no muestra cuántos se regalaron (BR-27). */
  /** Sitio cerrado sin entrada vigente: solo los nombres (SITE-09, decisión de la dueña), nada más de la celebración. */
  async getPublicSite(slug: string, access?: string): Promise<{ site: SiteData } | { locked: true; names: string }> {
    const p = (await this.livePublication(slug));
    if (!this.canSee(p, access)) return { locked: true, names: p.snapshot.names };
    (await this.track('public_invitation_opened'));
    return { site: p.snapshot };
  }

  /** Confirmación de asistencia. No devuelve datos de invitados: ni existentes ni propios. */
  async submitRsvp(slug: string, peopleRaw: unknown, contactRaw?: unknown, access?: string) {
    const p = (await this.openPublication(slug, access));
    if (!p.snapshot.blocks.rsvp) throw conflict('rsvp_disabled');
    const people = parseRsvp(peopleRaw, p.snapshot.rsvp.menus !== null);
    // Correo opcional de quien responde (queda en cada persona de este envío). Novedades de Weda: solo con correo y casilla tildada.
    const contact = (contactRaw ?? {}) as Row;
    const email = optEmail(contact['email']);
    const optIn = contact['marketingOptIn'] === true && !!email;
    return this.db.tx('weda', async () => {
      const t = now();
      for (const x of people) {
        const key = normalizeName(x.first, x.last);
        const found = (await this.db.get('SELECT id FROM guests WHERE wedding_id = ? AND name_key = ? ORDER BY created_at LIMIT 1', p.wid, key)) as Row | undefined;
        const status = x.attending ? 'confirmed' : 'declined';
        const menu = x.attending ? x.menu : '';
        let gid: string;
        if (found) { gid = found['id'] as string; (await this.db.run("UPDATE guests SET status=?, menu=?, source='rsvp', email=CASE WHEN ? != '' THEN ? ELSE email END, updated_at=? WHERE id=?", status, menu, email, email, t, gid)); }
        else { gid = newId('inv'); (await this.db.run("INSERT INTO guests (id,wedding_id,first,last,name_key,status,menu,group_id,source,email,created_at,updated_at) VALUES (?,?,?,?,?,?,?,NULL,'rsvp',?,?,?)", gid, p.wid, x.first, x.last, key, status, menu, email, t, t)); }
        (await this.db.run('INSERT INTO rsvp_events (wedding_id,guest_id,status,menu,at) VALUES (?,?,?,?,?)', p.wid, gid, status, menu, t));
      }
      if (optIn) (await this.grantConsent(email, 'rsvp', p.wid));
      (await this.track('rsvp_submitted', { attending: people.some(x => x.attending) }));
      return { count: people.length };
    });
  }

  /** Alta en la base de novedades de Weda (consentimiento expreso). Si la persona ya tiene un consentimiento vigente, no se duplica. */
  private async grantConsent(email: string, source: 'gift' | 'rsvp', weddingId: string) {
    const live = (await this.db.get('SELECT 1 FROM marketing_consents WHERE lower(email) = lower(?) AND revoked_at IS NULL', email));
    if (live) return;
    (await this.db.run('INSERT INTO marketing_consents (id,email,source,wedding_id,text_version,granted_at,revoked_at) VALUES (?,?,?,?,?,?,NULL)', newId('cns'), email, source, weddingId, MARKETING_CONSENT_VERSION, now()));
  }

  /* ------------------------------------------------------------------ aportes */

  /** El invitado informa que regala/aportó. Los montos salen del snapshot publicado; la clave de idempotencia evita duplicados al reintentar. */
  async submitContribution(slug: string, raw: unknown, access?: string) {
    const b = (raw ?? {}) as Row;
    const p = (await this.openPublication(slug, access));
    if (b['how'] === 'tarjeta') throw new ApiError(501, 'card_not_available');
    if (b['how'] !== 'alias') throw invalid('invalid_how');
    const key = reqStr(b['idempotencyKey'], 8, 100, 'invalid_idempotency_key');
    const manage = reqStr(b['manageToken'], 20, 200, 'invalid_manage_token');
    const giver = reqStr(b['giverName'], 1, 120, 'invalid_giver_name');
    const giverEmail = optEmail(b['giverEmail']);
    if (!giverEmail) throw invalid('invalid_giver_email'); // obligatorio: es para la constancia del regalo y para que la pareja pueda escribirle
    // GIFT-15 (D3, D6): WhatsApp obligatorio, ya en formato internacional (solo números), para que la pareja le agradezca.
    const giverPhone = b['giverPhone'];
    if (!isStoredPhone(giverPhone)) throw invalid('invalid_giver_phone');
    // Regalo grupal: de parte de quiénes (opcional; hasta 120 caracteres). Vacío = regala solo.
    const groupNames = typeof b['groupNames'] === 'string' ? b['groupNames'].trim().replace(/\s+/g, ' ') : '';
    if (groupNames.length > 120) throw invalid('invalid_group_names');
    // El comprobante viaja en el mismo envío (decisión de la dueña, 2026-10-28): no existe un regalo sin comprobante.
    const receipt = decodeReceipt(b['receipt']);
    const message = typeof b['message'] === 'string' ? b['message'].trim().slice(0, 500) : '';
    const ids = Array.isArray(b['giftIds']) ? [...new Set((b['giftIds'] as unknown[]).filter((x): x is string => typeof x === 'string'))] : [];
    // Aporte libre (GIFT-09): un solo renglón por aporte, solo si lo publicado lo habilita. Es el único importe que viene del cliente.
    const wantsFree = b['freeAmount'] !== undefined && b['freeAmount'] !== null;
    if (ids.length > 30 || (ids.length < 1 && !wantsFree)) throw invalid('invalid_gifts');
    if (!p.snapshot.blocks.gifts) throw conflict('gifts_disabled');
    // GIFT-10 v2 (D3, D8): la moneda la elige el invitado entre las que muestra la página (las publicadas antes: solo pesos).
    // El monto de cada regalo sale de la página publicada en esa moneda; nunca del cliente.
    const shown: Currency[] = p.snapshot.currencies?.length ? p.snapshot.currencies : ['ARS'];
    const cur: Currency = b['currency'] === undefined ? shown[0]! : isCurrency(b['currency']) && shown.includes(b['currency']) ? b['currency'] : (() => { throw invalid('invalid_currency'); })();
    const gifts = ids.map(id => p.snapshot.gifts.find(g => g.id === id));
    if (gifts.some(g => !g)) throw invalid('unknown_gift');
    let free: number | null = null;
    if (wantsFree) {
      const fa = p.snapshot.freeAmount;
      if (!fa?.enabled) throw conflict('free_amount_disabled');
      const v = b['freeAmount'];
      if (typeof v !== 'number' || !Number.isInteger(v) || v < (cur === 'ARS' ? Math.max(fa.min, LIMITS.ARS.min) : LIMITS.USD.min) || v > LIMITS[cur].max) throw invalid('invalid_free_amount');
      free = v;
    }
    const lines = [
      ...gifts.map(g => ({ kind: 'gift' as const, giftId: g!.id, name: g!.name, suggested: Math.round(priceIn(g!, cur)), amount: Math.round(priceIn(g!, cur)) })),
      ...(free !== null ? [{ kind: 'free' as const, giftId: null, name: null, suggested: null, amount: free }] : []),
    ];
    // El comprobante se sube antes de la transacción (subir no retiene el candado de la base); si el aporte no se registra, se borra.
    let written = '';
    if (receipt) { written = newId('rcp'); await this.files.putReceipt(written, receipt.bytes, receipt.mime); }
    let res: { id: string; status: string; replay: boolean };
    try { res = await this.db.tx('weda', async () => {
      const hash = sha256(manage);
      const prev = (await this.db.get('SELECT id, status, manage_token_hash FROM contributions WHERE wedding_id = ? AND idempotency_key = ?', p.wid, key)) as Row | undefined;
      if (prev) {
        if (prev['manage_token_hash'] !== hash) throw conflict('idempotency_key_reused');
        return { id: prev['id'] as string, status: prev['status'] as string, replay: true };
      }
      if (!receipt) throw invalid('receipt_required');
      // Regalos repetibles (BR-19): el mismo regalo puede estar en cualquier cantidad de aportes. Lo único que evita duplicados es la clave de idempotencia.
      const id = newId('apo');
      const t = now();
      const total = lines.reduce((n, l) => n + l.amount, 0);
      (await this.db.run("INSERT INTO contributions (id,wedding_id,giver_name,giver_email,message,how,status,total,idempotency_key,manage_token_hash,created_at,updated_at,currency,giver_phone,group_names) VALUES (?,?,?,?,?,?,'pending_review',?,?,?,?,?,?,?,?)", id, p.wid, giver, giverEmail, message, 'alias', total, key, hash, t, t, cur, giverPhone, groupNames));
      if (b['marketingOptIn'] === true) (await this.grantConsent(giverEmail, 'gift', p.wid));
      for (const l of lines) (await this.db.run('INSERT INTO contribution_items (contribution_id,kind,gift_id,gift_name,suggested_amount,amount) VALUES (?,?,?,?,?,?)', id, l.kind, l.giftId, l.name, l.suggested, l.amount));
      (await this.db.run("INSERT INTO contribution_events (contribution_id,kind,actor,from_status,to_status,note,at) VALUES (?,'created','guest',NULL,'pending_review','',?)", id, t));
      (await this.db.run('INSERT INTO receipts (id,wedding_id,contribution_id,mime,size,storage_key,created_at) VALUES (?,?,?,?,?,?,?)', newId('rec'), p.wid, id, receipt.mime, receipt.bytes.length, written, t));
      return { id, status: 'pending_review', replay: false };
    });
    } catch (e) {
      if (written) await this.files.removeReceipt(written); // sin registro no queda archivo huérfano
      throw e;
    }
    if (res.replay && written) await this.files.removeReceipt(written); // reintento: el aporte ya tenía su comprobante
    if (!res.replay) (await this.track('gift_submitted'));
    // Constancia para quien regaló (no bloquea: si el correo falla, el regalo ya quedó registrado).
    if (!res.replay) void this.mailGiftReceipt({ id: res.id, currency: cur, to: giverEmail, giver, couple: p.snapshot.names, gifts: lines.map(l => ({ name: l.name ?? FREE_AMOUNT_LABEL, amount: l.amount })), manage, optedIn: b['marketingOptIn'] === true });
    return res;
  }

  private comprobanteUrl(id: string, token: string) {
    return `${this.cfg.publicUrl}/comprobante?aporte=${encodeURIComponent(id)}&token=${encodeURIComponent(token)}`;
  }

  /** Constancia del regalo: qué regaló, el total, que la pareja revisa el comprobante y el enlace para adjuntarlo o cambiarlo. */
  private mailGiftReceipt(o: { id: string; currency: Currency; to: string; giver: string; couple: string; gifts: { name: string; amount: number }[]; manage: string; optedIn: boolean }) {
    const total = o.gifts.reduce((n, g) => n + g.amount, 0);
    const first = o.giver.split(/\s+/)[0] ?? o.giver;
    const body = layout({
      title: `¡Gracias por tu regalo, ${first}!`,
      paragraphs: [
        `Le avisamos a ${o.couple} que les hiciste un regalo:`,
        ...o.gifts.map(g => `· ${g.name}: ${formatMoney(g.amount, o.currency)}`),
        `Total: ${formatMoney(total, o.currency)}.`,
        'La transferencia va directo a la cuenta de los novios. Ellos revisan tu comprobante para confirmarlo.',
      ],
      button: { label: 'Adjuntar o cambiar el comprobante', url: this.comprobanteUrl(o.id, o.manage) },
      footer: [
        'Weda no cobra comisión ni pasa por el dinero.',
        ...(o.optedIn ? [`Recibís novedades de Weda porque lo pediste. Para darte de baja: ${unsubscribeUrl(this.cfg, o.to)}`] : []),
      ],
    });
    return sendMail(this.db, this.cfg, 'gift_receipt', { to: o.to, subject: `Tu regalo para ${o.couple}`, ...body }, o.id);
  }

  /** La pareja pide el comprobante a quien regaló. Genera un enlace nuevo para adjuntarlo (el anterior deja de servir) y respeta un día entre pedidos. */
  async remindReceipt(userId: string, id: string): Promise<{ status: 'sent' | 'skipped' | 'failed' }> {
    const { to, link, giver, couple } = await this.db.tx('weda', async () => {
      const c = (await this.ownedContribution(userId, id));
      (await this.assertOperates(c['wedding_id'] as string, 'contributions'));
      if (c['status'] === 'rejected') throw conflict('contribution_rejected');
      if ((await this.db.get('SELECT 1 FROM receipts WHERE contribution_id = ?', id))) throw conflict('receipt_already_attached');
      const to = (c['giver_email'] as string | undefined) ?? '';
      if (!to) throw conflict('no_giver_email');
      const last = (await this.db.get("SELECT at FROM contribution_events WHERE contribution_id = ? AND kind = 'receipt_reminder' ORDER BY id DESC LIMIT 1", id)) as Row | undefined;
      if (last && Date.now() - Date.parse(last['at'] as string) < REMINDER_GAP_MS) throw conflict('reminder_too_soon');
      const token = newToken();
      (await this.db.run('UPDATE contributions SET manage_token_hash = ?, updated_at = ? WHERE id = ?', sha256(token), now(), id));
      (await this.db.run("INSERT INTO contribution_events (contribution_id,kind,actor,from_status,to_status,note,at) VALUES (?,'receipt_reminder','owner',?,?,'',?)", id, c['status'] as string, c['status'] as string, now()));
      const site = (await this.db.get("SELECT snapshot FROM publications WHERE wedding_id = ? ORDER BY version DESC LIMIT 1", c['wedding_id'] as string)) as Row | undefined;
      let couple = 'los novios';
      try { couple = (JSON.parse((site?.['snapshot'] as string | undefined) ?? '{}') as { names?: string }).names || couple; } catch { /* sin snapshot legible */ }
      return { to, link: this.comprobanteUrl(id, token), giver: c['giver_name'] as string, couple };
    });
    const first = giver.split(/\s+/)[0] ?? giver;
    const body = layout({
      title: `${first}, falta tu comprobante`,
      paragraphs: [`${couple} todavía no recibieron el comprobante de tu regalo. Cuando puedas, adjuntalo desde acá: es una captura o el PDF de la transferencia.`],
      button: { label: 'Adjuntar el comprobante', url: link },
      footer: ['Si ya lo mandaste por otro medio, podés ignorar este correo.'],
    });
    return { status: await sendMail(this.db, this.cfg, 'receipt_reminder', { to, subject: `Falta el comprobante de tu regalo para ${couple}`, ...body }, id) };
  }

  /** Baja de novedades desde el enlace firmado del correo. Marca la baja (no borra: queda la prueba de cuándo se dio y se retiró). */
  async unsubscribe(token: string): Promise<boolean> {
    const email = verifyUnsubscribe(this.cfg.secret, token);
    if (!email) return false;
    (await this.db.run('UPDATE marketing_consents SET revoked_at = ? WHERE lower(email) = lower(?) AND revoked_at IS NULL', now(), email));
    return true;
  }

  private async contributionWithToken(id: string, token: string | undefined): Promise<Row> {
    const row = (await this.db.get('SELECT * FROM contributions WHERE id = ?', id)) as Row | undefined;
    // Mismo error si no existe o si el token no coincide: no se revela cuáles ids existen.
    const ok = !!row && !!token && sha256(token).length === (row['manage_token_hash'] as string).length && timingSafeEqual(Buffer.from(sha256(token)), Buffer.from(row['manage_token_hash'] as string));
    if (!ok) throw notFound();
    return row!;
  }

  async guestContributionStatus(id: string, token: string | undefined) {
    const c = (await this.contributionWithToken(id, token));
    const rec = (await this.db.get('SELECT 1 FROM receipts WHERE contribution_id = ?', id));
    return { id, status: c['status'] as string, total: c['total'] as number, hasReceipt: !!rec };
  }

  /** El invitado adjunta su comprobante (privado). Valida tipo real por contenido, tamaño y que el archivo y el registro queden consistentes. */
  async attachReceipt(id: string, token: string | undefined, bytes: Buffer) {
    const c = (await this.contributionWithToken(id, token));
    if (c['status'] === 'rejected') throw conflict('contribution_rejected');
    if (bytes.length === 0) throw invalid('empty_file');
    if (bytes.length > MAX_RECEIPT_BYTES) throw new ApiError(413, 'file_too_large');
    const mime = sniffMime(bytes);
    if (!mime) throw new ApiError(415, 'unsupported_file_type');
    // El archivo se sube antes de la transacción (subir no retiene el candado de la base) y se borra si el registro no se escribe.
    const key = newId('rcp');
    await this.files.putReceipt(key, bytes, mime);
    try {
      const old = await this.db.tx('weda', async () => {
        const prev = (await this.db.get('SELECT id, storage_key FROM receipts WHERE contribution_id = ?', id)) as Row | undefined;
        if (prev) (await this.db.run('DELETE FROM receipts WHERE id = ?', prev['id'] as string));
        (await this.db.run('INSERT INTO receipts (id,wedding_id,contribution_id,mime,size,storage_key,created_at) VALUES (?,?,?,?,?,?,?)', newId('rec'), c['wedding_id'] as string, id, mime, bytes.length, key, now()));
        (await this.db.run("INSERT INTO contribution_events (contribution_id,kind,actor,from_status,to_status,note,at) VALUES (?,'receipt_attached','guest',?,?,'',?)", id, c['status'] as string, c['status'] as string, now()));
        return prev?.['storage_key'] as string | undefined;
      });
      if (old) await this.files.removeReceipt(old);
    } catch (e) {
      await this.files.removeReceipt(key); // sin registro no queda archivo huérfano
      throw e;
    }
    return { mime, size: bytes.length };
  }

  /** Aportes del casamiento del usuario (nunca de otro). */
  async listContributions(userId: string) {
    const w = (await this.weddingOf(userId));
    if (!w) return [];
    const rows = (await this.db.all('SELECT * FROM contributions WHERE wedding_id = ? ORDER BY created_at DESC, id', w['id'] as string)) as Row[];
    return Promise.all(rows.map(async c => ({
      id: c['id'] as string, currency: ((c['currency'] as Currency | undefined) ?? 'ARS'), giverName: c['giver_name'] as string, giverEmail: (c['giver_email'] as string | undefined) ?? '', giverPhone: (c['giver_phone'] as string | undefined) ?? '', groupNames: (c['group_names'] as string | undefined) ?? '', thankedAt: (c['thanked_at'] as string | null | undefined) ?? null, message: c['message'] as string, how: c['how'] as string, status: c['status'] as string, total: c['total'] as number, createdAt: c['created_at'] as string,
      items: ((await this.db.all('SELECT kind, gift_id, gift_name, amount FROM contribution_items WHERE contribution_id = ? ORDER BY id', c['id'] as string)) as Row[]).map(i => ({ kind: i['kind'] as 'gift' | 'free', giftId: (i['gift_id'] as string | null) ?? '', giftName: (i['gift_name'] as string | null) ?? '', amount: i['amount'] as number })),
      hasReceipt: !!(await this.db.get('SELECT 1 FROM receipts WHERE contribution_id = ?', c['id'] as string)),
      history: ((await this.db.all('SELECT kind, actor, from_status, to_status, note, at FROM contribution_events WHERE contribution_id = ? ORDER BY id', c['id'] as string)) as Row[]).map(e => ({ kind: e['kind'] as string, actor: e['actor'] as string, from: (e['from_status'] as string | null) ?? null, to: (e['to_status'] as string | null) ?? null, note: e['note'] as string, at: e['at'] as string })),
    })));
  }

  /** GIFT-15 (D5): la pareja tocó «Agradecer por WhatsApp». Solo marca la primera vez; el mensaje lo manda ella desde su WhatsApp. */
  async markThanked(userId: string, id: string): Promise<{ thankedAt: string }> {
    const c = (await this.ownedContribution(userId, id));
    const at = (c['thanked_at'] as string | null) ?? now();
    if (!c['thanked_at']) (await this.db.run('UPDATE contributions SET thanked_at = ? WHERE id = ?', at, id));
    return { thankedAt: at };
  }

  /** La pareja destilda «Agradecido» (2026-11-29): vuelve a quedar pendiente de agradecer. */
  async unmarkThanked(userId: string, id: string): Promise<{ thankedAt: null }> {
    (await this.ownedContribution(userId, id));
    (await this.db.run('UPDATE contributions SET thanked_at = NULL WHERE id = ?', id));
    return { thankedAt: null };
  }

  private async ownedContribution(userId: string, id: string): Promise<Row> {
    const row = (await this.db.get('SELECT c.* FROM contributions c JOIN weddings w ON w.id = c.wedding_id WHERE c.id = ? AND w.owner_id = ?', id, userId)) as Row | undefined;
    if (!row) throw notFound(); // existe pero es de otra pareja = mismo 404
    return row;
  }

  async setContributionStatus(userId: string, id: string, to: unknown, note: unknown) {
    if (typeof to !== 'string' || !['pending_review', 'confirmed', 'rejected'].includes(to)) throw invalid('invalid_status');
    return this.db.tx('weda', async () => {
      const c = (await this.ownedContribution(userId, id));
      (await this.assertOperates(c['wedding_id'] as string, 'contributions'));
      const from = c['status'] as string;
      if (!CONTRIBUTION_TRANSITIONS[from]?.includes(to)) throw conflict('invalid_transition');
      if (to === 'confirmed' && !(await this.db.get('SELECT 1 FROM receipts WHERE contribution_id = ?', id))) throw conflict('receipt_required');
      const t = now();
      (await this.db.run('UPDATE contributions SET status=?, updated_at=? WHERE id=?', to, t, id));
      (await this.db.run("INSERT INTO contribution_events (contribution_id,kind,actor,from_status,to_status,note,at) VALUES (?,'status_changed','owner',?,?,?,?)", id, from, to, typeof note === 'string' ? note.slice(0, 300) : '', t));
      return { id, status: to };
    });
  }

  /** Comprobante: solo el dueño del casamiento. */
  async readReceipt(userId: string, id: string): Promise<{ bytes: Buffer; mime: string }> {
    (await this.ownedContribution(userId, id));
    const r = (await this.db.get('SELECT mime, storage_key FROM receipts WHERE contribution_id = ?', id)) as Row | undefined;
    if (!r) throw notFound();
    const bytes = await this.files.receipt(r['storage_key'] as string);
    if (!bytes) throw notFound();
    return { bytes, mime: r['mime'] as string };
  }

  /* ------------------------------------------------------------------ planes y órdenes */

  /** Registra la intención de compra. El monto sale del servidor. No cobra: sin proveedor de pagos configurado la orden queda «pending». */
  async createOrder(userId: string, planIdRaw: unknown) {
    if (!isPlanId(planIdRaw)) throw invalid('invalid_plan');
    const w = (await this.ensureWedding(userId));
    const plan = planById(planIdRaw)!;
    (await this.assertNoPlanChange(w['id'] as string, plan.id));
    (await this.assertPublishReady(w['id'] as string));
    const id = newId('ord');
    const t = now();
    (await this.db.run("INSERT INTO orders (id,wedding_id,plan_id,amount,status,created_at,updated_at) VALUES (?,?,?,?,'pending',?,?)", id, w['id'] as string, plan.id, plan.price, t, t));
    return { id, planId: plan.id, amount: plan.price, status: 'pending', checkoutUrl: null as string | null };
  }

  async listOrders(userId: string) {
    const w = (await this.weddingOf(userId));
    if (!w) return [];
    return ((await this.db.all('SELECT id, plan_id, amount, status, created_at, paid_at FROM orders WHERE wedding_id = ? ORDER BY created_at DESC, id', w['id'] as string)) as Row[]).map(o => ({ id: o['id'] as string, planId: o['plan_id'] as string, amount: o['amount'] as number, status: o['status'] as string, createdAt: o['created_at'] as string, paidAt: (o['paid_at'] as string | null) ?? null }));
  }

  /** Plan más alto que esta pareja ya pagó (con confirmación del proveedor), o null. */
  private async paidPlan(wid: string): Promise<PlanId | null> {
    const paid = (await this.db.all("SELECT plan_id FROM orders WHERE wedding_id = ? AND status = 'paid'", wid)) as Row[];
    return paid.map(r => planById(r['plan_id'] as PlanId)).filter(Boolean).sort((a, b) => planRank(b!.id) - planRank(a!.id))[0]?.id ?? null;
  }

  /** Con un plan ya pagado: el mismo → `already_paid`; otro → `plan_change_pending` (F8, D-05: DP-23 pendiente). No crea ninguna orden. */
  private async assertNoPlanChange(wid: string, planId: PlanId) {
    const current = (await this.paidPlan(wid));
    if (!current) return;
    throw conflict(normalizePlanId(current) === normalizePlanId(planId) ? 'already_paid' : 'plan_change_pending');
  }

  /** Para el panel: hay cobro configurado y qué plan está pagado. Sin proveedor, `payments: false` (publicar no cobra). */
  async paymentInfo(userId: string) {
    const w = (await this.weddingOf(userId));
    return {
      payments: this.cfg.payments.provider !== 'none',
      paidPlan: w ? (await this.paidPlan(w['id'] as string)) : null,
    };
  }

  /**
   * Empieza un pago. El monto lo calcula el servidor: el precio del plan. Con un plan ya pagado no se cobra nada más (F8, D-05). Si ya hay una orden
   * pendiente para el mismo plan y monto (doble clic, recarga, volver atrás), se reusa: no se crean dos cobros para lo mismo.
   */
  async startCheckout(userId: string, planIdRaw: unknown) {
    const provider = providerFor(this.cfg);
    if (!provider) throw new ApiError(501, 'payments_not_configured');
    if (!isPlanId(planIdRaw)) throw invalid('invalid_plan');
    const order = await this.db.tx('weda', async () => {
      const w = (await this.ensureWedding(userId));
      const wid = w['id'] as string;
      const plan = planById(planIdRaw)!;
      (await this.assertNoPlanChange(wid, plan.id));
      (await this.assertPublishReady(wid));
      // Sin mejoras ni cobros adicionales (D-05): se cobra el precio completo del plan, una sola vez.
      const amount = plan.price;
      const open = (await this.db.get("SELECT id FROM orders WHERE wedding_id = ? AND plan_id = ? AND amount = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 1", wid, plan.id, amount)) as Row | undefined;
      const id = (open?.['id'] as string | undefined) ?? newId('ord');
      if (!open) {
        const t = now();
        (await this.db.run("INSERT INTO orders (id,wedding_id,plan_id,amount,status,provider,created_at,updated_at) VALUES (?,?,?,?,'pending',?,?,?)", id, wid, plan.id, amount, provider.name, t, t));
      }
      return { id, planId: plan.id, amount, status: 'pending' as const, title: `Weda · plan ${plan.name}` };
    });
    // Fuera de la transacción: crear el cobro en el proveedor es una llamada externa (PAY-06). Si falla, la orden queda pendiente y se reintenta.
    let checkoutUrl: string;
    try { checkoutUrl = await provider.checkoutUrl({ id: order.id, amount: order.amount, title: order.title }, this.cfg); }
    catch (e) { console.error(`No se pudo crear el cobro en ${provider.name}: ${e instanceof Error ? e.message : 'error'}`); throw new ApiError(502, 'payment_provider_unavailable'); }
    return { id: order.id, planId: order.planId, amount: order.amount, status: order.status, checkoutUrl };
  }

  /** Estado de una orden propia (para retomar un pago interrumpido o al volver del proveedor). */
  async orderStatus(userId: string, id: string) {
    const o = (await this.db.get('SELECT o.id, o.plan_id, o.amount, o.status, o.paid_at FROM orders o JOIN weddings w ON w.id = o.wedding_id WHERE o.id = ? AND w.owner_id = ?', id, userId)) as Row | undefined;
    if (!o) throw notFound();
    return { id: o['id'] as string, planId: o['plan_id'] as string, amount: o['amount'] as number, status: o['status'] as string, paidAt: (o['paid_at'] as string | null) ?? null };
  }

  /**
   * Notificación del proveedor (webhook). Única vía para marcar una orden como pagada. Se verifica la firma; cada evento se procesa una sola vez
   * (el proveedor puede repetirlo) y una orden ya cerrada no cambia por un evento posterior contradictorio.
   */
  async handlePaymentNotification(providerName: string, rawBody: string, headers: Headers) {
    const provider = providerFor(this.cfg);
    if (!provider || provider.name !== providerName) throw notFound();
    let n;
    try { n = await provider.verify(rawBody, headers, this.cfg); }
    catch (e) {
      if (e instanceof Error && e.message === 'bad_signature') throw new ApiError(401, 'invalid_signature');
      // La firma era válida pero no se pudo consultar el pago: 502 para que el proveedor reintente más tarde.
      console.error(`Notificación de ${provider.name} sin poder verificar: ${e instanceof Error ? e.message : 'error'}`);
      throw new ApiError(502, 'payment_provider_unavailable');
    }
    if (!n) return { duplicate: false, ignored: true };
    const res = (await this.settlePaymentEvent(provider.name, n));
    // BR-01 (PAY-07): con el pago confirmado se publica en el mismo momento. Va DESPUÉS y aparte: el pago queda registrado aunque la publicación falle
    // (por ejemplo, faltan los nombres); el estado queda en `paid_unpublished` y la pareja reintenta sin volver a pagar (DP-25).
    if (res.status === 'paid' && !res.duplicate && !res.ignored) {
      const wid = ((await this.db.get('SELECT wedding_id FROM orders WHERE id = ?', n.orderId)) as Row)['wedding_id'] as string;
      try { (await this.publishWedding(wid)); } catch (e) {
        // F-P2: la falla queda registrada (evento persistente y log del servidor) solo con su código, sin datos de la pareja ni del pago.
        // Recuperación: «Publicar mi página» en el panel.
        const reason = e instanceof ApiError ? e.code : 'unexpected';
        (await this.track('publication_failed', { reason }));
        console.error(`Publicación automática tras el pago no completada: ${reason}`);
      }
    }
    return res;
  }

  private async settlePaymentEvent(providerName: string, n: VerifiedNotification): Promise<{ duplicate: boolean; ignored?: boolean; status?: string; }> {
    const provider = { name: providerName };
    return this.db.tx('weda', async () => {
      const seen = (await this.db.get('SELECT 1 FROM payment_events WHERE provider = ? AND event_id = ?', provider.name, n.eventId));
      if (seen) return { duplicate: true };
      (await this.db.run('INSERT INTO payment_events (provider,event_id,order_id,outcome,received_at) VALUES (?,?,?,?,?)', provider.name, n.eventId, n.orderId, n.outcome, now()));
      const o = (await this.db.get('SELECT status, amount FROM orders WHERE id = ?', n.orderId)) as Row | undefined;
      if (!o) throw notFound();
      // CA-2: un pago por otro monto o en otra moneda no corresponde a esta orden (aunque diga que es de ella). No cambia nada.
      if ((n.amount !== undefined && Number(n.amount) !== Number(o['amount'])) || (n.currency !== undefined && n.currency !== 'ARS')) {
        console.error('Notificación de pago con monto o moneda distintos a los de la orden: no se aplica.');
        return { duplicate: false, ignored: true, status: o['status'] as string };
      }
      // CA-8: una orden pagada solo puede pasar a devuelta (arrepentimiento, devolución o contracargo desde el proveedor).
      if (o['status'] === 'paid' && n.outcome === 'refunded') { (await this.markRefunded(n.orderId, 'provider')); return { duplicate: false, status: 'refunded' }; }
      if (o['status'] !== 'pending') return { duplicate: false, ignored: true, status: o['status'] as string };
      // CA-5: un pago que todavía no terminó (por ejemplo, efectivo sin acreditar) deja la orden pendiente.
      if (n.outcome === 'pending' || n.outcome === 'refunded') return { duplicate: false, ignored: true, status: 'pending' };
      const t = now();
      (await this.db.run('UPDATE orders SET status=?, provider=?, provider_ref=?, updated_at=?, paid_at=? WHERE id=?', n.outcome, provider.name, n.providerRef, t, n.outcome === 'paid' ? t : null, n.orderId));
      // Única fuente de «pago confirmado»: la notificación verificada del proveedor.
      if (n.outcome === 'paid') { const po = (await this.db.get('SELECT plan_id FROM orders WHERE id = ?', n.orderId)) as Row; (await this.track('payment_confirmed', { plan_id: po['plan_id'] as string })); }
      return { duplicate: false, status: n.outcome };
    });
  }

  /**
   * Devolución de una orden pagada (DP-03, PAY-06). Se llama dentro de una transacción. La orden pasa a `refunded`, el sitio se baja y la
   * celebración vuelve a la prueba o a la pausa según su fecha (BR-64), con los datos intactos. La devolución la pide la dueña desde la
   * administración (PAY-10, `refundOrder`) o se hace desde Mercado Pago; en ese caso Weda se entera por la notificación del pago devuelto.
   */
  private async markRefunded(orderId: string, reason: RefundReason) {
    const t = now();
    const r = (await this.db.run("UPDATE orders SET status='refunded', refunded_at=?, refund_reason=COALESCE(refund_reason, ?), updated_at=? WHERE id=? AND status='paid'", t, reason, t, orderId));
    if (Number(r.changes) === 0) return;
    const o = (await this.db.get('SELECT wedding_id, plan_id, refund_reason FROM orders WHERE id = ?', orderId)) as Row;
    (await this.db.run("UPDATE publications SET status='taken_down', updated_at=? WHERE wedding_id=? AND status='live'", t, o['wedding_id'] as string));
    (await this.track('payment_refunded', { plan_id: o['plan_id'] as string, reason: o['refund_reason'] as string }));
  }

  /** PAY-10 · CA-1: las órdenes de una cuenta, de la más nueva a la más vieja, para la ficha de la administración. */
  async ordersForAdmin(userId: string): Promise<AdminOrder[]> {
    const w = (await this.weddingOf(userId));
    if (!w) return [];
    const rows = (await this.db.all('SELECT id, plan_id, amount, status, provider, provider_ref, created_at, paid_at, refunded_at, refund_reason, refund_note FROM orders WHERE wedding_id = ? ORDER BY created_at DESC', w['id'] as string)) as Row[];
    const provider = providerFor(this.cfg);
    return rows.map(r => {
      const paidAt = (r['paid_at'] as string | null) ?? null;
      const days = paidAt ? Math.floor((Date.now() - Date.parse(paidAt)) / 86_400_000) : null;
      const status = r['status'] as string;
      const refundable = status === 'paid' && !!provider && r['provider'] === provider.name && !!r['provider_ref'];
      return {
        id: r['id'] as string, planId: r['plan_id'] as string, amount: Number(r['amount']), status,
        provider: (r['provider'] as string | null) ?? null, providerRef: (r['provider_ref'] as string | null) ?? null,
        createdAt: r['created_at'] as string, paidAt, refundedAt: (r['refunded_at'] as string | null) ?? null,
        refundReason: (r['refund_reason'] as RefundReason | null) ?? null, refundNote: (r['refund_note'] as string | null) ?? '',
        daysSincePaid: days, withinRegret: paidAt !== null && Date.now() - Date.parse(paidAt) < REGRET_DAYS * 86_400_000,
        refundable, refundPending: status === 'paid' && r['refund_reason'] !== null && r['refund_reason'] !== undefined,
      };
    });
  }

  /**
   * PAY-10 · CA-3 a CA-7: devolución total de una orden pagada, pedida por la administración. Dentro de los 10 días es un arrepentimiento;
   * fuera, exige un motivo escrito. Se pide al proveedor FUERA de la transacción (si falla, no cambia nada) con una clave de idempotencia por orden,
   * así un reintento no devuelve dos veces. Si el proveedor la aprueba en el momento, la orden pasa a `refunded` y el sitio se baja; si queda
   * pendiente, la confirma la notificación del proveedor.
   */
  async refundOrder(userId: string, orderId: string, noteRaw: unknown): Promise<{ status: 'refunded' | 'refund_pending'; order: AdminOrder; outsideRegret: boolean }> {
    const provider = providerFor(this.cfg);
    if (!provider) throw conflict('payments_disabled');
    const order = (await this.ordersForAdmin(userId)).find(o => o.id === orderId);
    if (!order) throw notFound('order_not_found');
    if (order.status !== 'paid') throw conflict('order_not_refundable');
    if (!order.refundable) throw conflict('refund_not_available');
    const note = typeof noteRaw === 'string' ? noteRaw.trim().slice(0, 500) : '';
    const outsideRegret = !order.withinRegret;
    if (outsideRegret && note.length < 3) throw invalid('refund_note_required');
    const reason: RefundReason = outsideRegret ? 'admin' : 'regret';
    let r: 'approved' | 'pending';
    try { r = await provider.refund(order.providerRef as string, `refund-${order.id}`, this.cfg); }
    catch (e) { console.error(`No se pudo pedir la devolución a ${provider.name}: ${e instanceof Error ? e.message : 'error'}`); throw new ApiError(502, 'payment_provider_unavailable'); }
    (await this.db.tx('weda', async () => {
      (await this.db.run("UPDATE orders SET refund_reason=?, refund_note=?, updated_at=? WHERE id=? AND status='paid'", reason, note || null, now(), order.id));
      if (r === 'approved') (await this.markRefunded(order.id, reason));
    }));
    const updated = (await this.ordersForAdmin(userId)).find(o => o.id === orderId) as AdminOrder;
    return { status: r === 'approved' ? 'refunded' : 'refund_pending', order: updated, outsideRegret };
  }

  /** SOLO adaptador de prueba: lo que hace el «proveedor» cuando la persona toca Aprobar/Rechazar/Cancelar en /pago-de-prueba. Pasa por la misma verificación. */
  async completeTestPayment(userId: string, orderId: string, outcome: unknown) {
    if (this.cfg.payments.provider !== 'test') throw notFound();
    if (outcome !== 'paid' && outcome !== 'failed' && outcome !== 'cancelled') throw invalid('invalid_outcome');
    (await this.orderStatus(userId, orderId)); // solo la pareja dueña
    const { body, signature } = signedTestNotification(this.cfg, { eventId: newId('evt'), orderId, outcome: outcome as Exclude<Outcome, 'pending'> });
    return (await this.handlePaymentNotification('test', body, new Headers({ 'x-weda-signature': signature })));
  }

  requireSession(s: Session | null): Session {
    if (!s) throw unauthorized();
    return s;
  }
}

/* ------------------------------------------------------------------ validación de entradas */

function reqStr(v: unknown, min: number, max: number, code: string): string {
  if (typeof v !== 'string') throw invalid(code);
  const s = v.trim();
  if (s.length < min || s.length > max) throw invalid(code);
  return s;
}

function parseGuestInputs(v: unknown): GuestInput[] {
  if (v === undefined) return [];
  if (!Array.isArray(v) || v.length > 5000) throw invalid('invalid_guests');
  return v.map(x => {
    const o = (x ?? {}) as Row;
    const status = o['status'];
    if (typeof o['id'] !== 'string' || o['id'].length < 1 || o['id'].length > 80) throw invalid('invalid_guest_id');
    if (status !== 'confirmed' && status !== 'declined' && status !== 'pending') throw invalid('invalid_guest_status');
    return { id: o['id'], first: reqStr(o['first'], 1, 80, 'invalid_guest_name'), last: typeof o['last'] === 'string' ? o['last'].trim().slice(0, 80) : '', status, menu: typeof o['menu'] === 'string' ? o['menu'].slice(0, 60) : '', groupId: typeof o['groupId'] === 'string' ? o['groupId'].slice(0, 80) : null, source: o['source'] === 'rsvp' ? 'rsvp' : 'manual' } as GuestInput;
  });
}

/** Destino de cobro que manda el panel: alias en minúsculas (6–20 letras, números, puntos o guiones), CBU de 22 números y banco corto. Vacío = sin dato. */
function parsePayout(v: Row): { alias: string; bank: string; cbu: string; holder: string } {
  const text = (x: unknown, code: string) => { if (x === undefined || x === null) return ''; if (typeof x !== 'string') throw invalid(code); return x.trim(); };
  const alias = text(v['alias'], 'invalid_alias').toLowerCase();
  if (alias && validateAlias(alias)) throw invalid('invalid_alias');
  const cbu = cleanCbu(text(v['cbu'], 'invalid_cbu'));
  if (cbu && validateCbu(cbu)) throw invalid('invalid_cbu');
  const bank = text(v['bank'], 'invalid_bank');
  // eslint-disable-next-line no-control-regex -- se rechazan justamente los caracteres de control
  if (bank.length > 60 || /[\u0000-\u001f\u007f]/.test(bank)) throw invalid('invalid_bank');
  // Titular de la cuenta (migración 7): opcional, un nombre corto y sin caracteres de control.
  const holder = text(v['holder'], 'invalid_holder').replace(/\s+/g, ' ');
  // eslint-disable-next-line no-control-regex -- se rechazan justamente los caracteres de control
  if (holder.length > 80 || /[\u0000-\u001f\u007f]/.test(holder)) throw invalid('invalid_holder');
  return { alias, bank, cbu, holder };
}

/** Vencimiento de una publicación. Las anteriores a la migración 5 no lo tienen guardado: se calcula desde su primera publicación. */


/** Comprobante que viaja dentro del envío del regalo: `{ data: base64 }`. Valida tamaño y tipo real (por contenido). Sin comprobante → null. */
function decodeReceipt(v: unknown): { bytes: Buffer; mime: string } | null {
  const data = v && typeof v === 'object' ? (v as Row)['data'] : undefined;
  if (typeof data !== 'string' || data === '') return null;
  const bytes = Buffer.from(data, 'base64');
  if (bytes.length === 0) throw invalid('empty_file');
  if (bytes.length > MAX_RECEIPT_BYTES) throw new ApiError(413, 'file_too_large');
  const mime = sniffMime(bytes);
  if (!mime) throw new ApiError(415, 'unsupported_file_type');
  return { bytes, mime };
}

/** Correo opcional: vacío o inválido → ''. Se guarda en minúsculas. */
function optEmail(v: unknown): string {
  const e = typeof v === 'string' ? v.trim().toLowerCase() : '';
  return e && e.length <= 200 && isEmail(e) ? e : '';
}

function parseRsvp(v: unknown, withMenus: boolean) {
  if (!Array.isArray(v) || v.length < 1 || v.length > 10) throw invalid('invalid_people');
  return v.map(x => {
    const o = (x ?? {}) as Row;
    return { first: reqStr(o['first'], 1, 80, 'invalid_name'), last: typeof o['last'] === 'string' ? o['last'].trim().slice(0, 80) : '', attending: o['attending'] === true, menu: withMenus && typeof o['menu'] === 'string' ? o['menu'].slice(0, 60) : '' };
  });
}

/** Tipo real por los primeros bytes: el Content-Type que declara el cliente no se usa. */
export function sniffMime(b: Buffer): string | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length >= 12 && b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (b.length >= 5 && b.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  return null;
}

export { forbidden };

/** Tamaño de lote para guardar invitados: 200 filas × 11 valores queda lejos del límite de parámetros de Postgres. */
const GUEST_BATCH = 200;
function chunks<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}
