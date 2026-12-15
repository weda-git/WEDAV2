# Estrategia de monetización · 2026-12-07

> **Después de este documento (2026-12-09), la dueña decidió:** el proveedor de cobro, Mercado Pago Checkout Pro (DP-15 parcial); el arrepentimiento de 10 días (DP-03); y no prometer la tarjeta (DP-20). Ver el [anexo 03](product-blueprint/03-open-decisions-and-risks.md).

**Tipo:** recomendación, no decisión. Nada de esto cambia el modelo vigente hasta que la dueña lo decida (con fecha, en `docs/product-blueprint/`).
**Base:** el código (`src/lib/weda/plans.ts`, `src/server/`), el Blueprint, las decisiones abiertas (DP) y la auditoría de seguridad del mismo día.
**Qué no es:** un análisis financiero, contable ni legal. Lo marcado ⚖️ necesita un contador o un abogado antes de decidir.
**Pedido de la dueña:** que sea duro, que no le dé la razón a lo que ya está armado si no sirve.

---

## 1. El diagnóstico

### 1.1 Hoy Weda no cobra
No hay proveedor de pagos real: solo el adaptador de prueba (`payments: 'none' | 'test'`). La auditoría encontró además que, con la configuración por defecto, **se puede publicar sin pagar** (WEDA-SEC-001).

Todo lo que sigue sobre precios, planes y extras es teoría hasta que una pareja real pague.
- El riesgo más grande no es haber elegido mal el modelo. Es seguir puliéndolo sin haberlo probado.
- No se verificaron datos de conversión (cuántas parejas empiezan, cuántas publicarían, cuántas pagarían). Sin eso, cualquier precio es una suposición.

**Primera prioridad, antes que cualquier idea de este documento:** cobrar de verdad, aunque sea con el modelo actual tal como está.

### 1.2 El competidor real es «gratis»
El plan Regalos compite contra pasar el alias por WhatsApp, que es gratis y que hoy hace la mayoría.
- La plata del invitado va directo a la cuenta de la pareja: Weda no la toca.
- Por eso Weda vende **comodidad y presentación**, no un servicio de pago.
- La pregunta honesta: ¿alguien paga 120.000 por una lista linda en lugar de un alias gratis? Puede ser que sí. Pero es la venta más difícil del producto, y no la más fácil.

### 1.3 El plan Regalos no funciona como opción
- Regalos cuesta **120.000** y Celebración **140.000**: Regalos vale el **86 %** del precio y trae una fracción de las funciones.
- Nadie que compare elige Regalos. Hoy funciona como señuelo que empuja a Celebración, lo cual está bien, pero hay que asumirlo así.
- **Lo malo:** quien solo quiere la lista ve 120.000 por algo que puede hacer gratis, y se va sin comparar.
- **Hay que decidir qué es Regalos:**
  - **(a) Un señuelo:** se deja como está, sabiendo que casi nadie lo va a comprar.
  - **(b) Una puerta de entrada real:** baja bastante de precio.
  - **(c) Desaparece:** queda un solo pack más extras.
- Lo que no sirve es que parezca una puerta de entrada y cueste casi lo mismo que la opción completa.

### 1.4 La prueba de 14 días probablemente juega en contra
- Un casamiento se organiza con meses de anticipación.
- La pareja arma el sitio, pero el momento de mandarlo a los invitados puede llegar dos, cuatro o seis meses después.
- Con 14 días desde que se crea la celebración, la mayoría queda **en pausa antes de necesitar publicar**.
- La pausa no hace que pague: hace que se olvide.
- El reloj corre en el momento equivocado. El valor se percibe al compartir, no al crear.

### 1.5 El precio en pesos fijos se desgasta
- Los precios están fijos en ARS (D-01, D-09); el de Regalos ya cambió de 95.000 a 120.000.
- Sin una regla de actualización, el precio real baja mes a mes, y cada aumento queda como una decisión ad hoc.
- También sigue abierto si el precio incluye impuestos (DP-17 ⚖️).

### 1.6 Pasar de Regalos a Celebración está bloqueado
- La mejora de plan existe en el código, pero está bloqueada mientras DP-23 siga abierta.
- Es justo el camino de **vender más a quien ya compró**, que es la venta más barata que existe, y hoy no se puede hacer.

### 1.7 Ser «plataforma» está lejos
- Proveedores, publicidad o fotos necesitan **volumen**: miles de casamientos y sus invitados.
- Hoy no hay ventas confirmadas, una cuenta es un solo casamiento (`owner_id UNIQUE`) y el multiusuario está postergado (RK-13, RK-19).
- Construir ahora la base de un marketplace es gastar en algo que nadie va a usar todavía.
- La ambición de plataforma está bien. Lo que conviene hoy es que el modelo **no la cierre**, no construirla.

---

## 2. Qué conviene

### 2.1 Pago único por casamiento: sí
Es el modelo correcto para un evento que pasa una vez.
- La suscripción no encaja: la pareja la cancela cuando termina el casamiento y, mientras tanto, se siente cobrada por algo que no usa.
- Lo publicado no vence (BR-65): es una buena promesa de venta. Su costo está en el hosting, y es chico por casamiento.

### 2.2 Cobrar al compartir, no por tiempo
**Propuesta:**
- Armar todo gratis, sin vencimiento.
- **Pagar para publicar**, es decir, para que el link funcione para los invitados.
- La vista previa sigue siendo gratis y completa.

**Por qué:**
- El momento de pagar coincide con el momento de valor («quiero mandar esto ya»).
- La pareja nunca queda en pausa sin haberlo decidido.

**Riesgo:** parejas que arman y nunca pagan. Con la prueba de 14 días también existen; la diferencia es que ahora no se van enojadas.

Si se teme que la usen gratis para siempre, se puede limitar lo que no sea armar, por ejemplo cargar invitados reales, pero no ponerle reloj al armado.

Esto cambia D-06 / BR-63 / BR-64: es una decisión de la dueña.

### 2.3 Dos packs como mucho, y los extras aparte
- **Un pack principal claro**, el sitio completo del casamiento.
- Regalos, según lo que se decida en §1.3.
- **Extras sueltos** para lo que no todos necesitan. Solo se construyen cuando una pareja real los pida: no armar un catálogo especulativo. Candidatos:
  - dominio propio;
  - canción de fondo con un tema elegido;
  - papelería digital;
  - más fotos.
- **Mejora con diferencia:** quien tiene Regalos pasa a Celebración pagando la diferencia. Hay que cerrar DP-23.

### 2.4 La plata grande está en los regalos, y es la más delicada ⚖️
- Los aportes de los invitados suman bastante más que lo que la pareja paga por la herramienta. Las plataformas grandes de regalos ganan ahí, no en el sitio.
- En Weda, hoy la plata no pasa por Weda: va al alias de la pareja, así que no hay de dónde cobrar una comisión.
- **La única forma realista:** un **pago con tarjeta por un proveedor** (por ejemplo Mercado Pago), con un recargo que pague el invitado y quede a la vista, como opción además del alias.
- Necesita:
  - integración real;
  - términos claros;
  - revisar si Weda pasa a ser intermediaria de pagos y qué obligaciones trae eso ⚖️.
- No es para ahora. Es la palanca de ingresos más grande y tiene que estar en el mapa.

### 2.5 Proveedores y publicidad: después, y solo donde sirve
- El activo real son los **invitados**: cada casamiento trae decenas o cientos de personas al sitio.
- Cuando haya volumen, el lugar natural es la **guía para invitados** (SITE-10: alojamiento, cómo llegar, recomendaciones), con hoteles o traslados como alianzas y comisión.
- Siempre marcado como patrocinado, y con la pareja de acuerdo.
- **Nunca publicidad en la invitación de una pareja que pagó.** Abarata el producto y rompe la promesa.

---

## 3. La base técnica que no cierra puertas

Hoy el plan define directamente qué funciones tiene cada casamiento (`PLANS[].features`, `publishes`, `operates`), y la publicación guarda un único `plan_id`. Mientras haya dos packs alcanza, pero no admite extras sueltos.

**Cambio propuesto:** separar dos cosas.
- **Qué tiene habilitado cada casamiento** (*entitlements*): la lista de funciones activas y de dónde salió cada una (el pack, un extra comprado, una promo).
- **Qué se vende**: los packs y los extras, cada uno con su precio, como paquetes de funciones.

Con eso, sumar un extra o un pack nuevo es agregar una fila, no reescribir las reglas de publicación.

**Cuándo:** antes del primer extra, no antes. Cambia el esquema y toca dinero: necesita spec crítica y aprobación. Si se construye ahora, sin un solo extra a la vista, es arquitectura especulativa.

---

## 4. Orden recomendado

| Paso | Qué | Por qué ahora | Decide |
|---|---|---|---|
| 1 | **Proveedor de pagos real** y cerrar WEDA-SEC-001/002 | Sin esto no hay negocio que optimizar | Dueña (proveedor, DP-14 para producción) |
| 2 | Medir el embudo: crear → armar → vista previa → publicar → pagar | Para decidir con datos y no con intuición. `funnel_events` ya existe | — |
| 3 | Decidir qué es el plan Regalos (§1.3) | Hoy no convence ni como entrada ni como opción | Dueña |
| 4 | Pasar de prueba de 14 días a «gratis para armar, pago para publicar» (§2.2) | El reloj corre en el momento equivocado | Dueña (cambia D-06) |
| 5 | Cerrar DP-23: mejora de plan pagando la diferencia | Es la venta más barata | Dueña |
| 6 | Regla de actualización de precios y DP-17 (impuestos) ⚖️ | El precio en pesos se desgasta | Dueña con contador |
| 7 | *Entitlements* + el primer extra pedido por clientes (§3) | Recién cuando haya un extra real | Dueña (spec crítica) |
| 8 | Pago con tarjeta con recargo al invitado (§2.4) ⚖️ | Es la mayor palanca, y la más compleja | Dueña con abogado y contador |
| 9 | Alianzas en la guía para invitados (§2.5) | Recién con volumen | Dueña |

---

## 5. Lo que no haría

- **Pasarme a suscripción:** no encaja con un evento único.
- **Sumar un tercer pack** antes de vender el primero.
- **Construir un marketplace de proveedores** sin miles de casamientos.
- **Poner publicidad en las invitaciones.**
- **Bajar el precio del pack principal** para «convertir más» sin datos que muestren que el precio es el problema. Probablemente el problema hoy es que no se puede pagar.

---

## 6. Decisiones que este documento propone abrir

Quedan para la dueña. Si las quiere registrar, van al Blueprint con su número DP:
- Qué es el plan Regalos: señuelo, entrada real o se elimina (§1.3).
- Reemplazar la prueba de 14 días por «gratis para armar, pago para publicar» (§2.2).
- Regla de actualización de precios en pesos (§1.5).
- Si Weda evalúa cobrar con tarjeta con recargo al invitado (§2.4) ⚖️.
