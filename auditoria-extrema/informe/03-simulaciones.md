# 03 · Simulaciones ejecutadas

Generado: 2026-12-18T18:37:32.116Z. Lotes: lote-1000, lote-1000c, lote-1000d. **1098 recorridos reales** contra la app.

Resultados: abandono 47 · exito 974 · error_motor 54 · fracaso 23.
- **exito / fracaso / abandono**: resultado del recorrido (el fracaso es un bloqueo real o un error del producto; el abandono sale del modelo de paciencia o de una regla del producto).
- **error_motor**: falló la automatización, no el producto. Se excluye de las tasas.
- **bloqueado_infra**: límite de ingresos de Supabase Auth. Se excluye de las tasas.

## Por escenario

| Escenario | N | Válidos | Éxito % | Abandono % | Fracaso % | Con algún dato inválido % | Motor/infra | Interacciones (mediana) | Retrocesos (media) | Reintentos (media) | Pantallas (mediana) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| descubrir | 64 | 64 | 70.3 | 29.7 | 0 | 0 | 0/0 | 1 | 0 | 0 | 2 |
| sitio | 169 | 168 | 97 | 0 | 3 | 0 | 1/0 | 5 | 0 | 0 | 1 |
| encontrar | 70 | 70 | 100 | 0 | 0 | 0 | 0/0 | 4 | 0 | 0 | 2 |
| retomar | 135 | 132 | 97 | 0 | 3 | 17.4 | 3/0 | 7 | 0.1 | 0.2 | 5 |
| regalos | 184 | 183 | 100 | 0 | 0 | 13.1 | 1/0 | 10 | 0 | 0.1 | 2 |
| alta | 150 | 150 | 98.7 | 1.3 | 0 | 41.3 | 0/0 | 12 | 0 | 0.5 | 6 |
| aporte | 59 | 54 | 100 | 0 | 0 | 1.9 | 5/0 | 10 | 0 | 0 | 1 |
| publicar | 158 | 158 | 75.3 | 16.5 | 8.2 | 46.8 | 0/0 | 32 | 0.1 | 0.8 | 11 |
| invitados | 62 | 18 | 100 | 0 | 0 | 55.6 | 44/0 | 15 | 0 | 0.8 | 1 |
| rsvp | 47 | 47 | 97.9 | 0 | 2.1 | 21.3 | 0/0 | 7 | 0 | 0.2 | 1 |

## Motivos de los recorridos que no terminaron bien

### descubrir

| Motivo | N | Ejemplo |
|---|---|---|
| abandono: paciencia | 19 | tiempo estimado 378 s > paciencia 360 s |

### sitio

| Motivo | N | Ejemplo |
|---|---|---|
| fracaso: no_responde | 5 | Fiesta |
| error_motor: motor_cuenta_compartida | 1 |  |

### encontrar

Sin casos.

### retomar

| Motivo | N | Ejemplo |
|---|---|---|
| fracaso: ingreso_fallido | 4 | Ingresá un correo válido, por ejemplo nombre@correo.com. |
| error_motor: motor_cuenta_compartida | 2 | Invitados |
| error_motor: excepcion | 1 | apiRequestContext.get: read ECONNRESET
Call log:
  - → GET http://127.0.0.1:8095/api/wedding
    - user-agent: Mozilla/5 |

### regalos

| Motivo | N | Ejemplo |
|---|---|---|
| error_motor: motor_cuenta_compartida | 1 | Quitar |

### alta

| Motivo | N | Ejemplo |
|---|---|---|
| abandono: duda | 2 | le piden el WhatsApp como obligatorio |

### aporte

| Motivo | N | Ejemplo |
|---|---|---|
| error_motor: motor_reclasificado | 5 | Continuar |

### publicar

| Motivo | N | Ejemplo |
|---|---|---|
| abandono: duda | 19 | aparecen 2 pendientes antes de pagar |
| fracaso: no_responde | 11 | Ceremonia |
| abandono: bloqueo_regla | 7 | para publicar hace falta la fecha y la pareja todavía no la tiene |
| fracaso: checkout_no_abre | 1 | no llegó al checkout |
| fracaso: no_encontrado | 1 | Elegir Celebración |

### invitados

| Motivo | N | Ejemplo |
|---|---|---|
| error_motor: motor_reclasificado | 35 | Agregar invitado |
| error_motor: motor_verifico_antes_de_guardar | 7 |  |
| error_motor: motor_cuenta_compartida | 2 |  |

### rsvp

| Motivo | N | Ejemplo |
|---|---|---|
| fracaso: no_encontrado | 1 | Nombre |

## Repetición y reproducibilidad

Cada recorrido guarda su semilla, arquetipo, variante y escenario. Para repetir uno: `node auditoria-extrema/motor/simular.mjs --lote repro --escenario <e> --arquetipo <id> --variante <v> --reps 1 --seed <seed del lote>`. Las decisiones del perfil (errores, toques, resultado del pago) salen de la semilla; los tiempos técnicos dependen de la red real hasta Supabase y varían entre corridas.
