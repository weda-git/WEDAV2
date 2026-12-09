// Lectura pública para el renderizado del servidor (título, imagen y contenido del sitio de una pareja). Solo datos publicados.
import type { SiteData } from '@/lib/weda/site-model';
import { getService } from './api';
import { loadConfig } from './config';
import { ApiError } from './errors';

export type PublicLookup =
  | { status: 'live'; site: SiteData }
  | { status: 'locked'; names: string }
  | { status: 'unpublished' }
  | { status: 'missing' };

/** `access` es la cookie de entrada del invitado (SITE-09). Si el sitio tiene contraseña y no hay entrada vigente, solo vuelven los nombres. */
export async function lookupPublicSite(slug: string, access?: string): Promise<PublicLookup> {
  try {
    const r = await (await getService(loadConfig())).getPublicSite(slug, access);
    if ('locked' in r) return { status: 'locked', names: r.names };
    return { status: 'live', site: r.site };
  } catch (e) {
    // Lo publicado no vence (BR-65): un 410 solo puede ser una página que la pareja dio de baja.
    if (e instanceof ApiError && e.status === 410) return { status: 'unpublished' };
    if (e instanceof ApiError && e.status === 404) return { status: 'missing' };
    // Sin base de datos (Supabase sin configurar o sin conexión) no hay sitios publicados: la página sigue con su comportamiento local.
    console.error('No se pudo leer el sitio publicado:', e);
    return { status: 'missing' };
  }
}
