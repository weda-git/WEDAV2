// Configuración del servidor, leída del entorno. Nada de esto llega al cliente (solo VITE_* se publica). Ver docs/backend-readiness.md.
const env = (k: string): string | undefined => {
  const v = process.env[k];
  return v && v.trim() !== '' ? v.trim() : undefined;
};

export type ServerConfig = {
  /** Cookies con atributo Secure (obligatorio en producción con HTTPS). */
  cookieSecure: boolean;
  /** Si es true, publicar exige una orden de compra en estado «paid». Mientras no haya proveedor de pagos queda en false (decisión comercial pendiente). */
  requirePaidOrder: boolean;
  /** Orígenes extra aceptados para escrituras (además del propio host). */
  allowedOrigins: string[];
  /** Correo saliente. Sin `resendApiKey` no se envía nada: cada intento queda en `mail_log` como «skipped» (ver docs/datos-personales.md). */
  mail: { resendApiKey?: string | undefined; from: string; replyTo: string; /** SOLO PRUEBAS: si existe, los correos se guardan acá completos en vez de enviarse (adaptador de prueba). */ testOutbox?: { kind: string; to: string; subject: string; text: string }[] | undefined };
  /** Dirección pública del sitio, para armar los enlaces de los correos (comprobante, baja). */
  publicUrl: string;
  /** Secreto del servidor para firmar los enlaces de baja de novedades. En producción es obligatorio y largo. */
  secret: string;
  /** Proveedor de pagos. 'none': no se cobra (publicar no exige pago salvo `requirePaidOrder`). 'test': adaptador de PRUEBA, nunca cobra
   *  (página /pago-de-prueba); jamás en producción real. 'mercadopago': cobro real con Checkout Pro (PAY-06). */
  payments: {
    provider: 'none' | 'test' | 'mercadopago';
    /** Clave secreta de las notificaciones: la del adaptador de prueba o la del webhook de Mercado Pago (`MP_WEBHOOK_SECRET`). */
    webhookSecret: string;
    /** PAY-06: Access Token de Mercado Pago (`MP_ACCESS_TOKEN`). Solo del servidor. */
    mpAccessToken?: string | undefined;
    /** PAY-06: dirección de aviso de pagos, si no es la de `publicUrl` (`MP_NOTIFICATION_URL`). Sirve para probar en una Preview protegida
     *  de Vercel, con `?x-vercel-protection-bypass=…`. Es secreta: puede llevar la clave de Vercel. */
    mpNotificationUrl?: string | undefined;
    /** SOLO PRUEBAS: reemplaza `fetch` para simular la API de Mercado Pago. */
    fetch?: typeof fetch | undefined;
  };
  /** Supabase (OPS-08, D-07): base PostgreSQL, cuentas (Auth) y archivos (Storage). Sin estas variables la API responde 503 (el resto del
   *  sitio sigue andando). Todas son de servidor: ninguna llega al navegador. */
  supabase?: { url: string; secretKey: string; dbUrl: string } | undefined;
  /** ADM-01: correo de la única cuenta administradora (`WEDA_ADMIN_EMAIL`). Sin él, la administración no existe (404). */
  adminEmail?: string | undefined;
};

/** Dirección del proyecto a partir de la conexión del pooler, cuyo usuario es `postgres.<id del proyecto>`. */
export function projectUrlFromDb(dbUrl: string | undefined): string | undefined {
  const ref = dbUrl ? /^postgres(?:ql)?:\/\/postgres\.([a-z0-9]+)[:@]/.exec(dbUrl)?.[1] : undefined;
  return ref ? `https://${ref}.supabase.co` : undefined;
}

/** Todas juntas o ninguna: una configuración a medias es un error. SUPABASE_URL se deduce de la conexión si falta. */
function supabaseConfig(): ServerConfig['supabase'] {
  const dbUrl = env('SUPABASE_DB_URL'), secretKey = env('SUPABASE_SECRET_KEY');
  const url = env('SUPABASE_URL') ?? projectUrlFromDb(dbUrl);
  if (!url && !secretKey && !dbUrl) return undefined;
  if (!url || !secretKey || !dbUrl) throw new Error('Supabase: faltan variables. Hacen falta SUPABASE_URL, SUPABASE_SECRET_KEY y SUPABASE_DB_URL (ver .env.example).');
  return { url: url.replace(/\/+$/, ''), secretKey, dbUrl };
}

/** PAY-06: con Mercado Pago, el Access Token y la clave del webhook son obligatorios (sin ellos no se podría verificar ningún pago). */
function paymentsConfig(): ServerConfig['payments'] {
  const p = env('WEDA_PAYMENTS_PROVIDER');
  if (p === 'mercadopago') {
    const mpAccessToken = env('MP_ACCESS_TOKEN') ?? fail('MP_ACCESS_TOKEN');
    const webhookSecret = env('MP_WEBHOOK_SECRET') ?? fail('MP_WEBHOOK_SECRET');
    return { provider: 'mercadopago', webhookSecret, mpAccessToken, mpNotificationUrl: env('MP_NOTIFICATION_URL') };
  }
  return { provider: p === 'test' ? 'test' : 'none', webhookSecret: env('WEDA_PAYMENTS_WEBHOOK_SECRET') ?? env('WEDA_SECRET') ?? 'secreto-solo-para-desarrollo' };
}

const fail = (k: string): never => { throw new Error(`Falta la variable de entorno ${k} (obligatoria en producción).`); };

export function loadConfig(): ServerConfig {
  return {
    cookieSecure: env('WEDA_COOKIE_SECURE') ? env('WEDA_COOKIE_SECURE') === 'true' : process.env['NODE_ENV'] === 'production',
    // Con un proveedor de pagos configurado, publicar SIEMPRE exige un pago confirmado por el servidor.
    requirePaidOrder: env('WEDA_REQUIRE_PAID_ORDER') === 'true' || env('WEDA_PAYMENTS_PROVIDER') === 'test' || env('WEDA_PAYMENTS_PROVIDER') === 'mercadopago',
    allowedOrigins: (env('WEDA_ALLOWED_ORIGINS') ?? '').split(',').map(s => s.trim()).filter(Boolean),
    mail: { resendApiKey: env('RESEND_API_KEY'), from: env('WEDA_MAIL_FROM') ?? 'Weda <hola@weda.app>', replyTo: env('WEDA_MAIL_REPLY_TO') ?? 'hola@weda.app' },
    publicUrl: (env('WEDA_PUBLIC_URL') ?? env('VITE_SITE_URL') ?? 'http://localhost:8090').replace(/\/+$/, ''),
    secret: env('WEDA_SECRET') ?? (process.env['NODE_ENV'] === 'production' ? fail('WEDA_SECRET') : 'secreto-solo-para-desarrollo'),
    payments: paymentsConfig(),
    supabase: supabaseConfig(),
    adminEmail: env('WEDA_ADMIN_EMAIL')?.toLowerCase(),
  };
}
