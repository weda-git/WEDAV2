# 11 · Experimento de una sola variable

**Escenario:** E41 (pareja que llega desde Instagram) quiere publicar. 20 repeticiones por condición, con la **misma semilla** (4141): en cada condición, las decisiones del perfil (errores, plan, pago rechazado o cancelado) salen de la misma secuencia, y cambia **una sola** variable frente a la base.
Lotes: `resultados/exp-<variante>`. El tiempo conductual es el del modelo; el técnico, el medido. Los tiempos son de los recorridos exitosos.

| Condición | Válidos | Éxito | Abandono | Fracaso | Conductual s, mediana | Técnico s, mediana | Interacciones (mediana) | Fricciones por recorrido | Motivos |
|---|---|---|---|---|---|---|---|---|---|
| Base · 390 px · 4G | 20 | 19 | 1 | 0 | 147.9 (p90 160.4) | 67 (p90 75) | 34 | 3.4 | abandono: duda (1) |
| Impaciente · 390 px · 4G | 20 | 18 | 2 | 0 | 147.5 (p90 160.4) | 66 (p90 74) | 34 | 3.7 | abandono: duda (2) |
| Meticuloso · 390 px · 4G | 20 | 18 | 2 | 0 | 366 (p90 403.2) | 86 (p90 89) | 30 | 2.5 | abandono: duda (2) |
| Base · 390 px · **3G** | 20 | 19 | 1 | 0 | 155.4 (p90 166) | 73 (p90 81) | 35 | 4.3 | abandono: duda (1) |
| Base · **430 px** · 4G | 20 | 16 | 4 | 0 | 148.9 (p90 166.4) | 69 (p90 73) | 34 | 3.4 | abandono: duda (4) |

## Lectura

- **Impaciente · 390 px · 4G** frente a la base: éxito 18/20 vs 19/20; conductual 147.5 s vs 147.9 s; técnico 66 s vs 67 s.
- **Meticuloso · 390 px · 4G** frente a la base: éxito 18/20 vs 19/20; conductual 366 s vs 147.9 s; técnico 86 s vs 67 s.
- **Base · 390 px · 3G** frente a la base: éxito 19/20 vs 19/20; conductual 155.4 s vs 147.9 s; técnico 73 s vs 67 s.
- **Base · 430 px · 4G** frente a la base: éxito 16/20 vs 19/20; conductual 148.9 s vs 147.9 s; técnico 69 s vs 67 s.

Con 20 repeticiones por condición, una diferencia de 1–2 recorridos no es concluyente. Lo que sí se puede atribuir a la variable son las diferencias de tiempo, porque el resto del recorrido es igual.

## Conclusión

- **La variable que más pesa es el modo de lectura.** Leer todo (meticuloso) multiplica por 2,5 el tiempo conductual (366 s contra 148 s). La mayor parte se va en el diálogo Publicar y en sus pendientes, que es la pantalla con más texto del recorrido. Por eso F-02 y F-03 pesan más en las personas que leen todo y necesitan confirmar cada decisión (B17, B22).
- **El 3G suma unos 6 s técnicos y 8 s conductuales**, y no cambia el éxito en este escenario. La pérdida de texto (F-04) aparece en el registro y en el ingreso cuando se escribe rápido. Acá el perfil espera a leer antes de escribir.
- **Ni el ancho (390 contra 430 px) ni la impaciencia cambian los tiempos** de forma apreciable. La diferencia de éxito con 430 px (16 contra 19 de 20) **no se le puede atribuir al ancho**: las semillas son iguales, pero la secuencia aleatoria se corre cuando cambia qué botones quedan chicos (el modelo de toque consume números). En todos los casos el motivo fue el mismo, la duda al ver los pendientes antes de pagar (F-03).
- E41 ya no lee (lectura «nada») y tiene 120 s de paciencia por tarea. «Impaciente» solo le baja la paciencia a 48 s, y como sus tareas son cortas, casi no cambia el resultado.
