# 08 · Auditoría mobile por ancho de pantalla

Barrido de 17 pantallas en 320 px, 360 px, 375 px, 390 px, 414 px, 430 px, compu 1280 (`motor/barrido.mjs`), con una cuenta con Celebración publicada.
Capturas comparables: `resultados/barrido/capturas/<pantalla>-<ancho>.png`. Medido en la compilación de producción, wifi local hacia Supabase.
Nota: «Ir al contenido» (el enlace para saltar al contenido) aparece contado como toque chico porque queda medido fuera de pantalla; no es un problema.

## Scroll lateral y elementos cortados

| Pantalla | Ancho | Scroll lateral | Fuera del borde |
|---|---|---|---|
| panel_catalogo | 320 | no | Regalos individuales, Crear regalo, Agregar el pack Luna de miel, Ver qué incluye el pack Luna d, Agregar el pack Hogar |
| panel_aportes | 320 | no | Agradecidos |
| panel_catalogo | 360 | no | Agregar el pack Luna de miel, Ver qué incluye el pack Luna d, Agregar el pack Hogar, Ver qué incluye el pack Hogar, Agregar el pack Experiencias |
| panel_aportes | 360 | no | Agradecidos |
| panel_catalogo | 375 | no | Agregar el pack Luna de miel, Ver qué incluye el pack Luna d, Agregar el pack Hogar, Ver qué incluye el pack Hogar, Agregar el pack Experiencias |
| panel_aportes | 375 | no | Agradecidos |
| panel_catalogo | 390 | no | Agregar el pack Luna de miel, Ver qué incluye el pack Luna d, Agregar el pack Hogar, Ver qué incluye el pack Hogar, Agregar el pack Experiencias |
| panel_catalogo | 414 | no | Agregar el pack Luna de miel, Ver qué incluye el pack Luna d, Agregar el pack Hogar, Ver qué incluye el pack Hogar, Agregar el pack Experiencias |
| panel_catalogo | 430 | no | Agregar el pack Luna de miel, Ver qué incluye el pack Luna d, Agregar el pack Hogar, Ver qué incluye el pack Hogar, Agregar el pack Experiencias |

En el catálogo y en Aportes lo que queda «fuera del borde» son tarjetas de un carrusel horizontal (diseño intencional), no contenido roto.

## Toques menores a 44 px (cantidad / interactivos visibles)

| Pantalla | 320 | 360 | 375 | 390 | 414 | 430 | desktop |
|---|---|---|---|---|---|---|---|
| landing | 5/22 | 5/20 | 5/20 | 5/20 | 6/20 | 6/20 | 10/20 |
| registro | 11/31 | 8/29 | 8/29 | 8/29 | 9/30 | 9/30 | 14/29 |
| ingresar | 9/28 | 6/29 | 6/28 | 6/28 | 7/29 | 7/28 | 13/28 |
| ejemplo | 3/16 | 4/16 | 4/16 | 4/16 | 4/16 | 4/16 | 4/16 |
| encontrar | 2/5 | 2/5 | 2/5 | 2/5 | 2/5 | 2/5 | 3/5 |
| clave | 1/3 | 1/3 | 1/3 | 1/3 | 1/3 | 1/3 | 1/3 |
| panel_inicio | 4/11 | 4/11 | 4/11 | 4/11 | 4/11 | 4/11 | 6/14 |
| panel_regalos | 16/26 | 16/26 | 16/26 | 16/26 | 18/28 | 18/28 | 18/33 |
| panel_catalogo | 23/31 | 23/31 | 23/31 | 23/31 | 23/31 | 23/31 | 23/36 |
| panel_aportes | 10/18 | 10/18 | 10/18 | 10/18 | 10/18 | 10/18 | 9/23 |
| panel_cobro | 5/16 | 5/16 | 5/16 | 5/16 | 5/16 | 5/16 | 6/21 |
| panel_sitio | 1/22 | 1/22 | 1/22 | 1/22 | 1/22 | 1/22 | 4/26 |
| panel_invitados | 3/12 | 3/12 | 3/12 | 3/12 | 3/12 | 3/12 | 4/16 |
| panel_mesas | 3/13 | 3/13 | 3/13 | 3/13 | 3/13 | 3/13 | 5/17 |
| panel_perfil | 2/24 | 2/24 | 2/24 | 2/24 | 2/24 | 2/24 | 9/28 |
| sitio_publico | 3/10 | 4/10 | 4/10 | 4/10 | 4/10 | 4/10 | 4/10 |
| sitio_regalos | 12/21 | 13/21 | 13/21 | 14/22 | 14/22 | 14/22 | 14/22 |

## Textos menores a 12 px

| Pantalla | 320 | 360 | 375 | 390 | 414 | 430 | desktop |
|---|---|---|---|---|---|---|---|
| landing | 60 | 60 | 60 | 60 | 57 | 56 | 57 |
| registro | 60 | 60 | 60 | 60 | 57 | 56 | 57 |
| ingresar | 60 | 60 | 60 | 60 | 57 | 56 | 57 |
| ejemplo | 9 | 9 | 9 | 9 | 9 | 9 | 9 |
| encontrar | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| clave | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| panel_inicio | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| panel_regalos | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| panel_catalogo | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| panel_aportes | 0 | 0 | 0 | 0 | 0 | 0 | 4 |
| panel_cobro | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| panel_sitio | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| panel_invitados | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| panel_mesas | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| panel_perfil | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sitio_publico | 6 | 6 | 6 | 6 | 6 | 6 | 6 |
| sitio_regalos | 2 | 2 | 2 | 2 | 2 | 2 | 2 |

Ejemplos (375 px): landing: $ 120.000 9.38px, Regalar 10.05px, $ 360.000 9.38px, Regalar 10.05px · registro: $ 120.000 9.38px, Regalar 10.05px, $ 360.000 9.38px, Regalar 10.05px · ingresar: $ 120.000 9.38px, Regalar 10.05px, $ 360.000 9.38px, Regalar 10.05px · ejemplo: REGALOS 10px, CONFIRMAR 10px, DÍAS 11px, HS 11px · sitio_publico: REGALOS 10px, CONFIRMAR 10px, DÍAS 11px, HS 11px · sitio_regalos: REGALOS 10px, CONFIRMAR 10px

## Largo de página (pantallas de scroll) y acción principal

| Pantalla | 320 | 360 | 375 | 390 | 414 | 430 | desktop |
|---|---|---|---|---|---|---|---|
| landing | 7.8 · CTA 1ª | 6.2 · CTA 1ª | 6.2 · CTA 1ª | 5.6 · CTA 1ª | 5.7 · CTA 1ª | 5.3 · CTA 1ª | 4.2 · CTA 1ª |
| registro | 7.8 · CTA 1ª | 6.2 · CTA 1ª | 6.2 · CTA 1ª | 5.6 · CTA 1ª | 5.7 · CTA 1ª | 5.3 · CTA 1ª | 4.2 · CTA 1ª |
| ingresar | 7.8 · CTA 1ª | 6.2 · CTA 1ª | 6.2 · CTA 1ª | 5.6 · CTA 1ª | 5.7 · CTA 1ª | 5.3 · CTA 1ª | 4.2 · CTA 1ª |
| ejemplo | 9.2 · CTA 1ª | 7.4 · CTA 1ª | 7.3 · CTA 1ª | 6.6 · CTA 1ª | 6.6 · CTA 1ª | 6.1 · CTA 1ª | 7.4 · CTA 1ª |
| encontrar | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª |
| clave | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª |
| panel_inicio | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| panel_regalos | 2.3 · CTA 1ª | 1.8 · CTA 1ª | 1.9 · CTA 1ª | 1.7 · CTA 1ª | 1.7 · CTA 1ª | 1.6 · CTA 1ª | 1.5 · CTA 1ª |
| panel_catalogo | 1.3 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1.2 · CTA 1ª |
| panel_aportes | 1.7 | 1.3 | 1.3 | 1.1 | 1.1 | 1 | 1 |
| panel_cobro | 1.2 · CTA no visible | 1 · CTA no visible | 1 · CTA no visible | 1 · CTA no visible | 1 · CTA no visible | 1 · CTA no visible | 1 · CTA no visible |
| panel_sitio | 2.2 · CTA 1ª | 1.7 · CTA 1ª | 1.7 · CTA 1ª | 1.4 · CTA 1ª | 1.4 · CTA 1ª | 1.3 · CTA 1ª | 1.1 · CTA 1ª |
| panel_invitados | 1.1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª | 1 · CTA 1ª |
| panel_mesas | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| panel_perfil | 2.6 · CTA 1ª | 1.9 · CTA 1ª | 1.9 · CTA 1ª | 1.7 · CTA 1ª | 1.7 · CTA 1ª | 1.5 · CTA 1ª | 1.5 · CTA 1ª |
| sitio_publico | 3.8 · CTA 1ª | 3.2 · CTA 1ª | 3.2 · CTA 1ª | 3 · CTA 1ª | 3 · CTA 1ª | 2.8 · CTA 1ª | 3 · CTA 1ª |
| sitio_regalos | 8 · CTA y=839 | 6.5 · CTA y=901 | 6.6 · CTA y=914 | 6.6 · CTA y=982 | 6.8 · CTA y=1004 | 6.4 · CTA y=1065 | 2.5 · CTA y=862 |

«CTA 1ª»: la acción principal entra en la primera pantalla. «CTA y=…»: hay que bajar hasta esa altura para verla.

## Tiempo hasta ver contenido (ms, carga directa de la ruta)

| Pantalla | 320 | 360 | 375 | 390 | 414 | 430 | desktop |
|---|---|---|---|---|---|---|---|
| landing | 1022 | 890 | 898 | 835 | 1103 | 807 | 823 |
| registro | 993 | 924 | 824 | 840 | 826 | 850 | 833 |
| ingresar | 1292 | 818 | 829 | 825 | 845 | 817 | 825 |
| ejemplo | 853 | 707 | 730 | 717 | 719 | 709 | 714 |
| encontrar | 754 | 674 | 729 | 684 | 680 | 681 | 679 |
| clave | 687 | 677 | 675 | 673 | 672 | 672 | 669 |
| panel_inicio | 2419 | 3265 | 2462 | 3304 | 2430 | 2479 | 2458 |
| panel_regalos | 2897 | 3880 | 2799 | 3797 | 2836 | 2875 | 2803 |
| panel_catalogo | 2795 | 4012 | 2827 | 3345 | 2840 | 2838 | 2801 |
| panel_aportes | 2811 | 3447 | 2840 | 2820 | 2841 | 2788 | 2881 |
| panel_cobro | 3372 | 2864 | 2854 | 2797 | 2840 | 2884 | 3026 |
| panel_sitio | 2717 | 2792 | 2700 | 2768 | 2728 | 2738 | 2723 |
| panel_invitados | 2404 | 2382 | 2449 | 2394 | 2403 | 2461 | 2397 |
| panel_mesas | 2407 | 2551 | 2420 | 2556 | 3263 | 2416 | 2818 |
| panel_perfil | 2923 | 2927 | 2997 | 3416 | 4112 | 2933 | 3022 |
| sitio_publico | 1143 | 1013 | 1004 | 1034 | 1227 | 1018 | 990 |
| sitio_regalos | 1055 | 1029 | 1015 | 1060 | 1196 | 1020 | 1049 |

Las pantallas del panel muestran «Cargando tu evento…» hasta tener los datos del servidor: por eso tardan 2,4–4 s aun con wifi.
