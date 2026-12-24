# PAY-10 · Devoluciones desde la administración — spec

- **Estado:** aprobada (2026-12-21, por la dueña, con la migración) · construida, sin commit
- **Tamaño:** crítica (dinero)
- **Plan:** [plan.md](plan.md)

## Problema
Hoy un arrepentimiento llega por correo y la dueña devuelve el pago a mano, entrando a Mercado Pago. Weda se entera recién cuando Mercado Pago avisa la devolución. No hay en el sistema un lugar para ver los pagos de una cuenta, saber si está dentro de los 10 días ni ejecutar la devolución. La dueña pidió (2026-12-21) que el sistema permita gestionar y ejecutar las devoluciones.

## Reglas y decisiones que aplica

| ID | Dónde está | Estado | Qué toma de ahí |
|---|---|---|---|
| DP-03 | `docs/product-blueprint/03-open-decisions-and-risks.md` | DECIDIDA (2026-12-09) | 10 días corridos, devolución total, al devolver el sitio se despublica |
| PAY-09 | `docs/product-blueprint/01-feature-inventory.md` | Implementada | Estado `refunded`; una devolución o contracargo desde Mercado Pago baja la página |
| ADM-01 | `specs/ADM-01-administracion-cuentas/` | Implementada | Ficha de cuenta, registro de acciones de soporte (solo agregado) |
| Ley 24.240 art. 34 · CCyC art. 1110 | Términos, sección 6 | Ley | Plazo de 10 días corridos; sin costo ni motivo |

## Decisiones de la funcionalidad
- La devolución la ejecuta **solo la administración**, revisando cada pedido. La pareja no se devuelve sola: se mantiene la decisión del 2026-12-09.
- Siempre es **devolución total** (DP-03). No hay devoluciones parciales.
- Dentro de los 10 días, el motivo por defecto es «arrepentimiento». Fuera de los 10 días se puede devolver igual (por ejemplo, si el servicio no se prestó como se ofreció), pero hay que escribir el motivo. La pantalla avisa que está fuera de plazo.

## Criterios de aceptación

| # | Criterio | Cómo se verifica |
|---|---|---|
| CA-1 | La ficha de una cuenta en `/admin` muestra sus pagos: plan, importe, estado, fecha de pago, días desde el pago y número de operación de Mercado Pago. | Prueba del servidor + navegador |
| CA-2 | Un pago confirmado tiene el botón «Devolver el pago». El diálogo muestra el importe total, si está dentro de los 10 días, y pide el número de trámite que se le dio a la pareja. | Navegador |
| CA-3 | Al confirmar, el servidor pide la devolución total a Mercado Pago con una clave de idempotencia por orden. Si Mercado Pago la acepta: la orden pasa a `refunded`, el sitio se despublica, se registra la acción en el registro de administración y se le manda un correo a la pareja. | Prueba con Mercado Pago simulado |
| CA-4 | Si Mercado Pago rechaza o no responde, no cambia nada: la orden sigue pagada, el sitio sigue publicado y la pantalla dice el motivo. Se puede reintentar sin devolver dos veces. | Prueba con Mercado Pago simulado |
| CA-5 | Si después llega el aviso de Mercado Pago de esa devolución, se reconoce como ya procesado y no duplica nada. | Prueba |
| CA-6 | Fuera de los 10 días, el botón sigue disponible pero exige un motivo escrito y lo guarda. | Prueba + navegador |
| CA-7 | Una orden pendiente, fallida, cancelada o ya devuelta no muestra el botón, y el servidor rechaza la devolución. | Prueba |
| CA-8 | Solo una cuenta de administración puede devolver; con «entrar como» no se puede. | Prueba |
| CA-9 | Con el proveedor de prueba (`/pago-de-prueba`), la devolución se simula sin llamar a Mercado Pago. | Prueba |

## Fuera de alcance
- Un registro de pedidos de arrepentimiento dentro de Weda (siguen llegando por correo).
- Devoluciones parciales y cambios de plan (DP-23).
- Devolver regalos de invitados: ese dinero no pasa por Weda.

## Preguntas abiertas
- **Cambio de esquema (bloquea):** `orders.refund_reason` hoy acepta solo `regret` y `provider`. Para guardar «devolución por falla del servicio» y el motivo escrito hace falta una migración: sumar el valor `admin` y una columna `refund_note`. Necesita tu aprobación.
- **Permiso del token (no bloquea el código, sí el uso real):** el token de Mercado Pago de producción tiene que poder hacer devoluciones. Se prueba con una devolución real chica antes de usarlo con clientes.
- **Revisión legal del texto de la sección 6 de los Términos (PA-4):** no bloquea.

## Revisión de consistencia (antes de construir)
- [x] Todos los IDs citados existen y su estado es el indicado.
- [x] Ningún criterio contradice una regla decidida (DP-03: total, 10 días, despublica).
- [x] La migración está aprobada (2026-12-21).

## Verificación al cerrar
| Criterio | Evidencia |
|---|---|
| CA-1 a CA-9 | `src/test/server/admin-refund.test.ts`: 9/9 con Mercado Pago simulado. La pantalla de `/admin` no se vio en el navegador. |
