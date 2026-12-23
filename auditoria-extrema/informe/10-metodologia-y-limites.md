# 10 · Metodología, validación del motor y límites

## Cómo se simula una persona

- **Navegador real:** cada recorrido usa un Chrome real (Playwright 1.56) contra la compilación de producción, con el ancho, el toque, la red y la CPU del perfil.
- **Dos relojes:**
  - **técnico (ms)**: medido;
  - **conductual (s)**: el modelo suma la lectura de lo que hay en pantalla (palabras / palabras por minuto, según lea todo, parte o nada), las decisiones, la escritura (caracteres por minuto), las dudas y los retrocesos.
- **Abandono:** cada tarea tiene un presupuesto de paciencia según el perfil. Si el tiempo conductual de la tarea lo supera, la persona abandona. Las dudas («aparecen pendientes», «el pago no salió») pueden terminar en abandono con una probabilidad que depende de la intención.
- **Errores provocados** (datos inválidos, campos omitidos, recargas, «atrás», pagos rechazados o cancelados): salen de la semilla del recorrido y quedan registrados.
- **El toque impreciso no se ejecuta:** el motor calcula si un toque desviado 14 px caería en otro control y lo registra como «toque chico».
- **El éxito se verifica siempre en el servidor** (`/api/wedding`, publicación activa, invitados, regalos, RSVP y aportes vistos desde el panel de la pareja), nunca por lo que muestra la pantalla.

## Validación del motor (fase 7)

Antes de contar resultados se revisó cada falla. Las que eran del motor se corrigieron y esos recorridos se repitieron.

| Hallazgo | Causa | Qué se hizo |
|---|---|---|
| RSVP fallaba 6 de 6 | El motor tocaba a los 100 ms de cargar, antes de que la página respondiera | El primer toque de cada pantalla espera el tiempo estimado de lectura (tope 6 s). Repetido: 10 de 10. El lote `masivo-1000` (75 recorridos) se descartó y se relanzó como `lote-1000` |
| «Agregar invitado» no encontrado (32) | En celu el botón dice «Agregar» | Selector corregido. Se notó como problema de accesibilidad (F-17) |
| Aporte con correo inválido (5) | El motor no corregía el dato cuando el botón quedaba gris | Ahora lee la pista y corrige. Eso destapó F-10 |
| Invitados duplicados o faltantes | Tocaba «Agregar» durante la animación de cierre del diálogo | Espera el cierre. Eso destapó F-05 (doble toque), comprobado aparte |
| Cambios perdidos | Dos recorridos usaban la misma cuenta a la vez | Cuentas reservadas por recorrido. Eso destapó F-11 |
| «No persiste» en invitados | Miraba el servidor a los 2,5 s, antes de que llegara el guardado | Espera hasta 20 s. Repetido: 8 de 8 |

Los recorridos afectados **no se borraron**. Quedan en `runs.jsonl` con resultado `error_motor`, el motivo y el resultado original (`runs.original.jsonl` guarda la versión sin tocar). El lote `descartado-lote-1000b` se corrió con un motor que todavía tenía el error del cierre del diálogo y no entra en el análisis.

## Qué se ejecutó

| Lote | Recorridos | Uso |
|---|---|---|
| `semilla`, `depuracion*`, `piloto`, `piloto2` | 136 | Puesta a punto y piloto. No entran en las tasas |
| `masivo-1000`, `descartado-lote-1000b`, `repro-*`, `sonda-*` | 75 + 80 + 22 | Corridos con el motor todavía con errores, o reproducciones de una falla. No entran en las tasas |
| `lote-1000` | 1.000 | Lote principal: mezcla de 60 arquetipos, 13 variantes y 10 escenarios |
| `lote-1000c` | 90 | Repetición de invitados, aportes, sitio y regalos con el motor corregido |
| `lote-1000d` | 8 | Invitados con la espera de guardado corregida |
| `exp-*` | 5 × 20 | Experimento de una sola variable (`11-experimento.md`) |
| Barrido mobile | 17 pantallas × 7 anchos | `08-mobile.md` |

**No se llegó a 5.000 ni a 10.000.** El motor corre unos 10 recorridos por minuto con 8 en paralelo, y Supabase Auth limita las altas: se usaron 6 por minuto, para no saturar un servicio compartido con producción. Llegar a 5.000 lleva unas 7 horas más. La infraestructura lo permite, pero no se hizo en esta etapa.

## Límites (qué no se pudo probar o qué no significa)

- **No son personas.** Los tiempos conductuales y los abandonos son el resultado de un modelo. Sirven para comparar pantallas y perfiles entre sí, no para predecir tasas reales. Para eso hacen falta datos de uso (`funnel_events`) o pruebas con parejas.
- **Mercado Pago real, ingreso con Google, correos** (bienvenida, recuperación de clave) **y Google Maps** no se probaron. Se usó el proveedor de pagos de prueba, el ingreso por correo, el correo apagado y la compilación sin clave de Maps.
- **Subida masiva de fotos:** no se probó. Se subió un PNG de 1 px como comprobante.
- **Entorno:** servidor local hacia la base de Supabase por internet, con hasta 8 recorridos a la vez. Los tiempos del servidor (F-12) pueden ser distintos en Vercel.
- **Dispositivos:** emulados (ancho, toque, user agent móvil, red y CPU por CDP). No se usaron teléfonos reales ni Safari de iOS.
- **Rotación de pantalla y pérdida total de conexión:** no se automatizaron.
- **Datos:** todos sintéticos (`@weda-audit.test`), en un esquema aislado `audit_97ecfb76`. No se tocaron datos reales.
