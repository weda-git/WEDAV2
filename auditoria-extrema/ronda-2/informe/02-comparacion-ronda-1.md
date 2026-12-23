# 02 · Comparación con la primera ronda

Línea de base de la ronda 1: 1.098 recorridos, 1.044 válidos, 93,3 % de éxito. En publicar: 158 válidos y 75,3 % de éxito.

## Qué es comparable y qué no

- **Mismo motor y mismo modelo de comportamiento** (la misma población de arquetipos, las mismas reglas de duda y paciencia y el mismo servidor local contra Supabase). Por eso el escenario de publicar de las dos rondas se puede comparar en sus hitos.
- **Diferencias de método:**
  - En la ronda 2, cada recorrido de publicar sortea una forma de navegar (salir y volver, recargar, pestaña nueva). La ronda 1 solo hacía «salir a resolver y volver». Para comparar sin ese efecto está el subgrupo «normal» (57).
  - En la ronda 2, el registro espera a que la página cargue antes de escribir. Así que la pérdida de texto con red lenta (F-04) **no se puede comparar**.
  - La ronda 1 contaba los controles chicos, pero no probaba toques. Las tasas de toque fallido de B **no tienen línea de base**.
- **El 87,4 % global de la ronda 2 no se compara con el 93,3 % de la ronda 1:** son mezclas distintas de escenarios. D tiene una tasa baja a propósito, porque mide si se encuentra información que en buena parte no existe en la landing.

## Publicar: ronda 1 contra ronda 2

| Métrica | Ronda 1 (n = 158) | Ronda 2 (n = 199) | Ronda 2 «normal» (n = 57) | Lectura |
|---|---|---|---|---|
| Éxito | 75,3 % | **79,4 %** | 82,5 % | mejoró |
| Fracaso | 8,2 % (13) | **3,0 %** (6) | 3,5 % | mejoró: 10 de los 13 de la ronda 1 eran F-01 |
| Abandono | 16,5 % | 17,6 % | 14,0 % | igual |
| Eligen plan | 98,1 % | 98,0 % | — | igual |
| Llegan al checkout | 75,9 % | **80,9 %** | 82,5 % | mejoró |
| Del plan al checkout | 77,4 % (120 de 155) | 82,6 % (161 de 195) | — | mejoró, por la caída de F-01 |
| Del checkout al pago | 99,2 % (119 de 120) | 98,1 % (158 de 161) | — | igual (3 «el pago no salió», reintento del modelo) |
| Recorridos con «repite elección» | **138** (340 veces) | **17** (17 veces) | 0 | mejoró: los 17 son de pestaña nueva, el comportamiento definido |
| Conductual, mediana | 182 s | 177 s | 176 s | igual |
| Técnico, mediana | 81 s | 80 s | 80 s | igual |
| De «Aprobar» a «¡Felicitaciones!» (técnico) | 14 s | 13,2 s | — | igual (servidor local) |

**Causas de la caída entre el plan y el checkout:**

| Causa | Ronda 1 | Ronda 2 |
|---|---|---|
| Duda al ver 1 a 3 pendientes después de elegir el plan (F-03) | 17 de 155 (11,0 %) | 25 de 195 (12,8 %) |
| Fecha obligatoria y la pareja no la tiene | 7 | 6 |
| Hoja de Eventos fuera de pantalla en compu (F-01) | 10 | **0** |
| Otros fracasos | 1 | 3 |

## Conclusiones con su evidencia

| | Qué | Evidencia |
|---|---|---|
| **Mejoró** | La hoja de secciones en compu | 20 de 20 en la validación; 0 fracasos «Ceremonia» en A (eran 10) |
| **Mejoró** | El plan recordado | 504 de 504 reaperturas correctas donde corresponde; «repite elección» bajó de 138 a 17 recorridos |
| **Mejoró** | Doble alta de invitados | 10 de 10 casos con un solo registro; antes había duplicados (F-05) |
| **Se mantuvo** | La duda por pendientes después de elegir el plan (F-03) | 11,0 % contra 12,8 %: la diferencia está dentro del ruido. El arreglo F-02 no la toca |
| **Se mantuvo** | Fecha obligatoria como freno | 7 contra 6 |
| **Se mantuvo** | Info de confianza fuera de la landing (F-08) | 0 temas de pago ni de datos en el contenido de la landing |
| **Empeoró** | Nada medido empeoró | — |
| **Nuevo** | WhatsApp con el borde rojo en el país; tercer toque que cae en la barra; «Pagar» con un guardado en curso; textos «a completar» en Términos y Privacidad | `08-hallazgos-y-backlog.md` |
| **No comparable** | Texto borrado con red lenta; tasas de toque; éxito global | Cambió el método (ver arriba) |

**Causalidad:** atribuimos la baja de fracasos a F-01 porque el fracaso concreto de la ronda 1 (no se ve la hoja de Eventos en compu) no aparece en la ronda 2 y la validación lo confirma aparte. Atribuimos la baja de «repite elección» a F-02 porque los 17 que quedan son exactamente los de pestaña nueva, donde el arreglo no aplica por diseño. La suba del éxito total no se atribuye entera a los arreglos: la mezcla de formas de navegar es distinta.
