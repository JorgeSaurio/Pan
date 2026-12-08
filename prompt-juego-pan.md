# Prompt para Claude Code: «Pan y su manada», un juego de cuidado animal

> Copia todo este documento como instrucción inicial para Claude Code.

---

## 1. Rol y objetivo

Actúa como **desarrollador senior de videojuegos web**, con experiencia en diseño de juegos para todo público, accesibilidad y desarrollo seguro.

Tu tarea es construir un **juego 2D sencillo, completo y jugable en el navegador**, llamado **«Pan y su manada»**. Gira en torno al **cuidado responsable de los animales**. La protagonista es **Pan**, una perrita. Varios personajes humanos la cuidan, y ella interactúa también con otros perritos.

El mensaje del juego es positivo y educativo: **cuidar a un animal es una responsabilidad diaria que se devuelve en cariño.**

---

## 2. Forma de trabajar (obligatorio)

1. **Planifica antes de programar.** Primero presenta un plan breve con la arquitectura, la estructura de carpetas, la lista de tareas y los riesgos. Luego empieza.
2. **Trabaja por iteraciones pequeñas y verificables.** Haz un commit por funcionalidad, con mensajes claros (formato Conventional Commits).
3. **No inventes requisitos.** Si algo es ambiguo, elige la opción más simple y segura y anótala en `DECISIONES.md`.
4. **Ejecuta las pruebas y el linter después de cada cambio importante.** No des una tarea por terminada si algo falla.
5. **Al final**, entrega un resumen de lo hecho, cómo ejecutarlo y las limitaciones conocidas.

---

## 3. Stack técnico

| Aspecto | Elección | Motivo |
|---|---|---|
| Lenguaje | **TypeScript** (modo `strict`) | Tipos seguros, menos errores |
| Render | **HTML5 Canvas 2D** (sin motor externo) | Sencillo y sin dependencias pesadas |
| Build | **Vite** | Rápido y estándar |
| Pruebas | **Vitest** (unitarias) + **Playwright** (extremo a extremo) | Cobertura de lógica y de flujo |
| Calidad | **ESLint** + **Prettier** | Estilo consistente |
| Persistencia | `localStorage`, validado con esquema (**Zod**) | Sin servidor ni datos personales |
| Backend | **Ninguno** | Superficie de ataque mínima |

**Dependencias:** usa el mínimo posible. Fija las versiones exactas en `package-lock.json`, verifica que estén mantenidas y ejecuta `npm audit` sin vulnerabilidades altas o críticas.

---

## 4. Diseño del juego

### 4.1 Personajes

**Pan (protagonista)**
- Perrita mestiza, alegre, de orejas caídas y cola inquieta.
- Tiene **estados visibles**: feliz, hambrienta, cansada, aburrida, con sueño, durmiendo y triste.
- Expresa su estado con animaciones simples: mueve la cola, salta, se echa, bosteza o baja las orejas.

**Personajes humanos (mínimo 3, cada uno con una especialidad)**

| Personaje | Rol | Bonificación |
|---|---|---|
| **Sofía** | Le da de comer y agua | +10 % de puntos al alimentar |
| **Tomás** | La saca a pasear | Paseos más largos |
| **Abuela Rosa** | Juega con ella y la calma para dormir | Pan se duerme más rápido |

- El jugador **cambia de personaje activo** con una tecla o un botón.
- Los personajes tienen diálogos breves y amables que enseñan buenas prácticas (por ejemplo: «El agua fresca siempre tiene que estar disponible»).

**Otros perritos (mínimo 3, controlados por el juego)**
- **Toby** (juguetón), **Luna** (tímida) y **Coco** (anciano y tranquilo).
- Pan puede **saludarlos, jugar con ellos o correr con ellos** en el parque.
- Socializar suma puntos y mejora el ánimo de Pan. Si se fuerza a un perrito tímido o cansado, la interacción no ocurre y aparece un consejo educativo, sin castigo duro.

### 4.2 Necesidades de Pan (barras de 0 a 100)

| Necesidad | Baja con el tiempo | Se cubre con |
|---|---|---|
| 🍖 **Hambre** | Sí | Dar de comer |
| 💧 **Sed** | Sí | Dar agua |
| 🦮 **Paseo** | Sí | Pasear |
| 🏃 **Energía/ejercicio** | Sube si no corre (inquietud) | Hacerla correr y jugar |
| 😴 **Descanso** | Baja con la actividad | Dormir |
| ❤️ **Felicidad** | Depende de todas las anteriores | Cuidado general y socialización |

- Las barras se muestran con **número, color e ícono** (nunca solo color).
- Las tasas de cambio viven en un archivo de configuración (`config/balance.ts`), no repartidas por el código.

### 4.3 Sistema de puntos

**Se suman puntos por:**

| Acción | Puntos base | Condición |
|---|---|---|
| Darle de comer | +10 | Solo si tiene hambre (hambre < 70) |
| Darle agua | +5 | Solo si tiene sed |
| Pasearla | +15 | Se completa el paseo |
| Hacerla correr / jugar | +12 | Tiene energía suficiente |
| Dormirla | +8 | Está cansada (descanso < 40) |
| Socializar con otro perrito | +10 | El otro perrito está dispuesto |
| Todas las barras sobre 60 durante 1 minuto | +25 | Bono de «cuidado ejemplar» |

**Se restan puntos por:**

| Situación | Puntos |
|---|---|
| Una necesidad llega a 0 | −5 por cada 10 segundos |
| Sobrealimentarla (comida con hambre > 90) | −5 y aviso educativo |
| Hacerla correr agotada (descanso < 15) | −8 y aviso educativo |
| Despertarla antes de tiempo | −3 |

**Reglas:**
- El puntaje **nunca baja de 0**.
- Toda la lógica de puntos va en funciones puras y testeables (`scoring.ts`).
- **Nunca hay violencia ni maltrato representado.** Si se descuida a Pan, ella se ve triste y se echa, y aparece un mensaje que motiva a cuidarla. No hay muerte, heridas ni imágenes angustiantes.

### 4.4 Amor y lengüetazos 💕

- Pan tiene un **medidor de vínculo** con cada personaje humano, que sube mientras ese personaje la cuida.
- Al superar ciertos umbrales, Pan responde con:
  - **Corazones** que flotan sobre ella.
  - **Lengüetazos de cariño** (animación con un sonido suave opcional).
  - **Saltitos de alegría** y la cola moviéndose más rápido.
- Los lengüetazos dan un pequeño bono (+3) y se registran en un **«Álbum de cariño»** con hitos desbloqueables (por ejemplo: «Primer lengüetazo de Sofía», «10 paseos con Tomás»).

### 4.5 Escenarios

1. **Casa:** el plato de comida, el bebedero y la cama de Pan.
2. **Parque:** donde se pasea, se corre y se encuentra a los otros perritos.
3. **Ciclo día/noche simple:** de noche, Pan necesita más descanso.

### 4.6 Flujo y controles

- **Pantallas:** inicio → instrucciones → juego → pausa → resumen de sesión.
- **Teclado:** flechas o WASD para moverse; `1`–`5` para las acciones; `Tab` para cambiar de personaje; `P` o `Esc` para pausar.
- **Ratón y táctil:** botones grandes en pantalla (mínimo 44×44 px).
- El juego se **pausa automáticamente** cuando la pestaña pierde el foco (API Page Visibility).
- Al terminar una sesión, el resumen muestra los puntos, los lengüetazos recibidos, los hitos y **un consejo real de cuidado animal**.

---

## 5. Normas y buenas prácticas

> En ninguna parte del código ni de la documentación afirmes que el juego está «certificado». Usa la frase **«diseñado en alineación con»**. Solo un organismo acreditado puede certificar.

### 5.1 Calidad del software: ISO/IEC 25010
Cubre explícitamente estas características:
- **Adecuación funcional:** todas las mecánicas descritas funcionan.
- **Eficiencia de desempeño:** 60 FPS estables en un equipo modesto; bucle con `requestAnimationFrame` y *delta time*; sin fugas de memoria.
- **Compatibilidad:** las últimas 2 versiones de Chrome, Firefox, Safari y Edge.
- **Usabilidad / capacidad de interacción:** ver 5.3.
- **Fiabilidad:** el juego no se cae ante datos guardados corruptos (los descarta y empieza de nuevo, avisando al jugador).
- **Seguridad:** ver 5.2.
- **Mantenibilidad:** módulos pequeños, alta cohesión, bajo acoplamiento, sin código duplicado ni números mágicos.
- **Portabilidad:** se compila a archivos estáticos que funcionan en cualquier hosting.

### 5.2 Seguridad e integridad informática: ISO/IEC 27001 / 27002 y OWASP
- **Sin recolección de datos personales.** No hay cuentas, analítica, cookies de seguimiento ni terceros.
- **Content Security Policy** estricta en `index.html`: `default-src 'self'`, sin `unsafe-inline` ni `unsafe-eval`.
- **Prohibido** `eval`, `new Function`, `innerHTML` con datos variables y `document.write`. Usa `textContent`.
- **Validación de entradas:** todo lo que se lea de `localStorage` se valida con Zod antes de usarse. Los nombres (si se permiten) tienen longitud máxima y caracteres saneados.
- **Integridad del guardado:** incluye un número de versión del esquema y una suma de verificación (hash SHA-256 vía Web Crypto). Si no coincide, el guardado se descarta. Documenta que esto detecta corrupción accidental, no trampas deliberadas, porque todo ocurre en el cliente.
- **Cadena de suministro:** dependencias mínimas, `npm audit` en CI, lockfile versionado, y Subresource Integrity si algún recurso se carga externamente (preferible: ninguno).
- **Sin secretos** en el repositorio. Agrega un `.gitignore` adecuado.
- Incluye un `SECURITY.md` con la forma de reportar vulnerabilidades (alineado con ISO/IEC 29147 y 30111).

### 5.3 Usabilidad y accesibilidad: ISO 9241-110 / 9241-210 e ISO/IEC 40500 (WCAG 2.x, nivel AA)
- Contraste mínimo de 4.5:1 en textos.
- Información nunca transmitida **solo por color**.
- Juego **100 % jugable con teclado**, con foco visible.
- Menús y textos en HTML accesible (no solo en el canvas), con `aria-live` para avisos importantes.
- **Opciones:** volumen independiente de música y efectos, silencio total, velocidad del juego (lento/normal), reducción de movimiento (respeta `prefers-reduced-motion`), modo alto contraste y tamaño de texto.
- Sin destellos de más de 3 por segundo.
- Mensajes de error claros y acciones reversibles.

### 5.4 Ciclo de vida y pruebas: ISO/IEC/IEEE 12207 e ISO/IEC/IEEE 29119
- Pruebas unitarias para: puntuación, decaimiento de necesidades, vínculo, validación de guardado y límites (puntos ≥ 0, barras entre 0 y 100).
- **Cobertura mínima del 85 %** en la lógica del juego (`src/core`).
- Pruebas E2E con Playwright: iniciar partida, alimentar, pasear, dormir, pausar y cargar un guardado corrupto.
- Pipeline de CI (GitHub Actions): lint → typecheck → test → build → audit.

### 5.5 Contenido apto para todo público y privacidad infantil
- Contenido adecuado para **PEGI 3 / ESRB E**: sin violencia, sin lenguaje inapropiado, sin miedo.
- **Sin compras, anuncios, cajas de botín ni mecánicas manipuladoras** (sin temporizadores que presionen a volver ni culpa por ausencia).
- Si el jugador cierra el juego, **el tiempo no corre** mientras está fuera: Pan no sufre por la ausencia del jugador.
- Cumple por diseño con el RGPD, COPPA y la Ley 21.719 de Chile sobre protección de datos personales, al **no tratar datos personales**.
- Mensajes educativos con base en el bienestar animal real (alimentación adecuada, agua, ejercicio, descanso, socialización). Agrega una nota de que el juego no reemplaza el consejo de un veterinario.

---

## 6. Arquitectura sugerida

```
pan-y-su-manada/
├── src/
│   ├── core/            # Lógica pura, sin DOM (testeable)
│   │   ├── needs.ts
│   │   ├── scoring.ts
│   │   ├── bond.ts
│   │   ├── dogs-ai.ts
│   │   └── state.ts
│   ├── config/
│   │   └── balance.ts   # Todas las constantes de balance
│   ├── render/          # Dibujo en canvas y animaciones
│   ├── ui/              # Menús, HUD y opciones accesibles (HTML)
│   ├── input/           # Teclado, ratón y táctil
│   ├── audio/
│   ├── persistence/     # Guardado validado con Zod + checksum
│   └── main.ts
├── tests/
│   ├── unit/
│   └── e2e/
├── public/assets/       # Sprites y sonidos ORIGINALES o con licencia libre
├── README.md
├── DECISIONES.md
├── SECURITY.md
├── ACCESIBILIDAD.md
├── CREDITOS.md          # Licencia de cada recurso usado
└── LICENSE
```

**Principio clave:** la lógica del juego (`core`) está totalmente separada del dibujo y del DOM, y usa un estado inmutable o controlado. El bucle es determinista dado un *delta time*.

---

## 7. Recursos gráficos y sonoros

- Usa **gráficos propios simples** (formas geométricas o pixel art generado por código) o recursos con licencia **CC0/CC-BY**, registrados en `CREDITOS.md`.
- **Prohibido** usar personajes, marcas o recursos con derechos de terceros.
- Paleta cálida y amigable. Pan tiene un diseño reconocible y tierno.
- Sonidos suaves; ninguno estridente ni repentino a alto volumen.

---

## 8. Criterios de aceptación (definición de terminado)

- [ ] El juego corre con `npm install && npm run dev` y se compila con `npm run build`.
- [ ] Hay 3 humanos jugables y 3 perritos controlados por el juego, todos funcionales.
- [ ] Comer, beber, pasear, correr, dormir y socializar suman puntos según la tabla.
- [ ] El descuido resta puntos sin bajar de 0 y sin mostrar contenido angustiante.
- [ ] Pan muestra amor y lengüetazos según el vínculo, y el Álbum de cariño registra los hitos.
- [ ] El guardado y la carga funcionan, y un guardado corrupto se maneja sin caídas.
- [ ] Es jugable al 100 % con teclado y cumple los puntos de 5.3.
- [ ] La CSP está activa, no hay `eval` ni `innerHTML` inseguro, y `npm audit` sale limpio.
- [ ] Lint, typecheck y pruebas pasan, con cobertura ≥ 85 % en `core`.
- [ ] Están completos README, DECISIONES, SECURITY, ACCESIBILIDAD y CREDITOS.
- [ ] Rinde a 60 FPS sin fugas de memoria tras 15 minutos de juego.

---

## 9. Orden de implementación recomendado

1. Montar el proyecto (Vite, TS strict, ESLint, Prettier, Vitest, CI).
2. `core`: necesidades, puntos y vínculo, con sus pruebas.
3. Bucle de juego y render básico de Pan en la casa.
4. Acciones de cuidado y HUD accesible.
5. Personajes humanos y cambio de personaje.
6. Parque, paseo y otros perritos.
7. Amor, lengüetazos y Álbum de cariño.
8. Guardado seguro.
9. Opciones de accesibilidad y audio.
10. Pulido visual, pruebas E2E, auditoría de seguridad y documentación.

---

## 10. Entregable final

Al terminar, responde con:
1. **Resumen** de lo implementado.
2. **Instrucciones** para ejecutar y probar.
3. **Resultado** de las pruebas, la cobertura y `npm audit`.
4. **Decisiones** importantes tomadas y por qué.
5. **Limitaciones conocidas** e ideas para una versión 2.

¡Que Pan sea la perrita más querida del mundo digital! 🐶❤️
