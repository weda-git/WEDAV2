# 05 · Tiempos

Dos relojes que **no se mezclan**:
- **Técnico (ms)**: medido. Lo que tardan la app, el servidor (con la base en Supabase) y la automatización. No es el tiempo de una persona.
- **Conductual (s)**: estimado por el modelo según el perfil (lectura de lo que hay en pantalla, decisiones, escritura). No es una medición humana.

Formato: media · mediana · p75 · p90 · desvío.

## Por escenario

| Escenario | Conductual, todos (s) | Conductual, solo éxitos (s) | Técnico (ms) |
|---|---|---|---|
| descubrir | 152.2 · 109.7 · 195 · 309.3 · 108.3 | 103.5 · 109.4 · 112.9 · 131.3 · 67.9 | 7119.5 · 7024 · 7714 · 9374 · 1645.2 |
| sitio | 26.7 · 23.9 · 29 · 38.7 · 9.9 | 26.9 · 23.7 · 30.8 · 38.7 · 9.8 | 18158.3 · 17595 · 20372 · 23011 · 3965.3 |
| encontrar | 26.7 · 24.2 · 28.4 · 45 · 11.2 | 26.7 · 24.2 · 28.4 · 45 · 11.2 | 12131.9 · 13051 · 13195 · 15340 · 2654 |
| retomar | 60.4 · 45.7 · 62.6 · 108.6 · 39.2 | 61.7 · 45.9 · 63.1 · 108.6 · 39.2 | 31434.5 · 30997 · 35650 · 38034 · 5258.1 |
| regalos | 79.1 · 63.8 · 117.1 · 143.5 · 45.1 | 79.1 · 63.8 · 117.1 · 143.5 · 45.1 | 27900.7 · 27800 · 30220 · 32819 · 4788.7 |
| alta | 87.9 · 77.3 · 97.3 · 129.2 · 40.6 | 88.1 · 77.3 · 97.1 · 129.2 · 40.6 | 32968.6 · 33552 · 36406 · 38537 · 7031.4 |
| aporte | 83.7 · 74.9 · 86.5 · 103.7 · 20 | 83.7 · 74.9 · 86.5 · 103.7 · 20 | 14854.1 · 12731 · 14291 · 18603 · 7269.1 |
| publicar | 229.8 · 182.1 · 240.2 · 412 · 128.6 | 240.8 · 190.3 · 250.6 · 421.6 · 119.8 | 78977.1 · 81352 · 90893 · 99049 · 19518.2 |
| invitados | 50.2 · 42.9 · 65.5 · 69.4 · 16.7 | 50.2 · 42.9 · 65.5 · 69.4 · 16.7 | 21769.4 · 22906 · 24268 · 24574 · 3222.2 |
| rsvp | 17.7 · 15.4 · 20.8 · 22.9 · 5.5 | 18 · 15.4 · 20.8 · 23.2 · 5.1 | 10189.1 · 9383 · 11098 · 13055 · 4140.9 |

## Checkout (escenario «publicar», recorridos con datos de pago: 119)

| Tramo | media · mediana · p75 · p90 · desvío |
|---|---|
| Decisión (abrir Publicar → elegir plan), conductual s | 28.2 · 11.2 · 15.2 · 76.6 · 32.8 |
| Carga de datos (resolver pendientes), conductual s | 118.3 · 83.3 · 144.1 · 222.6 · 56.1 |
| Carga de datos, técnico ms | 26271.3 · 24355 · 30165 · 32080 · 4232.2 |
| Apertura del checkout (tocar Pagar → checkout), técnico ms | 3218.3 · 2912 · 3646 · 4643 · 1465.3 |
| Procesamiento (Aprobar → «¡Felicitaciones!»), técnico ms | 14889.6 · 14170 · 16868 · 19251 · 3526.1 |
| Total desde el panel, técnico ms | 83268.3 · 83031 · 90708 · 97928 · 11962.2 |
| Total del recorrido, conductual s | 240.8 · 190.3 · 250.6 · 421.6 · 119.8 |

Plan elegido: Celebración 98 · Regalos 21. Con un pago rechazado o cancelado antes del aprobado: 19.

## Por paso (escenario «publicar»)

| Paso | N | Fallan | Conductual s (mediana, p75, p90) | Técnico ms (mediana, p75, p90) |
|---|---|---|---|---|
| pendiente:Elegir regalos | 138 | 0 | 37 (p75 70, p90 83.4) | 12193 (p75 12364, p90 12498) |
| pendiente:Cargar el lugar | 74 | 10 | 27.8 (p75 34.5, p90 42.8) | 6952 (p75 7062, p90 20841) |
| pendiente:Configurar cobro | 138 | 0 | 21.4 (p75 34.8, p90 38.9) | 8773 (p75 9560, p90 10760) |
| registrarse | 158 | 0 | 15.8 (p75 32.6, p90 35.7) | 8907 (p75 9790, p90 10468) |
| nombres | 158 | 1 | 14.2 (p75 17.8, p90 27.4) | 4626 (p75 7168, p90 7402) |
| fecha | 157 | 0 | 13.7 (p75 17.8, p90 20.2) | 6445 (p75 6782, p90 6906) |
| elegir_plan | 157 | 2 | 11.5 (p75 70.6, p90 76.9) | 4840 (p75 6064, p90 7066) |
| pagar | 121 | 2 | 8.6 (p75 17, p90 21.4) | 18505 (p75 23699, p90 28589) |
| abrir_registro | 158 | 0 | 8.2 (p75 11.2, p90 18.7) | 6056 (p75 6108, p90 6224) |
| foto | 157 | 0 | 7.4 (p75 9.8, p90 11.7) | 3989 (p75 5289, p90 6050) |
| landing | 158 | 0 | 7.3 (p75 15.9, p90 16.6) | 466 (p75 777, p90 2012) |
| pendiente:Definir la fecha | 7 | 7 | 0 (p75 0, p90 0) | 0 (p75 1, p90 1) |

## Por paso (resto)

### descubrir

| Paso | N | Fallan | Conductual s | Técnico ms |
|---|---|---|---|---|
| landing | 64 | 0 | 0 (p75 0, p90 0) | 322 (p75 379, p90 1379) |
| ejemplo | 45 | 0 | 8.2 (p75 8.2, p90 9.4) | 278 (p75 1695, p90 2524) |

### sitio

| Paso | N | Fallan | Conductual s | Técnico ms |
|---|---|---|---|---|
| ir_a_sitio | 169 | 0 | 2.7 (p75 6.8, p90 9.9) | 2792 (p75 3832, p90 5425) |
| eventos | 169 | 4 | 14.2 (p75 16.5, p90 19.2) | 4273 (p75 6615, p90 6911) |
| sumar_seccion | 165 | 1 | 7 (p75 9.1, p90 10.1) | 2087 (p75 2153, p90 2283) |

### encontrar

| Paso | N | Fallan | Conductual s | Técnico ms |
|---|---|---|---|---|
| buscar | 70 | 0 | 24.2 (p75 28.4, p90 45) | 13051 (p75 13194, p90 15340) |

### retomar

| Paso | N | Fallan | Conductual s | Técnico ms |
|---|---|---|---|---|
| ingresar | 135 | 5 | 24 (p75 27.7, p90 42.7) | 7877 (p75 9256, p90 11610) |

### regalos

| Paso | N | Fallan | Conductual s | Técnico ms |
|---|---|---|---|---|
| ir_a_regalos | 184 | 0 | 5.2 (p75 12.8, p90 27) | 2772 (p75 3704, p90 5195) |
| catalogo | 184 | 0 | 35.9 (p75 58.8, p90 71.2) | 12315 (p75 12498, p90 12901) |
| regalo_propio | 184 | 0 | 13.6 (p75 16.7, p90 19.8) | 1033 (p75 1398, p90 1963) |
| quitar_y_deshacer | 184 | 1 | 8.1 (p75 20.4, p90 31.5) | 6090 (p75 6372, p90 6511) |

### alta

| Paso | N | Fallan | Conductual s | Técnico ms |
|---|---|---|---|---|
| landing | 150 | 0 | 7.3 (p75 15.9, p90 18.2) | 478 (p75 1036, p90 1933) |
| abrir_registro | 150 | 0 | 8.2 (p75 16.4, p90 19.1) | 6044 (p75 6110, p90 6186) |
| registrarse | 150 | 0 | 15.8 (p75 32.6, p90 39.4) | 8837 (p75 9699, p90 10263) |
| nombres | 150 | 2 | 14.8 (p75 19.2, p90 27.9) | 5343 (p75 7164, p90 7349) |
| fecha | 148 | 0 | 13.7 (p75 19, p90 21.4) | 6466 (p75 6790, p90 6829) |
| foto | 148 | 0 | 8 (p75 9.8, p90 14.9) | 4222 (p75 5304, p90 6061) |

### aporte

| Paso | N | Fallan | Conductual s | Técnico ms |
|---|---|---|---|---|
| abrir_regalos | 59 | 0 | 8.1 (p75 11.4, p90 15) | 713 (p75 1009, p90 1912) |
| regalar | 59 | 5 | 66.5 (p75 74.5, p90 90.3) | 10800 (p75 12813, p90 20502) |

### invitados

| Paso | N | Fallan | Conductual s | Técnico ms |
|---|---|---|---|---|
| ir_a_invitados | 62 | 0 | 3 (p75 11.2, p90 13.9) | 2932 (p75 3745, p90 5277) |
| alta_invitado | 139 | 35 | 10.5 (p75 11.4, p90 13.4) | 4991 (p75 15000, p90 15003) |
| buscar | 27 | 0 | 4.2 (p75 4.9, p90 14.3) | 400 (p75 406, p90 423) |

### rsvp

| Paso | N | Fallan | Conductual s | Técnico ms |
|---|---|---|---|---|
| abrir_sitio | 47 | 0 | 1.6 (p75 2.8, p90 3.4) | 691 (p75 917, p90 1416) |
| confirmar | 47 | 1 | 13.8 (p75 17.8, p90 19.3) | 6163 (p75 8025, p90 8990) |

## Respuestas lentas de la API (> 3 s) registradas

| Pedido | Veces |
|---|---|
| PUT /api/wedding | 360 |
| GET /api/wedding | 51 |
| POST /api/checkout | 32 |
| POST /api/wedding/payout | 18 |
| POST /api/test-payments/ord_S-NW3bLt9QsBQ8XS | 1 |
| POST /api/test-payments/ord_S4IdTKf9kX8Ed-8_ | 1 |
| POST /api/test-payments/ord_2qDMn0M7P2TcezzE | 1 |
| POST /api/test-payments/ord_1657D-WIC7h9bn1S | 1 |
| POST /api/test-payments/ord_T5dhfxLtPCIOV5d0 | 1 |
| POST /api/test-payments/ord_P9yJ29bP64dUxwwA | 1 |
| POST /api/test-payments/ord_Rc_oMT_LhzEibKx0 | 1 |
| POST /api/test-payments/ord_PeitPHDe1rdIWb-D | 1 |
| POST /api/test-payments/ord_ow5eSN8a_Iw4vUSe | 1 |
| POST /api/public/mateo-y-hernan/contributions | 1 |
| POST /api/test-payments/ord_9_z9Sz9vD7XkKq1b | 1 |
| POST /api/test-payments/ord_vhUemJV4mNAQJUay | 1 |
| POST /api/test-payments/ord_MY4b8wAsyfrfCtn7 | 1 |
| POST /api/test-payments/ord_v3JlRih7g-QClIme | 1 |
| POST /api/test-payments/ord_l0m0mBTJKhbcfijU | 1 |
| POST /api/test-payments/ord_O88D6aVUYgrtWX02 | 1 |

