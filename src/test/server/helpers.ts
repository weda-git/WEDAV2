/* eslint-disable @typescript-eslint/no-explicit-any -- respuestas JSON de la API, sin esquema compartido todavía */
// Fixtures de integración, con llamadas por la misma función que usa el servidor (handleApi) y cookies como un navegador, contra el proyecto de
// DESARROLLO de Supabase (OPS-08; SUPABASE_SECRET_KEY y SUPABASE_DB_URL en .env.local). Cada entorno crea un esquema propio de Postgres, sus
// usuarios de Auth con correos marcados y sus archivos bajo una carpeta propia, y los borra al cerrar. Nunca datos de producción.
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { SupabaseAccounts, type Accounts } from '@/server/accounts';
import { handleApi } from '@/server/api';
import { projectUrlFromDb, type ServerConfig } from '@/server/config';
import { connectPg, migratePg, PgDb } from '@/server/pg';
import { Service } from '@/server/service';
import { SupabaseFiles } from '@/server/storage';
import { emptyState } from '@/lib/weda/logic';
import type { AppState } from '@/lib/weda/types';

export type Env = { svc: Service; cfg: ServerConfig; dir: string; client: (name?: string) => Client; close: () => Promise<void> };
export type Res = { status: number; body: any; headers: Headers; raw: Response };

export class Client {
  /** Cookies como un navegador: varias a la vez (la sesión y, en la administración, «entrar como»). */
  private jar = new Map<string, string>();
  get cookie(): string { return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '); }
  set cookie(v: string) {
    this.jar.clear();
    for (const part of v.split(';')) { const i = part.indexOf('='); if (i > 0) this.jar.set(part.slice(0, i).trim(), part.slice(i + 1).trim()); }
  }
  constructor(private env: Env) {}
  async call(method: string, url: string, body?: unknown, extra: Record<string, string> = {}): Promise<Res> {
    const headers: Record<string, string> = { host: 'weda.test', ...extra };
    let payload: BodyInit | undefined;
    if (body instanceof Uint8Array) payload = body as unknown as BodyInit;
    else if (body !== undefined) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
    if (this.cookie) headers['cookie'] = this.cookie;
    const raw = await handleApi(new Request(`http://weda.test${url}`, { method, headers, ...(payload !== undefined ? { body: payload } : {}) }), this.env.cfg, this.env.svc);
    if (!raw) throw new Error('ruta fuera de la API');
    for (const set of raw.headers.getSetCookie()) {
      const pair = set.split(';')[0]!;
      const i = pair.indexOf('=');
      const name = pair.slice(0, i), value = pair.slice(i + 1);
      if (value) this.jar.set(name, value); else this.jar.delete(name);
    }
    const text = await raw.clone().text();
    let parsed: any = null;
    try { parsed = JSON.parse(text); } catch { /* binario */ }
    return { status: raw.status, body: parsed, headers: raw.headers, raw };
  }
  get = (u: string, h?: Record<string, string>) => this.call('GET', u, undefined, h);
  /** Publicar o pagar una lista de regalos exige la cuenta de cada moneda (2026-11-29). Como una pareja que ya la cargó, el cliente de prueba la
   *  carga sola (primera vez, sin clave) antes de esas llamadas. Las pruebas de la regla misma lo apagan con `autoPayout = false`. */
  autoPayout = true;
  post = async (u: string, b?: unknown, h?: Record<string, string>) => {
    if (this.autoPayout && /^\/api\/(wedding\/publish|checkout|orders)$/.test(u)) await fillMissingPayout(this);
    return this.call('POST', u, b ?? {}, h);
  };
  put = (u: string, b?: unknown, h?: Record<string, string>) => this.call('PUT', u, b, h);
  patch = (u: string, b?: unknown) => this.call('PATCH', u, b);
  del = (u: string) => this.call('DELETE', u);
}

const SUPA = { url: process.env['SUPABASE_URL'] || projectUrlFromDb(process.env['SUPABASE_DB_URL']) || '', key: process.env['SUPABASE_SECRET_KEY'] ?? '', db: process.env['SUPABASE_TEST_DB_URL'] || process.env['SUPABASE_DB_URL'] || '' };
/** true si hay proyecto de desarrollo configurado; sin él, vitest.config.ts saltea las pruebas de servidor. */
export const PG = !!(SUPA.url && SUPA.key && SUPA.db);

/** Cuentas de Supabase con los correos marcados por entorno (`ana+t1a2b3@correo.com`): Auth es uno solo para todo el proyecto. */
class TaggedAccounts implements Accounts {
  readonly created: string[] = [];
  constructor(private inner: Accounts, private tag: string) {}
  private on = (e: string) => e.replace('@', `+${this.tag}@`);
  private off = (e: string) => e.replace(`+${this.tag}@`, '@');
  async create(email: string, password: string) { const r = await this.inner.create(this.on(email), password); this.created.push(r.userId); return { ...r, email: this.off(r.email) }; }
  async signIn(email: string, password: string) { const r = await this.inner.signIn(this.on(email), password); return r && { ...r, email: this.off(r.email) }; }
  async session(token: string) { const r = await this.inner.session(token); return r && { ...r, email: this.off(r.email) }; }
  signOut(token: string) { return this.inner.signOut(token); }
  countOthers(userId: string, token: string) { return this.inner.countOthers(userId, token); }
  closeOthers(userId: string, token: string) { return this.inner.closeOthers(userId, token); }
  checkPassword(userId: string, email: string, password: string) { return this.inner.checkPassword(userId, this.on(email), password); }
  setPassword(userId: string, password: string, keep?: { token: string; email: string }) { return this.inner.setPassword(userId, password, keep && { ...keep, email: this.on(keep.email) }); }
  idByEmail(email: string) { return this.inner.idByEmail(this.on(email)); }
  setBanned(userId: string, banned: boolean) { return this.inner.setBanned(userId, banned); }
  setEmail(userId: string, email: string) { return this.inner.setEmail(userId, this.on(email)); }
  async emailOf(userId: string) { const e = await this.inner.emailOf(userId); return e && this.off(e); }
}

export async function makeEnv(over: Partial<ServerConfig> = {}): Promise<Env> {
  const dir = mkdtempSync(path.join(tmpdir(), 'weda-test-'));
  const cfg: ServerConfig = { cookieSecure: false, requirePaidOrder: false, allowedOrigins: [],
    mail: { from: 'Weda <hola@weda.app>', replyTo: 'hola@weda.app', testOutbox: [] }, publicUrl: 'https://weda.test', secret: 'secreto-de-prueba',
    payments: { provider: 'none', webhookSecret: 'secreto-webhook-de-prueba' }, ...over };
  if (!PG) throw new Error('Las pruebas de servidor necesitan el proyecto de desarrollo de Supabase: SUPABASE_SECRET_KEY y SUPABASE_DB_URL en .env.local.');
  const tag = `t${randomBytes(4).toString('hex')}`;
  const schema = `test_${tag}`;
  const admin = connectPg(SUPA.db, undefined, 1);
  await admin.unsafe(`CREATE SCHEMA ${schema}`);
  const sql = connectPg(SUPA.db, schema, 2);
  // El esquema propio tiene que valer en cada consulta: si el pooler no respeta search_path (modo transacción), las pruebas no pueden aislarse.
  const [cur] = await sql.unsafe('SELECT current_schema() AS s');
  if ((cur as unknown as { s: string }).s !== schema) {
    await sql.end(); await admin.unsafe(`DROP SCHEMA ${schema} CASCADE`); await admin.end();
    throw new Error('Las pruebas necesitan una conexión que respete search_path: usá en SUPABASE_TEST_DB_URL la del «Session pooler» (puerto 5432).');
  }
  await migratePg(sql);
  const db = new PgDb(sql);
  const storage = createClient(SUPA.url, SUPA.key, { auth: { persistSession: false, autoRefreshToken: false } });
  const accounts = new TaggedAccounts(new SupabaseAccounts(SUPA.url, SUPA.key, db), tag);
  const files = new SupabaseFiles(storage, `${schema}/`);
  const svc = new Service(db, cfg, files, accounts);
  const env: Env = {
    svc, cfg, dir, client: () => new Client(env),
    close: async () => {
      for (const bucket of ['media', 'receipts']) {
        const { data } = await storage.storage.from(bucket).list(schema, { limit: 1000 });
        if (data?.length) await storage.storage.from(bucket).remove(data.map(f => `${schema}/${f.name}`));
      }
      await db.close();
      await admin.unsafe(`DROP SCHEMA ${schema} CASCADE`);
      for (const id of accounts.created) await storage.auth.admin.deleteUser(id);
      await admin.end();
      rmSync(dir, { recursive: true, force: true });
    },
  };
  return env;
}

/** Nombres de los archivos guardados de un tipo (comprobantes o fotos) por este entorno en Storage. */
export async function storedFiles(env: Env, kind: 'receipts' | 'media'): Promise<string[]> {
  const f = env.svc.files;
  return f instanceof SupabaseFiles ? f.list(kind) : [];
}

/** Espera a que `fn` devuelva algo que cumpla `ok` (para lo que el servidor hace sin esperar, como registrar un correo). */
export async function eventually<T>(fn: () => Promise<T>, ok: (v: T) => boolean, ms = 10_000): Promise<T> {
  const until = Date.now() + ms;
  let v = await fn();
  while (!ok(v) && Date.now() < until) { await new Promise(r => setTimeout(r, 100)); v = await fn(); }
  return v;
}

export const PASSWORD = 'Clave1234';

export async function signUp(c: Client, email: string) {
  const r = await c.post('/api/auth/register', { email, password: PASSWORD });
  if (r.status !== 201) throw new Error(`registro falló: ${r.status} ${JSON.stringify(r.body)}`);
}

/** Borrador completo de una pareja (lo que hoy guarda el panel en localStorage). */
export function draftFor(first: string, second: string, over: Partial<AppState> = {}): AppState {
  const s = emptyState();
  return {
    ...s, onboarded: true, couple: { first, second }, date: '2027-03-20', planId: 'completo',
    gifts: { ...s.gifts, alias: `${first}.${second}.mp`, items: [
      { id: 'g1', name: 'Cena frente al mar', text: '', amount: 180000, category: 'Luna de miel', icon: 'compass' },
      { id: 'g2', name: 'Spa para dos', text: '', amount: 300000, category: 'Luna de miel', icon: 'compass' },
    ] },
    // Lo mínimo del sitio para publicar (2026-12-07): la fecha y el lugar de al menos un momento.
    site: { ...s.site, rsvp: { ...s.site.rsvp, enabled: true }, events: s.site.events.map((e, i) => (i === 0 ? { ...e, enabled: true, title: 'Ceremonia', name: 'Capilla San Isidro' } : e)) },
    ...over,
  };
}

export async function saveDraft(c: Client, draft: AppState, guests?: unknown) {
  const w = await c.get('/api/wedding');
  const r = await c.put('/api/wedding', { baseRevision: w.body.revision, draft, ...(guests ? { guests } : {}) });
  if (r.status !== 200) throw new Error(`guardado falló: ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
}

/** Publica con el plan del borrador (por defecto Celebración). Sin compuerta de pago alcanza con publicar para operar (BR-62, PAY-01 S-2). */
export async function publishWith(c: Client, draft: AppState) {
  await saveDraft(c, draft);
  const r = await c.post('/api/wedding/publish');
  if (r.status !== 200) throw new Error(`publicación falló: ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
}

export const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

/** Cambia el destino de cobro como lo hace el panel: con la clave y sobre la versión vigente. */
export async function setPayout(c: Client, data: { alias?: string; bank?: string; cbu?: string; holder?: string }, password = PASSWORD) {
  const w = await c.get('/api/wedding');
  return c.post('/api/wedding/payout', { currentPassword: password, baseVersion: w.body.payout.version, ...data });
}

/** Carga la cuenta de cada moneda que muestra la lista, si falta (como la primera carga de una pareja: sin clave). */
export async function fillMissingPayout(c: Client) {
  const w = await c.get('/api/wedding');
  if (w.status !== 200 || !w.body?.draft?.gifts?.items?.length) return;
  const mode = w.body.draft.gifts.currency ?? 'ARS';
  for (const cur of (mode === 'both' ? ['ARS', 'USD'] : [mode]) as ('ARS' | 'USD')[]) {
    const p = cur === 'USD' ? w.body.payoutUsd : w.body.payout;
    if (!p || p.alias) continue;
    const r = await c.call('POST', '/api/wedding/payout', { currency: cur, baseVersion: p.version ?? 0, alias: cur === 'USD' ? 'pareja.dolares' : 'pareja.pesos', bank: '', cbu: '' });
    if (r.status === 403) return;   // en pausa no se puede cargar: la prueba sigue y verifica lo que corresponda
    if (r.status !== 200) throw new Error(`cuenta de cobro falló: ${r.status} ${JSON.stringify(r.body)}`);
  }
}
