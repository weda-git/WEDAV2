// Entorno AISLADO de la auditoría extrema. Nunca imprime secretos.
//  node auditoria-extrema/motor/entorno.mjs crear   → crea el esquema audit_<tag> en el proyecto de Supabase y guarda el tag en .entorno.json
//  node auditoria-extrema/motor/entorno.mjs borrar  → borra el esquema, los archivos subidos bajo su carpeta y las cuentas @weda-audit.test
// El servidor de la auditoría (servidor.mjs) se conecta con search_path=audit_<tag>,public: la API migra ese esquema y no toca el público.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import postgres from 'postgres';
import { createClient } from '@supabase/supabase-js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const STATE = path.join(here, '.entorno.json');
export const AUDIT_DOMAIN = 'weda-audit.test';

export function supa() {
  const env = loadEnv('development', root, 'SUPABASE_');
  const raw = env.SUPABASE_TEST_DB_URL || env.SUPABASE_DB_URL;
  // Siempre el Session pooler (5432): el de transacciones (6543) puede no respetar search_path y mandar datos al esquema público.
  const u = raw ? new URL(raw) : null; if (u && u.port === '6543') u.port = '5432';
  const db = u?.toString();
  const ref = /postgres\.([a-z0-9]+)[:@]/.exec(db ?? '')?.[1];
  const url = env.SUPABASE_URL || (ref ? `https://${ref}.supabase.co` : '');
  if (!db || !env.SUPABASE_SECRET_KEY || !url) throw new Error('Faltan variables de Supabase en .env.local');
  return { db, key: env.SUPABASE_SECRET_KEY, url, usesTestUrl: !!env.SUPABASE_TEST_DB_URL, port: new URL(db).port };
}
export const withSchema = (db, schema) => `${db}${db.includes('?') ? '&' : '?'}search_path=${schema},public`;
export const state = () => (existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : null);

async function crear() {
  const s = supa();
  const tag = randomBytes(4).toString('hex');
  const schema = `audit_${tag}`;
  const admin = postgres(s.db, { prepare: false, max: 1, onnotice: () => {} });
  await admin.unsafe(`CREATE SCHEMA ${schema}`);
  await admin.end();
  const sql = postgres(withSchema(s.db, schema), { prepare: false, max: 1, onnotice: () => {} });
  const [r] = await sql.unsafe('SELECT current_schema() AS s');
  await sql.end();
  if (r.s !== schema) throw new Error(`El pooler no respeta search_path (puerto ${s.port}). Hace falta el Session pooler (5432).`);
  writeFileSync(STATE, JSON.stringify({ tag, schema, createdAt: new Date().toISOString() }, null, 2));
  console.log(JSON.stringify({ ok: true, schema, port: s.port, usesTestUrl: s.usesTestUrl }));
}

async function borrar() {
  const s = supa(); const st = state();
  const client = createClient(s.url, s.key, { auth: { persistSession: false, autoRefreshToken: false } });
  let users = 0;
  for (let page = 1; page < 200; page++) {
    const { data, error } = await client.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const mine = data.users.filter(u => u.email?.endsWith(`@${AUDIT_DOMAIN}`));
    for (const u of mine) { await client.auth.admin.deleteUser(u.id); users++; }
    if (data.users.length < 1000) break;
  }
  let files = 0;
  if (st) {
    // Archivos que subió la auditoría (comprobantes y fotos), antes de borrar las tablas que los nombran.
    const q = postgres(withSchema(s.db, st.schema), { prepare: false, max: 1, onnotice: () => {} });
    const receipts = await q.unsafe('SELECT storage_key AS k FROM receipts').catch(() => []);
    const drafts = await q.unsafe('SELECT draft::text AS d FROM weddings').catch(() => []);
    await q.end();
    const media = [...new Set(drafts.flatMap(r => [...String(r.d).matchAll(/\/api\/media\/([A-Za-z0-9._-]+)/g)].map(m => m[1])))];
    if (receipts.length) { await client.storage.from('receipts').remove(receipts.map(r => r.k)); files += receipts.length; }
    if (media.length) { await client.storage.from('media').remove(media); files += media.length; }
    const admin = postgres(s.db, { prepare: false, max: 1, onnotice: () => {} });
    await admin.unsafe(`DROP SCHEMA IF EXISTS ${st.schema} CASCADE`);
    await admin.end();
  }
  console.log(JSON.stringify({ ok: true, schemaDropped: st?.schema ?? null, usersDeleted: users, filesDeleted: files }));
}

const cmd = process.argv[2];
if (cmd === 'crear') await crear();
else if (cmd === 'borrar') await borrar();
else if (cmd === 'estado') console.log(JSON.stringify(state()));
if (cmd === 'verificar') {
  const s = supa(), st = state();
  const sql = postgres(withSchema(s.db, st.schema), { prepare: false, max: 5, onnotice: () => {} });
  const rows = await Promise.all(Array.from({ length: 60 }, () => sql.unsafe('SELECT current_schema() AS s')));
  await sql.end();
  const bad = rows.filter(([r]) => r.s !== st.schema).length;
  console.log(JSON.stringify({ port: s.port, checks: rows.length, wrongSchema: bad }));
}
