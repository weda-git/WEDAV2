// SITE-09 · Contraseña del sitio. Una contraseña por casamiento, compartida por los invitados. Se guarda solo el hash (scrypt con sal);
// al acertar, el invitado recibe un token firmado con el secreto del servidor que vale 30 días y solo para la versión vigente de la
// contraseña: cambiarla o quitarla invalida todas las entradas anteriores.
import { createHmac, randomBytes, scrypt, timingSafeEqual, type BinaryLike, type ScryptOptions } from 'node:crypto';

// scrypt asíncrono: el cálculo (decenas de ms y ~16 MB) corre fuera del hilo principal y no frena los demás pedidos.
const scryptAsync = (pw: BinaryLike, salt: BinaryLike, keylen: number, opts: ScryptOptions) =>
  new Promise<Buffer>((resolve, reject) => scrypt(pw, salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key))));

export const SITE_ACCESS_DAYS = 30;
export const SITE_PASSWORD_MIN = 4;
export const SITE_PASSWORD_MAX = 64;
const N = 16384, R = 8, P = 1, KEYLEN = 32;

export async function hashSitePassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(pw.normalize('NFC'), salt, KEYLEN, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

export async function verifySitePassword(pw: string, stored: string): Promise<boolean> {
  const [kind, n, r, p, salt, hash] = stored.split('$');
  if (kind !== 'scrypt' || !n || !r || !p || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64url');
  const got = await scryptAsync(pw.normalize('NFC'), Buffer.from(salt, 'base64url'), expected.length, { N: Number(n), r: Number(r), p: Number(p) });
  return got.length === expected.length && timingSafeEqual(got, expected);
}

const mac = (secret: string, body: string) => createHmac('sha256', secret).update(`acceso-sitio|${body}`).digest('base64url');

/** Token de entrada: `version.vence.firma`. La firma cubre el casamiento, así un token no sirve para otro sitio. */
export function siteAccessToken(secret: string, weddingId: string, version: number, now = Date.now()): string {
  const exp = Math.floor(now / 1000) + SITE_ACCESS_DAYS * 86400;
  return `${version}.${exp}.${mac(secret, `${weddingId}|${version}|${exp}`)}`;
}

export function checkSiteAccess(secret: string, weddingId: string, version: number, token: string | undefined, now = Date.now()): boolean {
  if (!token) return false;
  const [v, exp, sig] = token.split('.');
  if (!v || !exp || !sig || Number(v) !== version || !/^\d+$/.test(exp) || Number(exp) * 1000 <= now) return false;
  const want = Buffer.from(mac(secret, `${weddingId}|${version}|${exp}`));
  const got = Buffer.from(sig);
  return got.length === want.length && timingSafeEqual(got, want);
}

/** Nombre de la cookie de un sitio: una por casamiento, así entrar a uno no abre otro. */
export const siteAccessCookie = (slug: string) => `weda_sitio_${slug.replace(/[^a-z0-9-]/gi, '')}`;
