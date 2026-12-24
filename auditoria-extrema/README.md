# Auditoría extrema de Weda (UX, QA, conversión y recorridos)

Carpeta independiente: no modifica el producto ni la documentación existente. Empezá por `informe/00-resumen.md`.

```
auditoria-extrema/
  informe/        00-resumen … 11-experimento (los 03, 04, 05, 06 y 08 se generan desde los datos)
  dashboard.html  tablero autocontenido, solo con datos registrados
  motor/          entorno, servidor, arquetipos, actor, escenarios, simulador, análisis, informe, sondas
  resultados/     un lote por carpeta: runs.jsonl (un recorrido por línea), lote.json (semilla y parámetros), capturas/
                  barrido/ (mobile), reconocimiento/, analisis.json, hidratacion.json
```

## Cómo repetirlo

Hace falta Node 22.5+ y Chrome instalado. Los comandos se corren desde la raíz del repo.

1. Preparar el entorno aislado. Crea el esquema `audit_<tag>` en la base: las tablas reales no se tocan.

   ```bash
   node auditoria-extrema/motor/entorno.mjs crear
   ```

2. Compilar sin la clave de Google Maps:

   ```bash
   VITE_GOOGLE_MAPS_KEY= npm run build
   ```

3. Levantar el servidor de la auditoría (puerto 8095, pagos de prueba, correo apagado):

   ```bash
   node auditoria-extrema/motor/servidor.mjs
   ```

4. Correr un lote:

   ```bash
   node auditoria-extrema/motor/simular.mjs --lote mi-lote --n 1000 --seed 31416 --conc 8 --altas-por-min 6
   ```

   Para repetir un caso puntual: `--escenario publicar --arquetipo E41 --variante red3g --reps 20 --seed 4141`.

5. Analizar los lotes y generar el informe y el tablero:

   ```bash
   node auditoria-extrema/motor/analizar.mjs lote-1000 lote-1000c lote-1000d
   ```

   ```bash
   node auditoria-extrema/motor/informe.mjs
   ```

   ```bash
   node auditoria-extrema/motor/experimento.mjs
   ```

6. Limpiar. Borra las cuentas `@weda-audit.test`, sus archivos y el esquema:

   ```bash
   node auditoria-extrema/motor/entorno.mjs borrar
   ```

Las credenciales se leen del `.env.local` del proyecto (con `loadEnv` de Vite) y nunca se imprimen. Las cuentas de prueba usan el dominio reservado `weda-audit.test`.
