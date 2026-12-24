# 07 · Registro de errores y clasificación

Cada fracaso y cada error del motor se revisó con su captura y sus pasos. Un mismo incidente se cuenta una sola vez.

## Errores del motor (no cuentan en las tasas)

| Lote | Cantidad | Qué pasó | Qué se hizo |
|---|---|---|---|
| A | 1 | `page.goto` a la landing tardó más de 30 s (4 procesos en paralelo) | queda fuera |
| B | 1 | lo mismo | queda fuera |
| D · confianza | 5 | lo mismo, con 2 procesos en paralelo durante la validación | queda fuera |
| D · confianza (primera corrida) | 50 descartados | las expresiones no reconocían «Al confirmarse el pago» ni «compartilo» | se corrigió y se repitió con la misma semilla; el lote viejo está en `resultados/descartado-D-confianza-v1/` con una nota |
| Validación F-05 (primera corrida) | 10 descartados | apellido de prueba con números, rechazado por el formulario | se repitió con apellidos solo de letras |
| Validación (primeras dos corridas) | — | `timeout` no existe en macOS; el título «Invitados» coincidía con «Todavía no hay invitados» | se corrigió el script |
| Pilotos | — | lectura de mensajes del carrusel de fondo («Camila & Lucas 01 / 04»); texto borrado por escribir antes de que cargara la página | se corrigió el motor antes de los lotes |

## Fracasos (sí cuentan)

| Recorrido | Experimento | Qué se ve | Clasificación |
|---|---|---|---|
| A-00007 | A | «Publicar» no respondió en 30 s, con latencia simulada y carga alta | Infraestructura probable (no se repitió) |
| A-00010 | A | «Pagar» habilitado, el servidor responde «cargá el lugar». Captura en R2-05 | **Hipótesis pendiente** (R2-05) |
| A-00040 | A | «Agregar el pack» no respondió en 30 s, con carga alta | Infraestructura probable |
| A-00041 | A | «Continuar» no apareció en el onboarding | Infraestructura probable |
| A-00047 | A | «Crear mi evento» no respondió | Infraestructura probable |
| A-00179 | A | Panel cargado, pero el diálogo de planes no abrió al tocar Publicar (captura: Inicio sin diálogo) | Sin explicar, 1 de 199; para observar |
| B-00001, B-00009 | B | El panel no cargó en 30 s al empezar | Infraestructura (4 procesos) |
| D (8) | D | No encontraron información de seguridad ni de datos | **Producto: descubrimiento** (R2-09) |

**Infraestructura:** casi todos los «no respondió» fueron en los primeros 50 recorridos de A. En ese momento corrían a la vez A, B, D y la validación contra el mismo servidor local y la misma base de Supabase. Después de esa franja, A tuvo un solo fracaso en 150 recorridos.

## Errores inducidos (no son defectos)

Los perfiles se equivocan a propósito: correo mal escrito, clave débil, WhatsApp vacío. En A aparecieron 83 avisos de este tipo; todos mostraron el mensaje correcto y se pudo corregir. Están en `runs.jsonl` como `alerta_visible`.
