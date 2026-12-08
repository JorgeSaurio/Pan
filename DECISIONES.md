# Decisiones de diseño

Cuando el prompt original era ambiguo o contradictorio, se eligió la opción más simple y segura.

| # | Tema | Decisión | Motivo |
|---|---|---|---|
| 1 | Aspecto de Pan | Orejas **erguidas** y grandes, cabeza negra con cejas y mejillas color fuego, cuerpo blanco moteado de gris, mancha negra en la base de la cola, arnés rojo y collar de mostacillas. | Así es Pan en sus fotos. El prompt decía «orejas caídas». Las orejas solo caen hacia atrás cuando está triste o dormida. |
| 2 | Fotos reales | Las fotos de `img/` **no se versionan** ni se incluyen en el juego: Pan se dibuja con formas en el canvas. | Privacidad (las fotos muestran el interior de una casa) y la regla del prompt de usar gráficos propios. |
| 3 | Cambiar de personaje | Tecla `H` en lugar de `Tab`. | Capturar `Tab` impide navegar con el teclado (WCAG 2.1.2). |
| 4 | Teclas de acción | `1`–`5` como pedía el prompt, más `6` (socializar) y `7` (cambiar de lugar). | Hay más de 5 acciones. |
| 5 | Barra de energía | Se llama **Ejercicio** y baja con el tiempo, igual que las demás (100 = bien). | La versión invertida («sube si no corre») chocaba con el bono «todas las barras sobre 60». |
| 6 | Hambre | La barra mide la **saciedad** (100 = llena). «Tiene hambre» = barra < 70; sobrealimentar = barra > 90. | Coincide con los umbrales del prompt. |
| 7 | Acciones sin necesidad | Alimentar sin hambre o dar agua sin sed **no suma ni resta**: solo da un consejo. Sobrealimentar sí resta. | Educa sin castigar en exceso. |
| 8 | Dormir sin sueño | Si el descanso es ≥ 85, Pan no se duerme. Con descanso ≥ 40 se duerme, pero sin puntos. | Evita sumar puntos en bucle. |
| 9 | Despertar | Cualquier acción de cuidado durante la siesta la despierta (−3) y **no** se ejecuta. Cambiar de persona no la despierta. | Regla del prompt, más claridad. |
| 10 | Paseo | Los puntos y los efectos llegan al **completarse**. Con Tomás dura 12 s en lugar de 8 y rinde más. | «Se completa el paseo». |
| 11 | Perritos | Toby acepta todo si tiene energía. Luna exige confianza (salúdala 2 veces para jugar y 4 para correr). Coco nunca corre. Hay una pausa de 4 s entre interacciones. | Personalidades del prompt. Negarse da un consejo, nunca un castigo. |
| 12 | Vínculo y lengüetazos | Lengüetazo al cruzar 15, 35, 60 y 85 de vínculo. Con el vínculo en 100, uno cada 8 cuidados. | Progresión visible y finita. |
| 13 | CSP | Se inyecta **solo en el build** (plugin de Vite). | El servidor de desarrollo de Vite necesita estilos en línea y WebSocket. Las pruebas E2E corren contra el build, con la CSP activa. |
| 14 | Tiempo ausente | Sin reloj de pared: el tiempo solo avanza con frames. *Delta time* limitado a 0,1 s y pausa automática al ocultar la pestaña. | Pan no sufre por la ausencia del jugador. |
| 15 | Nombres | No hay campos para que el jugador escriba nombres. | Elimina por completo un vector de entrada. |
| 16 | Humanos | Diseño neutro (sin rasgos de género) y tonos de piel distintos. Se mantienen los nombres del prompt. | Pedido explícito: humanos indistintos en forma, género o raza. |
| 17 | Velocidad lenta | Multiplica el *delta time* por 0,5. | Simple y no altera el balance. |
