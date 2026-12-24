// Servidor de la auditoría: la compilación de producción (.output) contra el esquema aislado, con pagos de PRUEBA, sin correo y sin Google.
// Uso: node auditoria-extrema/motor/servidor.mjs  (puerto 8095). Requiere `entorno.mjs crear` y `VITE_GOOGLE_MAPS_KEY= npm run build`.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { supa, state, withSchema } from './entorno.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const s = supa(), st = state();
if (!st) throw new Error('Primero: node auditoria-extrema/motor/entorno.mjs crear');
const port = process.env.AUDIT_PORT ?? '8095';
const child = spawn(process.execPath, [path.join(root, '.output/server/index.mjs')], {
  cwd: root, stdio: 'inherit',
  env: {
    PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: 'production', PORT: port, HOST: '127.0.0.1',
    SUPABASE_URL: s.url, SUPABASE_SECRET_KEY: s.key, SUPABASE_DB_URL: withSchema(s.db, st.schema),
    WEDA_PAYMENTS_PROVIDER: 'test', WEDA_SECRET: 'secreto-solo-para-la-auditoria-local', WEDA_COOKIE_SECURE: 'false',
    WEDA_PUBLIC_URL: `http://127.0.0.1:${port}`, RESEND_API_KEY: '',
  },
});
child.on('exit', code => process.exit(code ?? 0));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
