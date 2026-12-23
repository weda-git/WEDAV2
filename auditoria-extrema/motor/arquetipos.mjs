// 60 arquetipos. Cada atributo cambia el comportamiento del motor (ver actor.mjs):
//  exp (1–5)      → probabilidad de clic equivocado, de no encontrar algo a la primera y de usar «atrás».
//  lectura        → 'todo' lee cada texto visible; 'parcial' lee títulos y botones; 'nada' solo busca el botón.
//  ppm            → palabras por minuto al leer (tiempo conductual estimado).
//  cpm            → caracteres por minuto al escribir.
//  paciencia (s)  → presupuesto de tiempo conductual por tarea antes de abandonar (modelo, no evidencia humana).
//  errores (0–1)  → probabilidad de cargar un dato inválido u omitir un campo.
//  precio (1–5)   → 5 = muy sensible: elige el plan más barato, abre «Ver todo lo que incluye» y abandona ante un costo no anticipado.
//  intencion      → 'alta' | 'media' | 'baja': con baja, cada duda suma probabilidad de abandono.
//  dispositivo    → ancho de pantalla (px) o 'desktop'.
//  red            → 'wifi' | '4g' | '3g' | 'latencia'.
//  objetivo       → familia de escenarios que prioriza.
// Edades y textos son simulados. No representan personas reales.

const A = (id, nombre, grupo, o) => ({ id, nombre, grupo, edad: 30, exp: 3, lectura: 'parcial', ppm: 220, cpm: 180, paciencia: 240, errores: 0.1,
  precio: 3, intencion: 'media', dispositivo: 390, red: '4g', canal: 'directo', tiempo: 20, objetivo: 'publicar', fecha: 200, ...o });

export const ARQUETIPOS = [
  // A. Tipo de pareja
  A('A01', 'Pareja de 24 años', 'pareja', { edad: 24, exp: 4, lectura: 'nada', paciencia: 150, precio: 5, dispositivo: 375, canal: 'instagram' }),
  A('A02', 'Pareja de 26–28 años', 'pareja', { edad: 27, exp: 4, paciencia: 200, precio: 4, dispositivo: 390, canal: 'instagram' }),
  A('A03', 'Pareja de 30–32 años', 'pareja', { edad: 31, exp: 4, paciencia: 240, precio: 3, dispositivo: 393 }),
  A('A04', 'Pareja de 35–40 años', 'pareja', { edad: 38, exp: 3, lectura: 'todo', ppm: 200, paciencia: 300, precio: 2, dispositivo: 414, red: 'wifi', canal: 'google' }),
  A('A05', 'Pareja de más de 40', 'pareja', { edad: 46, exp: 2, lectura: 'todo', ppm: 180, cpm: 120, paciencia: 360, errores: 0.2, precio: 2, dispositivo: 'desktop', red: 'wifi', canal: 'recomendacion' }),
  A('A06', 'Organizan juntos', 'pareja', { exp: 3, paciencia: 300, objetivo: 'configurar' }),
  A('A07', 'Una persona decide todo', 'pareja', { exp: 4, lectura: 'nada', paciencia: 180, intencion: 'alta' }),
  A('A08', 'Ninguno quiere organizar', 'pareja', { exp: 3, lectura: 'nada', paciencia: 90, intencion: 'baja' }),
  A('A09', 'Criterios estéticos distintos', 'pareja', { exp: 3, paciencia: 300, objetivo: 'personalizar' }),
  A('A10', 'Delegan en familiares', 'pareja', { edad: 55, exp: 2, lectura: 'todo', ppm: 170, cpm: 110, paciencia: 300, errores: 0.25, dispositivo: 'desktop', canal: 'recomendacion' }),
  A('A11', 'Con wedding planner', 'pareja', { exp: 4, lectura: 'parcial', paciencia: 200, intencion: 'alta', precio: 1, dispositivo: 'desktop' }),
  A('A12', 'Primer evento importante', 'pareja', { edad: 25, exp: 3, lectura: 'todo', paciencia: 300, intencion: 'media', precio: 4 }),
  // B. Comportamiento digital
  A('B13', 'Muy tecnológico', 'digital', { exp: 5, lectura: 'nada', ppm: 300, cpm: 280, paciencia: 120, errores: 0.03 }),
  A('B14', 'Usuario promedio de celular', 'digital', { exp: 3 }),
  A('B15', 'Poca experiencia digital', 'digital', { edad: 50, exp: 1, lectura: 'todo', ppm: 150, cpm: 80, paciencia: 400, errores: 0.35, dispositivo: 360, red: '3g' }),
  A('B16', 'Impaciente', 'digital', { exp: 4, lectura: 'nada', paciencia: 75, intencion: 'media' }),
  A('B17', 'Meticuloso que lee todo', 'digital', { exp: 4, lectura: 'todo', ppm: 230, paciencia: 600, errores: 0.03 }),
  A('B18', 'No lee instrucciones', 'digital', { exp: 3, lectura: 'nada', errores: 0.3 }),
  A('B19', 'Clic impulsivo', 'digital', { exp: 3, lectura: 'nada', paciencia: 120, errores: 0.25, impulsivo: true }),
  A('B20', 'Abre muchas pestañas', 'digital', { exp: 4, pestanas: true, objetivo: 'descubrir', dispositivo: 'desktop' }),
  A('B21', 'Compara cinco competidores', 'digital', { exp: 4, lectura: 'parcial', paciencia: 90, precio: 4, objetivo: 'descubrir', intencion: 'baja', dispositivo: 'desktop' }),
  A('B22', 'Necesita confirmación en cada paso', 'digital', { exp: 2, lectura: 'todo', paciencia: 360, intencion: 'media', confirmacion: true }),
  A('B23', 'Se pierde en interfaces', 'digital', { exp: 1, lectura: 'parcial', paciencia: 300, errores: 0.3, perdido: true, dispositivo: 375 }),
  A('B24', 'Vuelve a pantallas anteriores', 'digital', { exp: 3, retrocede: true }),
  // C. Sensibilidad al precio
  A('C25', 'Busca lo más barato', 'precio', { precio: 5, intencion: 'media', objetivo: 'publicar' }),
  A('C26', 'Presupuesto ajustado', 'precio', { precio: 5, intencion: 'media', paciencia: 240 }),
  A('C27', 'Relación precio-calidad', 'precio', { precio: 3, lectura: 'todo', paciencia: 300 }),
  A('C28', 'Paga por comodidad', 'precio', { precio: 1, intencion: 'alta', lectura: 'nada', paciencia: 150 }),
  A('C29', 'Premium, exige calidad visual', 'precio', { precio: 1, exp: 4, objetivo: 'personalizar', dispositivo: 430 }),
  A('C30', 'Abandona ante costos inesperados', 'precio', { precio: 5, intencion: 'baja', sorpresaCosto: true }),
  A('C31', 'Compara planes a fondo', 'precio', { precio: 4, lectura: 'todo', paciencia: 420, comparaPlanes: true }),
  A('C32', 'Consulta el gasto con su pareja', 'precio', { precio: 4, consulta: true, intencion: 'media' }),
  // D. Situación temporal
  A('D33', 'Casamiento en 30 días', 'tiempo', { fecha: 30, intencion: 'alta', paciencia: 150, lectura: 'nada' }),
  A('D34', 'Casamiento en 60 días', 'tiempo', { fecha: 60, intencion: 'alta' }),
  A('D35', 'Casamiento en 3 meses', 'tiempo', { fecha: 90 }),
  A('D36', 'Casamiento en 6 meses', 'tiempo', { fecha: 180 }),
  A('D37', 'Casamiento en un año', 'tiempo', { fecha: 365, intencion: 'baja', objetivo: 'descubrir' }),
  A('D38', 'Recién comprometidos', 'tiempo', { fecha: null, intencion: 'baja', objetivo: 'descubrir', lectura: 'todo' }),
  A('D39', 'Todavía sin fecha', 'tiempo', { fecha: null, intencion: 'media' }),
  A('D40', 'Todo a último momento', 'tiempo', { fecha: 12, intencion: 'alta', paciencia: 100, lectura: 'nada', errores: 0.2 }),
  // E. Intención de entrada
  A('E41', 'Llega desde Instagram', 'canal', { canal: 'instagram', edad: 27, lectura: 'nada', paciencia: 120, intencion: 'media' }),
  A('E42', 'Llega desde Google', 'canal', { canal: 'google', intencion: 'alta', lectura: 'parcial' }),
  A('E43', 'Llega por publicidad', 'canal', { canal: 'publicidad', intencion: 'baja', paciencia: 90, lectura: 'nada' }),
  A('E44', 'Llega por recomendación', 'canal', { canal: 'recomendacion', intencion: 'alta', paciencia: 300 }),
  A('E45', 'Entra directo al sitio', 'canal', { canal: 'directo', intencion: 'alta' }),
  A('E46', 'Viene del sitio de otra pareja', 'canal', { canal: 'micrositio', intencion: 'media', objetivo: 'invitado' }),
  A('E47', 'Solo quiere una lista de regalos', 'canal', { canal: 'google', objetivo: 'regalos', precio: 4 }),
  A('E48', 'Busca invitación digital', 'canal', { canal: 'instagram', objetivo: 'personalizar', precio: 2 }),
  A('E49', 'Quiere administrar invitados', 'canal', { canal: 'google', objetivo: 'invitados', dispositivo: 'desktop' }),
  A('E50', 'Le compartieron un link de Weda', 'canal', { canal: 'link', objetivo: 'invitado', edad: 45, exp: 2, lectura: 'todo' }),
  // F. Dificultades y objeciones
  A('F51', 'Desconfía de pagos online', 'objecion', { desconfia: true, lectura: 'todo', intencion: 'media', paciencia: 300 }),
  A('F52', 'No entiende qué compra', 'objecion', { exp: 2, lectura: 'parcial', intencion: 'baja', confuso: true }),
  A('F53', 'No distingue funcionalidades', 'objecion', { exp: 2, confuso: true, objetivo: 'descubrir' }),
  A('F54', 'No sabe qué plan elegir', 'objecion', { comparaPlanes: true, intencion: 'media' }),
  A('F55', 'Conectividad mala', 'objecion', { red: '3g', paciencia: 300 }),
  A('F56', 'Dispositivo antiguo', 'objecion', { dispositivo: 320, red: '3g', cpu: 4, exp: 2 }),
  A('F57', 'Dificultades de accesibilidad', 'objecion', { edad: 60, exp: 2, lectura: 'todo', ppm: 120, cpm: 60, paciencia: 400, errores: 0.2, dispositivo: 'desktop', teclado: true }),
  A('F58', 'Abandona ante un error', 'objecion', { fragilAError: true, paciencia: 200 }),
  A('F59', 'Necesita ayuda con formularios', 'objecion', { exp: 1, errores: 0.45, paciencia: 360, lectura: 'todo' }),
  A('F60', 'Quiere terminar en 10 minutos', 'objecion', { lectura: 'nada', paciencia: 120, intencion: 'alta', tiempo: 10 }),
];

// Variantes conductuales: cada una cambia UNA sola variable respecto del arquetipo base, para poder comparar.
export const VARIANTES = {
  base: a => a,
  impaciente: a => ({ ...a, paciencia: Math.round(a.paciencia * 0.4), lectura: 'nada' }),
  meticuloso: a => ({ ...a, lectura: 'todo', paciencia: a.paciencia * 2, errores: Math.min(a.errores, 0.03) }),
  cel320: a => ({ ...a, dispositivo: 320 }),
  cel430: a => ({ ...a, dispositivo: 430 }),
  red3g: a => ({ ...a, red: '3g' }),
  latencia: a => ({ ...a, red: 'latencia' }),
  errores: a => ({ ...a, errores: Math.min(0.6, a.errores + 0.35) }),
  noEntiende: a => ({ ...a, confuso: true, exp: Math.max(1, a.exp - 2) }),
  intencionBaja: a => ({ ...a, intencion: 'baja' }),
  recarga: a => ({ ...a, recarga: true }),
  atras: a => ({ ...a, retrocede: true }),
  desktop: a => ({ ...a, dispositivo: 'desktop' }),
};

export const REDES = {
  wifi: null,
  '4g': { latency: 70, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (3 * 1024 * 1024) / 8 },
  '3g': { latency: 300, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 },
  latencia: { latency: 800, downloadThroughput: (5 * 1024 * 1024) / 8, uploadThroughput: (2 * 1024 * 1024) / 8 },
};
