// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { checkSiteAccess, hashSitePassword, siteAccessCookie, siteAccessToken, verifySitePassword } from '@/server/site-access';

describe('SITE-09 · contraseña del sitio (funciones puras)', () => {
  it('el hash lleva sal: la misma contraseña da hashes distintos y ninguno la contiene', async () => {
    const a = await hashSitePassword('Nuestra boda'), b = await hashSitePassword('Nuestra boda');
    expect(a).not.toBe(b);
    expect(a).not.toContain('Nuestra');
    expect(await verifySitePassword('Nuestra boda', a)).toBe(true);
    expect(await verifySitePassword('nuestra boda', a)).toBe(false);
    expect(await verifySitePassword('Nuestra boda', 'basura')).toBe(false);
  });

  it('el token vale para ese casamiento y esa versión, hasta que vence', () => {
    const t0 = Date.UTC(2026, 11, 7);
    const tok = siteAccessToken('s3cr3t', 'wed_1', 2, t0);
    expect(checkSiteAccess('s3cr3t', 'wed_1', 2, tok, t0)).toBe(true);
    expect(checkSiteAccess('s3cr3t', 'wed_1', 3, tok, t0)).toBe(false);                       // cambió la contraseña
    expect(checkSiteAccess('s3cr3t', 'wed_2', 2, tok, t0)).toBe(false);                       // otro sitio
    expect(checkSiteAccess('otro', 'wed_1', 2, tok, t0)).toBe(false);                         // otro secreto
    expect(checkSiteAccess('s3cr3t', 'wed_1', 2, tok, t0 + 31 * 86400_000)).toBe(false);     // vencido
    const [v, exp] = tok.split('.');
    expect(checkSiteAccess('s3cr3t', 'wed_1', 2, `${v}.${Number(exp) + 999999}.${tok.split('.')[2]}`, t0)).toBe(false); // vencimiento alterado
    expect(checkSiteAccess('s3cr3t', 'wed_1', 2, undefined, t0)).toBe(false);
  });

  it('el nombre de la cookie solo usa caracteres seguros', () => {
    expect(siteAccessCookie('ana-y-luis')).toBe('weda_sitio_ana-y-luis');
    expect(siteAccessCookie('a;b=c')).toBe('weda_sitio_abc');
  });
});
