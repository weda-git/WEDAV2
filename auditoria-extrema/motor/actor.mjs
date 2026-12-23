// El «actor»: ejecuta acciones REALES en la app (Playwright) y, a la vez, lleva un modelo conductual del tiempo que le llevaría a esa persona.
// Dos relojes separados, que nunca se mezclan:
//  · tecnico (ms): lo que tarda la app en responder y la automatización en actuar. Medido.
//  · conductual (s): estimación de lectura, decisión y escritura según el perfil. MODELO, no evidencia humana.
// Las fricciones se registran con su evidencia (pantalla, ruta, captura). Un selector que no aparece se marca como «no_encontrado»: antes de
// contarlo como problema del producto, el piloto valida que el selector sea correcto (ver informe, fase 7).
import path from 'node:path';

export class Friccion extends Error {
  constructor(tipo, detalle, extra = {}) { super(`${tipo}: ${detalle}`); this.tipo = tipo; this.detalle = detalle; this.extra = extra; }
}
export class Abandono extends Error {
  constructor(motivo, detalle) { super(`abandono: ${motivo}`); this.motivo = motivo; this.detalle = detalle; }
}

const words = s => (s.match(/[\p{L}\p{N}$]+/gu) ?? []).length;

export class Actor {
  constructor({ page, perfil, rng, run, dirCapturas }) {
    this.page = page; this.p = perfil; this.rng = rng; this.run = run; this.dir = dirCapturas;
    this.conductual = 0;          // segundos estimados
    this.pasos = [];              // { paso, ms, conductual, ok }
    this.fricciones = [];         // { tipo, paso, pantalla, ruta, detalle, captura }
    this.pantallas = [];          // rutas visitadas, en orden
    this.interacciones = 0; this.retrocesos = 0; this.erroresCarga = 0; this.reintentos = 0; this.toquesAmbiguos = 0;
    this.revisadas = new Set();
    this.pasoActual = '';
    this.presupuesto = perfil.paciencia;
    this.hitos = {};
    this.datos = {};
    this.tareas = [];
  }

  get touch() { return this.p.dispositivo !== 'desktop'; }
  ruta() { try { const u = new URL(this.page.url()); return u.pathname + u.search; } catch { return ''; } }

  /** Un paso con nombre: mide su tiempo técnico y conductual. */
  async paso(nombre, fn) {
    const prev = this.pasoActual; this.pasoActual = nombre;
    const t0 = Date.now(), c0 = this.conductual;
    try { const r = await fn(); this.pasos.push({ paso: nombre, ms: Date.now() - t0, conductual: +(this.conductual - c0).toFixed(1), ok: true }); return r; }
    catch (e) { this.pasos.push({ paso: nombre, ms: Date.now() - t0, conductual: +(this.conductual - c0).toFixed(1), ok: false, error: String(e.message ?? e).slice(0, 200) }); throw e; }
    finally { this.pasoActual = prev; }
  }

  async friccion(tipo, detalle, { captura = true, extra = {} } = {}) {
    let file = null;
    if (captura && this.dir) {
      file = `${this.run.id}-${this.fricciones.length + 1}-${tipo}.png`;
      await this.page.screenshot({ path: path.join(this.dir, file) }).catch(() => { file = null; });
    }
    this.fricciones.push({ tipo, paso: this.pasoActual, ruta: this.ruta(), detalle: String(detalle).slice(0, 300), captura: file, ...extra });
  }

  /** Empieza una tarea nueva: la paciencia se mide por tarea (registrarse, elegir plan, cargar el cobro…), no por todo el recorrido. */
  tarea(nombre) { this.tareas.push({ tarea: nombre, desde: +this.conductual.toFixed(1) }); this.presupuesto = this.conductual + this.p.paciencia; }

  /** Presupuesto de paciencia (modelo). Con intención baja, cada duda puede terminar en abandono. */
  controlar(motivo = 'paciencia') {
    if (this.conductual > this.presupuesto) throw new Abandono(motivo, `tiempo estimado ${Math.round(this.conductual)} s > paciencia ${this.presupuesto} s`);
  }
  duda(detalle) {
    this.conductual += 4;
    const p = this.p.intencion === 'baja' ? 0.25 : this.p.intencion === 'media' ? 0.08 : 0.02;
    if (this.rng() < p) throw new Abandono('duda', detalle);
  }

  /** Lee la pantalla según su modo de lectura. Devuelve el texto visible (para buscar cosas en él). */
  async leer(nombre) {
    const r = this.ruta(); if (r && this.pantallas.at(-1) !== r) { this.pantallas.push(r); this.llegada = Date.now(); this.cLlegada = this.conductual; this.escribio = false; }
    const t = await this.page.evaluate(() => {
      const inView = e => { const b = e.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight && b.width > 0; };
      // Con un diálogo abierto, la persona lee el diálogo (el de más arriba), no la página de atrás.
      const dlgs = [...document.querySelectorAll('[role=dialog]')].filter(d => d.getBoundingClientRect().width > 0);
      const root = dlgs.at(-1) ?? document;
      // Solo hojas de texto (sin hijos con texto propio) para no contar dos veces el mismo texto anidado.
      const vis = [...root.querySelectorAll('h1,h2,h3,p,li,label,button,a,dt,dd,td,th,legend,span')].filter(inView).filter(e => ![...e.children].some(c => c.innerText && c.innerText.trim()));
      return { all: document.body.innerText, view: vis.map(e => e.innerText).join(' '), heads: vis.filter(e => /^(H1|H2|H3|BUTTON|A|LABEL)$/.test(e.tagName)).map(e => e.innerText).join(' ') };
    }).catch(() => ({ all: '', view: '', heads: '' }));
    const w = this.p.lectura === 'todo' ? words(t.view) : this.p.lectura === 'parcial' ? words(t.heads) : Math.min(8, words(t.heads));
    this.conductual += (w / this.p.ppm) * 60 + (this.p.exp <= 2 ? 2 : 0.8);
    await this.revisar(nombre);
    this.controlar();
    return t.all;
  }

  pensar(opciones = 2) {
    let s = 1.2 + opciones * 0.7;
    if (this.p.exp <= 2) s *= 1.5;
    if (this.p.confirmacion) s *= 1.6;
    if (this.p.lectura === 'nada') s *= 0.6;
    this.conductual += s; this.controlar();
  }

  /** Busca un elemento como lo haría la persona: si no aparece en un tiempo razonable, es «no encontrado». */
  async encontrar(loc, etiqueta, { timeout } = {}) {
    const lim = timeout ?? (this.p.red === '3g' || this.p.red === 'latencia' ? 25_000 : 15_000);
    try { await loc.first().waitFor({ state: 'visible', timeout: lim }); return loc.first(); }
    catch { throw new Friccion('no_encontrado', etiqueta); }
  }

  /** Toca un elemento. Antes, calcula si un toque impreciso caería en otro elemento (toque ambiguo): se registra, no se ejecuta. */
  async tocar(loc, etiqueta, { buscar = true } = {}) {
    const el = buscar ? await this.encontrar(loc, etiqueta) : loc.first();
    this.interacciones++;
    if (this.touch) {
      const info = await el.evaluate((e, off) => {
        const b = e.getBoundingClientRect();
        const pts = [[b.left + b.width / 2 + off, b.top + b.height / 2], [b.left + b.width / 2, b.top + b.height / 2 + off], [b.left + b.width / 2, b.top + b.height / 2 - off]];
        const other = pts.map(([x, y]) => document.elementFromPoint(x, y)).find(h => h && !e.contains(h) && !h.contains(e) && h.closest('a,button,input,select,[role=button],[role=tab],label'));
        return { w: Math.round(b.width), h: Math.round(b.height), vecino: other ? (other.closest('a,button,input,select,[role=button],[role=tab],label').getAttribute('aria-label') || other.innerText || '').trim().slice(0, 40) : null };
      }, 14).catch(() => null);
      if (info) {
        if (info.w < 44 || info.h < 44) {
          const pMiss = (info.w < 32 || info.h < 32 ? 0.18 : 0.08) * (this.p.exp <= 2 ? 1.6 : 1) * (this.p.impulsivo ? 1.5 : 1);
          if (this.rng() < pMiss) { this.toquesAmbiguos++; this.conductual += 3; await this.friccion('toque_chico', `${etiqueta} (${info.w}×${info.h}px)${info.vecino ? `, vecino: ${info.vecino}` : ''}`, { captura: false }); }
        }
      }
    }
    this.conductual += this.p.impulsivo ? 0.4 : 0.9;
    // Igual que al escribir: el primer toque en una pantalla llega después de mirarla (tiempo real, tope 6 s). Sin esto, el motor toca
    // a los 100 ms de cargar, antes de que la página responda, algo que una persona no hace.
    await this.esperarLectura();
    await el.click({ timeout: 15_000 }).catch(async e => { throw new Friccion(/disabled|not enabled/i.test(String(e)) ? 'boton_deshabilitado' : 'no_responde', etiqueta); });
    this.controlar();
  }

  async esperarLectura() {
    if (!this.escribio && this.llegada) {
      const leyo = Math.min((this.conductual - this.cLlegada) * 1000, 6000), paso = Date.now() - this.llegada;
      if (leyo > paso) await this.page.waitForTimeout(leyo - paso);
      this.escribio = true;
    }
  }

  async escribir(loc, valor, etiqueta) {
    const el = await this.encontrar(loc, etiqueta);
    // La persona empieza a escribir después de mirar la pantalla: se espera, en tiempo real, lo que estimamos que tardó en leerla (tope 6 s).
    await this.esperarLectura();
    this.interacciones++;
    this.conductual += (String(valor).length / this.p.cpm) * 60 + 0.8;
    await el.fill(String(valor));
    // Con red lenta, lo escrito antes de que la página termine de cargar (hidratación) puede borrarse. Se detecta y se vuelve a escribir,
    // como haría la persona al verlo vacío.
    await this.page.waitForTimeout(350);
    const now = await el.inputValue().catch(() => String(valor));
    if (now !== String(valor) && el.evaluate) {
      await this.friccion('texto_borrado', `${etiqueta}: lo escrito desapareció (red ${this.p.red})`);
      this.conductual += 4 + (String(valor).length / this.p.cpm) * 60;
      await this.page.waitForLoadState('load').catch(() => {});
      await this.page.waitForTimeout(1500);
      await el.fill(String(valor));
    }
    this.controlar();
  }

  /** Antes de enviar: ¿sigue escrito lo que cargó? (con red lenta la hidratación puede vaciar los campos). */
  async asegurar(campos) {
    for (const [loc, valor, etiqueta] of campos) {
      const now = await loc.first().inputValue().catch(() => valor);
      if (now !== valor) {
        await this.friccion('texto_borrado', `${etiqueta}: el campo quedó vacío antes de enviar (red ${this.p.red})`);
        this.conductual += 4 + (valor.length / this.p.cpm) * 60;
        await loc.first().fill(valor);
      }
    }
  }

  /** ¿Carga un dato inválido en este campo? (según su tasa de errores) */
  seEquivoca() { return this.rng() < this.p.errores; }

  async volver() { this.retrocesos++; this.interacciones++; this.conductual += 1.5; await this.page.goBack({ waitUntil: 'domcontentloaded' }).catch(() => {}); }

  /** Revisión técnica de una pantalla (una vez por ruta y paso): scroll lateral, toques chicos, letra chica, alertas visibles. */
  async revisar(nombre) {
    const key = `${nombre}|${this.ruta().split('?')[0]}`;
    if (this.revisadas.has(key)) return;
    this.revisadas.add(key);
    const r = await this.page.evaluate(() => {
      const vis = e => { const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && b.bottom > 0 && b.top < innerHeight * 3; };
      const overflow = document.documentElement.scrollWidth > innerWidth + 1;
      const wide = overflow ? [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && vis(e)).slice(0, 3).map(e => e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : '')) : [];
      const small = [...document.querySelectorAll('a,button,input:not([type=hidden]),select,[role=button],[role=tab],[role=switch]')].filter(vis).filter(e => { const b = e.getBoundingClientRect(); return (b.width < 44 || b.height < 44) && !e.closest('[aria-hidden=true]'); }).map(e => (e.getAttribute('aria-label') || e.innerText || e.placeholder || e.tagName).replace(/\s+/g, ' ').trim().slice(0, 30));
      const tiny = [...document.querySelectorAll('p,span,a,button,label,li,small')].filter(vis).filter(e => e.childElementCount === 0 && e.innerText.trim().length > 2 && parseFloat(getComputedStyle(e).fontSize) < 12).map(e => e.innerText.trim().slice(0, 30));
      const alerts = [...document.querySelectorAll('[role=alert]')].filter(vis).map(e => e.innerText.trim().slice(0, 120)).filter(Boolean);
      return { overflow, wide, small: small.slice(0, 12), nSmall: small.length, tiny: tiny.slice(0, 8), nTiny: tiny.length, alerts, scrollH: document.documentElement.scrollHeight, vh: innerHeight };
    }).catch(() => null);
    if (!r) return;
    this.run.pantallas.push({ nombre, ruta: this.ruta(), ...r });
    if (r.overflow) await this.friccion('scroll_horizontal', `${nombre}: ${r.wide.join(', ')}`);
    if (r.alerts.length) await this.friccion('alerta_visible', `${nombre}: ${r.alerts.join(' / ')}`, { captura: true });
  }
}
