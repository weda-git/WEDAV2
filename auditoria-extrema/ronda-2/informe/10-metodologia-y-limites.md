# 10 · Metodología, entorno y límites

## Entorno

- **Código:** rama `inicio-cajas`, commit `c8e5a7e`. Compilado con `npm run build` (sin la clave de Google Maps) y servido con `.output/server/index.mjs` en `127.0.0.1:8095` (preview «weda-auditoria», temporal).
- **Datos:**
  - un esquema propio de Postgres, `audit_5056e8d2`, creado para esta ronda (60 de 60 comprobaciones de que el servidor escribía ahí y no en el esquema real);
  - usuarios de prueba solo con el dominio `@weda-audit.test`;
  - archivos en una carpeta propia del almacenamiento.
- **Pagos:** el proveedor de pagos de prueba del propio servidor. Nunca Mercado Pago real.
- **Correo:** apagado. No se enviaron correos ni mensajes de WhatsApp.
- **Límite importante:** el esquema es aislado, pero el proyecto de Supabase es el mismo que usa producción. Por eso se limitaron las altas a 5 por minuto y al final se borra todo lo creado (ver abajo).

## Motor

- **Origen:** el de la ronda 1 (`auditoria-extrema/motor/`), con los mismos arquetipos, el mismo modelo de paciencia y duda y los dos relojes (técnico y conductual).
- **Agregados de esta ronda:**
  - `--modulo`, para cargar escenarios nuevos;
  - `--res`, para guardar en `ronda-2/resultados`;
  - `--anchos`, para fijar el ancho de pantalla por recorrido.
- **Escenarios nuevos** (`ronda-2/motor/escenarios2.mjs`): `publicar2`, `tactil`, `formularios`, `ingreso`, `confianza` y `postpago`.
- **Ejecución:** con `ronda-2/motor/r2.sh`.
- **Semillas:** A 2602, B 2603, D 2604/2605, C 2606/2607. Cada recorrido guarda su semilla en `runs.jsonl`.
- **Validación aparte:** `ronda-2/motor/validar-arreglos.mjs`.
- **Análisis:** `ronda-2/motor/analizar2.py` → `resultados/analisis2.json`.

**Diferencias con la ronda 1:**
- En publicar se sortea una forma de navegar.
- El registro espera la carga en C.
- Los toques de prueba no disparan eventos.
- El escenario de confianza solo cuenta el contenido de las páginas, sin menús ni pie.

Ver `02-comparacion-ronda-1.md`.

## Límites

- **No es comportamiento humano:** las tasas de abandono y los tiempos conductuales salen de reglas del modelo. Sirven para comparar versiones con el mismo modelo, no como pronóstico de ventas.
- **Toques:** simulados con un desvío desde el centro, mirando qué elemento queda debajo. No se tocó de verdad ni con un dedo real. Para R2-03 y R2-04 conviene probar en un teléfono.
- **Rendimiento:** el servidor era local y la base estaba en Supabase. Los tiempos técnicos sirven para comparar entre rondas, no para producción.
- **No probado:**
  - Mercado Pago real;
  - el ingreso con Google;
  - los correos reales;
  - el envío real de un aporte de invitado (el recorrido se detuvo en el paso de datos para no crear aportes);
  - la subida de comprobantes.
- **Carga:** con 4 procesos a la vez el servidor local se saturó en algunos momentos (R2-13). Esos casos se cuentan como infraestructura.

## Limpieza

Al terminar se borran:
- los usuarios `@weda-audit.test`;
- sus archivos;
- el esquema `audit_5056e8d2` (`node auditoria-extrema/motor/entorno.mjs borrar`).

Además se apaga el servidor de la auditoría y se quita su entrada temporal de `.claude/launch.json`. Lo que se borró queda anotado al final de este archivo.

### Registro de limpieza (2026-12-18)
- `entorno.mjs borrar`: esquema `audit_5056e8d2` eliminado, 565 usuarios `@weda-audit.test` eliminados, 0 archivos (los escenarios de esta ronda no subieron fotos ni comprobantes).
- Servidor de la auditoría (puerto 8095) apagado y entrada `weda-auditoria` quitada de `.claude/launch.json`.
- `resultados/pool.jsonl` renombrado a `pool-cuentas-borradas.jsonl`: esas cuentas ya no existen.
