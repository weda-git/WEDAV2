import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { createFileRoute, Link, useNavigate, useRouter } from '@tanstack/react-router';
import { track } from '@/lib/analytics';
import { testimonials } from '@/lib/testimonials';
import { ArrowLeftIcon, ArrowRightIcon, GiftIcon, ReceiptIcon, RsvpIcon, WalletIcon, type WedaIcon } from '@/components/weda-icons';
import { Button } from '@/components/ui/button';
import { GiftDemo, SiteDemo, RsvpDemo } from '@/components/feature-demos';
import { FloatNav } from '@/components/float-nav';
import { LandingPlans } from '@/components/landing-plans';
import { SiteFooter } from '@/components/site-footer';
import { homeJsonLd, pageMeta } from '@/lib/site';
import { useSmoothScroll } from '@/lib/smooth-scroll';
import { useReveal } from '@/lib/reveal';

/* Portada: tres fotos que se van alternando con un fundido (pedido de la dueña, 2026-11-27). La primera carga con prioridad; las otras, después.
   Con «reducir movimiento» queda fija la primera. `pos` es el encuadre en compu y `posM`, en el celular. */
// Orden fijo (pedido de la dueña, 2026-11-28): siempre arranca con el beso en la frente, después las manos y por último la pareja caminando.
const HERO_PHOTOS = [
  { src: '/hero-beso.webp', w: 1330, h: 2000, pos: '50% 24%', posM: '56% 50%', dim: .82 },
  { src: '/hero-manos.webp', w: 1333, h: 2000, pos: '50% 40%', posM: '42% 50%', dim: .74 },
  { src: '/hero-pareja-campo.jpg', w: 1180, h: 690, pos: '50% 20%', posM: '50% 50%' },
];
const HERO_EVERY = 9000;
function HeroSlides() {
  const [i, setI] = useState(0);
  // Las fotos 2 y 3 se piden recién cuando la primera ya cargó (auditoría 2026-12-04): antes bajaban ~550 KB juntas con la portada y le
  // competían en el celular. Aparecen a los 9 s, así que llegan con tiempo.
  const [rest, setRest] = useState(false);
  useEffect(() => {
    let t: number | undefined;
    const go = () => { t = window.setTimeout(() => setRest(true), 1200); };
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
    return () => { window.removeEventListener('load', go); if (t !== undefined) window.clearTimeout(t); };
  }, []);
  useEffect(() => {
    // Rota solo cuando las otras fotos ya están en la página: si no, la portada se fundiría a una foto que todavía no existe.
    if (!rest || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setI(n => (n + 1) % HERO_PHOTOS.length), HERO_EVERY);
    return () => window.clearInterval(id);
  }, [rest]);
  return <>{HERO_PHOTOS.map((p, n) => (n > 0 && !rest) ? null : (
    <img key={p.src} className={`hero-image hero-photo hero-slide${n === i ? ' is-on' : ''}`} src={p.src} alt="" width={p.w} height={p.h}
      style={{ ['--pos' as string]: p.pos, ['--pos-m' as string]: p.posM, ['--dim' as string]: ('dim' in p ? p.dim : .86) } as React.CSSProperties}
      {...(n === 0 ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })} decoding="async" aria-hidden="true" />
  ))}</>;
}

export const Route = createFileRoute('/')({
  head: () => {
    const { meta, links } = pageMeta({
      title: 'Weda • Lista de regalos y sitio para tu casamiento',
      description: 'Creá tu lista de regalos, compartí el sitio de tu casamiento y organizá las confirmaciones de tus invitados, todo en un solo lugar. Weda, la plataforma para casamientos.',
      ogDescription: 'Creá tu lista de regalos, compartí el sitio de tu casamiento y organizá las confirmaciones de tus invitados, todo en un solo lugar.',
      path: '/',
    });
    return { meta, links, scripts: homeJsonLd().map(d => ({ type: 'application/ld+json', children: JSON.stringify(d) })) };
  },
  // «?cuenta=crear» / «?cuenta=ingresar»: el formulario de cuenta abierto encima de la landing (sin salir de ella ni recargarla).
  validateSearch: (q: Record<string, unknown>): { cuenta?: 'crear' | 'ingresar' } => (q['cuenta'] === 'crear' || q['cuenta'] === 'ingresar' ? { cuenta: q['cuenta'] } : {}),
  component: Index,
});
const AccountOverlay = lazy(() => import('@/components/account-overlay'));
const features = [
  { title: 'Lista de regalos', note: 'Creen su lista con regalos y proyectos que quieran compartir con sus invitados.', icon: <GiftDemo /> },
  { title: 'Sitio del casamiento', note: 'Compartan la fecha, los lugares, las fotos y todos los detalles del evento.', icon: <SiteDemo /> },
  { title: 'Confirmación de asistencia', note: 'Reciban las respuestas de sus invitados y organicen quiénes los acompañarán.', icon: <RsvpDemo /> },
];
// CTA de la landing. Cada uno tiene un destino real (una sección de esta página o una ruta existente);
// si todavía no hay una pantalla a la que llevar (registro, pago), se muestra como botón inactivo.
type SeedLinkProps = { children: React.ReactNode; pill?: boolean; href?: string; to?: '/ejemplo' | '/ejemplo/regalos' | '/crear/cuenta'; disabled?: boolean };
function SeedLink({ children, pill = false, href, to, disabled }: SeedLinkProps) {
  const content = pill ? children : <><span>{children}</span><ArrowRightIcon size={15} /></>;
  const variant = pill ? 'seed' : 'seedLink';
  if (disabled) return <Button variant={variant} type="button" disabled>{content}</Button>;
  if (to === '/crear/cuenta') return <Button variant={variant} asChild><Link to="/" search={{ cuenta: 'crear' }} resetScroll={false}>{content}</Link></Button>;
  if (to) return <Button variant={variant} asChild><Link to={to}>{content}</Link></Button>;
  return <Button variant={variant} asChild><a href={href}>{content}</a></Button>;
}
/* Antes: cuatro «testimonios» de parejas inventadas (nombres y fotos ficticios). Publicar experiencias de clientes que no existen puede ser publicidad
   engañosa (Ley 24.240): hasta tener testimonios reales y con consentimiento, la sección muestra lo que Weda hace, sin fingir clientes
   (auditoría 2026-10-28, docs/auditoria-ux-conversion/findings.md F-10). Cada frase describe una función que existe hoy. */
const benefits: { text: string; title: string; Icon: WedaIcon }[] = [
  { text: 'Tu lista de regalos y tu invitación, en un solo link para compartir con todos tus invitados.', title: 'Un solo link', Icon: GiftIcon },
  { text: 'Ves quién te regaló, qué regalos eligió, el monto, la fecha, su mensaje y el comprobante de la transferencia.', title: 'Regalos con comprobante', Icon: ReceiptIcon },
  { text: 'Tus invitados confirman desde la página y las respuestas se suman solas a tu lista de invitados.', title: 'Confirmaciones en un lugar', Icon: RsvpIcon },
  { text: 'Los regalos van directo a tu cuenta: Weda no cobra comisión ni pasa por el dinero.', title: 'Sin comisión', Icon: WalletIcon },
];
function Benefits() {
  // Una frase a la vez, en grande, con flechas para pasar de una a otra. Todas ocupan la misma celda: la sección no cambia de alto al pasar.
  const [i, setI] = useState(0);
  const n = benefits.length;
  const go = (d: number) => setI(v => (v + d + n) % n);
  const b = benefits[i]!;
  const num = (v: number) => String(v).padStart(2, '0');
  return (
    <div className="tq" role="group" aria-roledescription="carrusel" aria-label="Por qué Weda">
      <p className="tq-label">/Por qué Weda</p>
      <div className="tq-quotes">
        {benefits.map((q, k) => <p key={q.title} className={`tq-text${k === i ? ' on' : ''}`} aria-hidden={k === i ? undefined : true}>{q.text}</p>)}
      </div>
      <div className="tq-rule" aria-hidden="true"><i style={{ width: `${100 / n}%`, transform: `translateX(${i * 100}%)` }} /></div>
      <div className="tq-foot">
        <div className="tq-who" aria-live="polite">
          <span className="tq-ico" aria-hidden="true"><b.Icon size={22} strokeWidth={1.6} /></span>
          <p className="tq-cap"><strong>{b.title}</strong><span>{num(i + 1)} / {num(n)}</span></p>
        </div>
        <div className="tq-nav">
          <button type="button" onClick={() => go(-1)} aria-label="Anterior"><ArrowLeftIcon size={18} aria-hidden="true" /></button>
          <button type="button" onClick={() => go(1)} aria-label="Siguiente"><ArrowRightIcon size={18} aria-hidden="true" /></button>
        </div>
      </div>
    </div>
  );
}
function Testimonials() {
  // Una cita a la vez, en grande, con flechas para pasar de una a otra (vuelve el diseño anterior, ahora sobre blanco: pedido de la dueña, 2026-11-03).
  // Todas las citas ocupan la misma celda: la sección no cambia de alto al pasar.
  const [i, setI] = useState(0);
  const n = testimonials.length;
  const go = (d: number) => setI(v => (v + d + n) % n);
  const t = testimonials[i]!;
  const num = (v: number) => String(v).padStart(2, '0');
  return (
    <div className="tq is-dark" role="group" aria-roledescription="carrusel" aria-label="Testimonios">
      <p className="tq-label">/Testimonios</p>
      <span className="tq-mark" aria-hidden="true">“</span>
      <div className="tq-quotes">
        {testimonials.map((q, k) => <blockquote key={q.who} className={k === i ? 'on' : undefined} aria-hidden={k === i ? undefined : true}>{q.quote}</blockquote>)}
      </div>
      <div className="tq-rule" aria-hidden="true"><i style={{ width: `${100 / n}%`, transform: `translateX(${i * 100}%)` }} /></div>
      <div className="tq-foot">
        <figure className="tq-who" aria-live="polite">
          <figcaption><strong>{t.who}</strong><span>{num(i + 1)} / {num(n)}</span></figcaption>
        </figure>
        <div className="tq-nav">
          <button type="button" onClick={() => go(-1)} aria-label="Testimonio anterior"><ArrowLeftIcon size={18} aria-hidden="true" /></button>
          <button type="button" onClick={() => go(1)} aria-label="Testimonio siguiente"><ArrowRightIcon size={18} aria-hidden="true" /></button>
        </div>
      </div>
    </div>
  );
}
/** Corta el menú de «Guardar imagen» y el arrastre cuando el toque o el clic cae sobre una foto o un video. */
function blockMedia(e: React.SyntheticEvent) {
  const t = e.target as HTMLElement;
  if (t.closest('img, video, picture')) e.preventDefault();
}
function Index() {
  useSmoothScroll();
  useReveal();
  useEffect(() => { track('landing_viewed'); }, []);
  const router = useRouter();
  const navigate = useNavigate();
  const { cuenta } = Route.useSearch();
  const closeAccount = useCallback(() => { void navigate({ to: '/', search: {}, resetScroll: false, replace: true }); }, [navigate]);
  // «Crear mi evento» es el paso principal: con la página ya cargada y el navegador libre, su formulario se deja bajado para que al tocar se abra sin espera.
  useEffect(() => {
    if (window.self !== window.top) return;
    const pre = () => { void import('@/components/account-overlay').catch(() => {}); void router.preloadRoute({ to: '/crear/cuenta' }).catch(() => {}); };
    if (document.readyState === 'complete') pre(); else window.addEventListener('load', pre, { once: true });
    return () => window.removeEventListener('load', pre);
  }, [router]);
  return <>
    <a className="skip-link" href="#main">Ir al contenido</a>
    <Link to="/encontrar" className="announcement">¿Invitado? Encontrá una lista de regalos <ArrowRightIcon size={11} className="ml-1"/></Link>
    <FloatNav onLanding />
    {/* Fotos sin «Guardar imagen» (pedido de la dueña, 2026-12-04): ni clic derecho ni mantener apretado ni arrastrar sobre fotos y videos. */}
    <main id="main" className="lp-protect" onContextMenu={blockMedia} onDragStart={blockMedia}>
    <section className="seed-hero" id="top">
      <HeroSlides />
      <div className="hero-inner"><div className="hero-copy"><h1>Tu casamiento empieza antes del gran día.</h1><p>Creá el sitio de tu casamiento, armá tu lista de regalos y organizá tus invitados.</p><div className="hero-actions"><SeedLink pill to="/crear/cuenta">Crear mi evento</SeedLink><Button variant="seedLink" asChild><Link to="/ejemplo"><span>Ver ejemplo</span><ArrowRightIcon size={15}/></Link></Button></div></div></div>
    </section>
    <section className="products-section" id="products"><div className="section-inner">
      <div className="feat-head"><h2>Todo para compartir su casamiento.</h2><div className="feat-head-side"><p>Regalos, información del evento y confirmaciones, en un solo lugar.</p><div className="feat-cta"><SeedLink to="/crear/cuenta">Crear mi evento</SeedLink></div></div></div>
      <div className="feat-grid">{features.map((f)=><Link to="/" search={{ cuenta: 'crear' }} resetScroll={false} className="feat-card is-link" key={f.title}><span className="feat-stage fd-stage" aria-hidden="true">{f.icon}</span><h3>{f.title}</h3><p>{f.note}</p></Link>)}</div>
    </div></section>
    {/* La foto queda fija en la pantalla y la sección se mueve encima, como una ventana (pedido de la dueña, 2026-11-20). */}
    <section className="viacap-section" id="por-que-weda"><div className="tq-bg" aria-hidden="true"/><div className="section-inner">{testimonials.length > 0 ? <Testimonials/> : <Benefits/>}</div></section>
    <LandingPlans />
    {/* Cierre antes del pie: una frase grande con la acción principal y el acceso para invitados. */}
    <section className="closing-section" aria-labelledby="closing-title"><div className="section-inner closing-inner">
      <h2 id="closing-title">Empezá a armar tu casamiento hoy.</h2>
      <div className="closing-actions"><SeedLink pill to="/crear/cuenta">Crear mi evento</SeedLink></div>
    </div></section>
    </main>
    <SiteFooter />
    {cuenta && <Suspense fallback={null}><AccountOverlay mode={cuenta === 'ingresar' ? 'login' : 'signup'} onClose={closeAccount} /></Suspense>}
  </>;
}
